import type { Flight } from './physics'
import { Invention } from './invent'
import { powers, combine, type Power } from './powers'
import { compile } from './rules'

const el=(id:string)=>document.getElementById(id)!
const forge=el('forge') as HTMLDialogElement
const idea=el('idea') as HTMLInputElement
const fuse=el('fuse') as HTMLButtonElement
const effect=el('effect')
const icon=el('perkIcon') as HTMLImageElement
const track=el('chargeTrack').firstElementChild as HTMLElement
const cardIcon=(id:string)=>'./boosts/'+id+'.svg'

type Boost={vm?:Invention;label:string;icon:string;seconds:number;until:number}
type Bonus={vm:Invention;title:string;detail:string}

function describe(code:string){
  const parts=code.trim().match(/^\/\/\s*([^\n]+)/)?.[1]?.split('|')
  const clean=(s='')=>s.replace(/[^\p{L}\p{N} '’!-]/gu,'').trim()
  return {title:clean(parts?.[0]).slice(0,24)||'Astra surge',detail:clean(parts?.[1]).slice(0,50)}
}

export class Deck {
  private api:string
  private reached=0
  private next=5
  private gap=5
  private hand:Power[]=[]
  private pair:Power[]=[]
  private boost?:Boost
  private bonus?:Bonus
  private pending=false
  private expiry=0
  private notice=0
  private ticket=0
  private controller?:AbortController
  private cache=new Map<string,string>()
  private flight?:Flight
  private busy=false

  constructor(endpoint:string,private pause:()=>void,private resume:()=>void,private sound:()=>void){
    this.api=endpoint?endpoint.replace(/^ws/,'http')+'/api/astra':''
    el('craft').onsubmit=e=>{e.preventDefault();void this.fly(true)}
    el('skip').onclick=()=>void this.fly(false)
    forge.oncancel=e=>{e.preventDefault();void this.fly(false)}
  }

  private cancel(){
    this.ticket++
    this.controller?.abort()
    this.controller=undefined
    this.boost?.vm?.close()
    this.bonus?.vm.close()
    this.bonus=this.boost=undefined
    this.busy=this.pending=false
    this.notice=0
    this.message('')
  }

  stop(){
    this.cancel()
    if(forge.open)forge.close()
    this.flight=undefined
    el('flightDeck').hidden=true
  }

  begin(f:Flight){
    this.stop()
    if(!f.endless)return
    this.flight=f
    this.reached=0
    this.next=this.gap=5
    el('flightDeck').hidden=false
    this.meter(f)
    // Wake the free server during flight. This GET cannot call the model.
    if(this.api)void fetch(this.api,{credentials:'omit',signal:AbortSignal.timeout(75000)}).catch(()=>{})
  }

  offer(f:Flight){
    if(f.stars<this.next||this.boost||this.bonus||(this.pending&&f.time<this.expiry))return false
    this.cancel()
    this.pause()
    const pool=[...powers]
    for(let i=pool.length-1;i>0;i--){
      const j=Math.floor(Math.random()*(i+1))
      ;[pool[i],pool[j]]=[pool[j],pool[i]]
    }
    if(pool.slice(0,3).every(p=>this.hand.includes(p)))pool[2]=pool[3]
    this.hand=pool.slice(0,3)
    this.pair=[]
    el('earnedCount').textContent=String(f.stars)
    idea.value=''
    ;(el('addTwist') as HTMLDetailsElement).open=false
    el('cards').replaceChildren(...this.hand.map(power=>{
      const card=document.createElement('button')
      card.className='card'
      card.dataset.id=power.id
      const img=new Image()
      img.src=cardIcon(power.id)
      img.alt=''
      const name=document.createElement('span'),detail=document.createElement('span')
      name.className='name'
      name.textContent=power.name
      detail.className='description'
      detail.textContent=power.detail
      card.append(img,name,detail)
      card.onclick=()=>{
        if(this.busy)return
        this.pair=this.pair.includes(power)?this.pair.filter(p=>p!==power):[...this.pair,power].slice(-2)
        this.selection()
        this.sound()
      }
      return card
    }))
    this.selection()
    // A tap aimed at the ship may land on Skip just as the dialog opens.
    const panel=forge.querySelector<HTMLElement>('.panel')!
    if(matchMedia('(pointer: coarse)').matches){
      panel.inert=true
      setTimeout(()=>{panel.inert=false},320)
    }
    forge.showModal()
    forge.scrollTop=panel.scrollTop=0
    return true
  }

  private selection(){
    Array.from(el('cards').children).forEach((c,i)=>c.setAttribute('aria-pressed',String(this.pair.includes(this.hand[i]))))
    fuse.disabled=this.pair.length!==2
    fuse.querySelector('span')!.textContent=['Pick two','Pick one more','Fuse & fly'][this.pair.length]
  }

  private async fly(use:boolean){
    const f=this.flight
    if(!f||!forge.open||this.busy||use&&this.pair.length!==2)return
    this.busy=true
    this.reached=this.next
    this.gap=Math.min(30,this.gap+5)
    this.next+=this.gap
    if(use){
      fuse.disabled=true
      fuse.querySelector('span')!.textContent='Fusing…'
      const label=this.pair.map(p=>p.name).join(' + ')
      const twist=idea.value.trim()
      const ingredients=this.pair.map(p=>p.name).sort().join(' + ')
      const prompt='Fuse '+ingredients+(twist?'. Twist: '+twist:'')
      const ticket=this.ticket
      this.pending=true
      this.expiry=f.time+25
      this.message('Astra is forging a bonus…','pending')
      void this.invent(f,prompt,ticket)
      let vm:Invention|undefined
      try{
        vm=new Invention(combine(this.pair),label)
        await vm.check()
        if(ticket!==this.ticket){vm.close();return}
        vm.reset(f)
        this.boost={vm,label,icon:this.pair[0].id,seconds:8,until:f.time+8}
      }catch{
        vm?.close()
        if(ticket!==this.ticket)return
        this.rescue(f)
      }
      this.sound()
    }
    this.busy=false
    forge.close()
    this.meter(f)
    this.resume()
  }

  private async invent(f:Flight,prompt:string,ticket:number){
    let vm:Invention|undefined
    try{
      let code=this.cache.get(prompt)
      if(!code){
        if(!this.api)throw Error()
        this.controller=new AbortController()
        const signal=AbortSignal.any([AbortSignal.timeout(175000),this.controller.signal])
        const response=await fetch(this.api,{method:'POST',body:prompt,credentials:'omit',signal})
        if(!response.ok)throw Error()
        const data=await response.json()
        if(typeof data.code!=='string')throw Error()
        code=data.code as string
      }
      if(ticket!==this.ticket)return
      vm=new Invention(code,prompt)
      await vm.check()
      if(ticket!==this.ticket){vm.close();return}
      if(this.cache.size>=24)this.cache.delete(this.cache.keys().next().value!)
      this.cache.set(prompt,code)
      this.bonus={vm,...describe(code)}
      this.message(this.bonus.title+' ready!','ready')
    }catch{
      vm?.close()
      if(ticket===this.ticket){
        this.message('Base fusion only · Astra is resting','offline')
        this.notice=f.time+3
      }
    }finally{if(ticket===this.ticket)this.pending=false}
  }

  // No worker or a runtime failure should ever cost a pilot an earned upgrade.
  private rescue(f:Flight){
    f.install(compile('on start -> shield 8'))
    this.boost={label:'Shield',seconds:8,until:f.time+8,icon:'shield'}
    this.message('Emergency shield online','shield')
    this.notice=f.time+3
  }

  tick(f:Flight){
    if(this.notice&&f.time>=this.notice){this.notice=0;this.message('')}
    if(this.boost&&f.time>=this.boost.until){
      this.boost.vm?.close()
      this.boost=undefined
      f.install()
      if(!this.pending)this.message('')
    }
    if(!this.boost&&this.bonus){
      const {vm,title,detail}=this.bonus
      this.bonus=undefined
      vm.reset(f)
      this.boost={vm,label:title,icon:'forge',seconds:6,until:f.time+6}
      this.notice=0
      this.message('✦ '+title+(detail?' · '+detail:''),'bonus')
      this.sound()
    }
    try{this.boost?.vm?.tick(f)}catch{
      this.boost?.vm?.close()
      this.rescue(f)
    }
    this.meter(f)
  }

  private message(text:string,phase=''){
    effect.hidden=!text
    effect.textContent=text
    effect.dataset.phase=phase
  }

  private meter(f:Flight){
    const b=this.boost
    const label=b?b.label+' · '+Math.ceil(b.until-f.time)+'s':
      f.stars>=this.next?'Forge charged!':'Astra Forge  ·  '+f.stars+' / '+this.next
    if(el('chargeLabel').textContent!==label)el('chargeLabel').textContent=label
    const path=cardIcon(b?.icon??'forge')
    if(icon.getAttribute('src')!==path)icon.src=path
    const fill=b?(b.until-f.time)/b.seconds:(f.stars-this.reached)/(this.next-this.reached)
    track.style.width=Math.max(0,Math.min(100,fill*100))+'%'
  }
}
