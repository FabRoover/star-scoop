import { direct, describe, snapshot, validate, RequestError, type Patch, type Writer } from './director'
import type { Flight } from './physics'
import { compile } from './rules'

const el=(id:string)=>document.getElementById(id)!
const lab=el('lab') as HTMLDialogElement
const apply=el('apply') as HTMLButtonElement
const request=el('request') as HTMLInputElement
const script=el('script') as HTMLTextAreaElement
const expression=el('expression') as HTMLInputElement
const progress=el('loaded') as HTMLProgressElement
const initial={stars:0,lives:3,misses:0}
const interval=10

function say(message=''){
  el('labStatus').hidden=!message
  el('labStatus').textContent=message
}

export class Remix {
  private writer?:Writer
  private controller?:AbortController
  private generation=0
  private flight?:Flight
  private prior=initial
  private next=0
  private writing=false
  private editing=false
  private code=false
  patch?:Patch

  constructor(
    private start:(patch:Patch)=>void,
    private pause:()=>void,
    private resume:()=>void
  ){
    el('remix').onclick=()=>this.open(false)
    el('tune').onclick=()=>this.open(true)
    el('ask').onclick=()=>this.tab(false)
    el('code').onclick=()=>this.tab(true)
    el('manual').onclick=()=>void this.launch(false)
    el('backLab').onclick=()=>this.cancel()
    lab.oncancel=e=>{e.preventDefault();this.cancel()}
    request.oninput=()=>{if(!apply.disabled)say()}
    request.onkeydown=e=>{if(e.key==='Enter'){e.preventDefault();apply.click()}}
    document.querySelectorAll<HTMLButtonElement>('.examples button').forEach(b=>{
      b.onclick=()=>{request.value=b.innerText;request.focus();if(!apply.disabled)say()}
    })
    apply.onclick=()=>this.editing?void this.edit():void this.launch(true)
  }

  open(editing:boolean){
    if(lab.open || (editing&&(!this.flight||!this.patch)))return
    this.editing=editing
    el('studio').hidden=!editing
    el('brief').hidden=editing
    el('manual').hidden=editing
    progress.hidden=true
    apply.disabled=false
    say()
    if(editing){
      this.pause()
      this.generation++
      this.writing=false
      request.value=''
      script.value=this.patch!.program.source
      expression.value=this.patch!.js
      el('ask').hidden=!this.writer
      this.tab(!this.writer)
      el('backLab').textContent='Resume'
    }else{
      apply.textContent='Start AI'
      el('backLab').textContent='Back'
    }
    lab.showModal()
    lab.scrollTop=0
  }

  private tab(code:boolean){
    if(apply.disabled)return
    this.code=code
    el('askPanel').hidden=code
    el('codePanel').hidden=!code
    el('code').setAttribute('aria-pressed',String(code))
    el('ask').setAttribute('aria-pressed',String(!code))
    apply.textContent=code?'Run code':'Remix'
    say()
  }

  private cancel(){
    if(!this.editing)this.stop()
    else this.generation++
    lab.close()
    if(this.editing)this.resume()
  }

  private async launch(useAI:boolean){
    const version=++this.generation
    apply.disabled=true
    el('manual').hidden=true
    try{
      let patch:Patch
      if(useAI){
        this.controller=new AbortController()
        const {signal}=this.controller
        say('Loading the local model…')
        progress.hidden=false
        progress.value=0
        const {load}=await import('./pilot-ai')
        if(signal.aborted)return
        const model=await load(n=>{if(!signal.aborted)progress.value=n},signal)
        if(signal.aborted){void model.close();return}
        this.writer=model
        progress.hidden=true
        say('Writing the first rules…')
        patch=await direct(model,initial,initial)
      }else{
        patch=await validate('on wave every 3 -> double 2\non catch every 2 -> shield 3','Math.sin(t*2)*0.6','Manual')
      }
      if(version!==this.generation)return
      lab.close()
      this.start(patch)
    }catch{
      if(version!==this.generation)return
      this.stop()
      say(useAI?'The model couldn’t start. Retry in a current browser or play with your own rules.':'The code sandbox couldn’t start. Try classic Play instead.')
      progress.hidden=true
      el('manual').hidden=!useAI
      apply.disabled=false
      apply.textContent='Retry AI'
    }
  }

  begin(f:Flight,patch:Patch){
    this.generation++
    this.writing=false
    this.flight=f
    // Replay the same mix with fresh event counters.
    this.install({...patch,program:compile(patch.program.source)})
    el('mixHud').hidden=false
  }

  private install(patch:Patch){
    const f=this.flight!
    f.install(patch.program,patch.motion)
    this.patch=patch
    this.prior=snapshot(f)
    this.next=f.time+interval
    el('mood').textContent=patch.reason
    const lines=patch.program.lines.map(line=>{
      const row=document.createElement('div')
      row.textContent=describe(line)
      return row
    })
    el('ruleList').replaceChildren(...lines)
    this.hud()
  }

  private async edit(){
    const version=++this.generation
    this.writing=false
    apply.disabled=true
    const f=this.flight!
    say(this.code?'Checking code…':'Writing rules…')
    try{
      const patch=this.code?await validate(script.value,expression.value.trim(),'Your code')
        :await direct(this.writer!,snapshot(f),this.prior,this.patch,request.value.trim())
      if(version!==this.generation)return
      this.install(patch)
      lab.close()
      this.resume()
    }catch(error){
      if(version!==this.generation)return
      say(error instanceof RequestError || (this.code&&error instanceof Error)?error.message:'Couldn’t remix. Your current rules still work.')
      apply.disabled=false
    }
  }

  private hud(){
    const f=this.flight!
    const status=this.writing?'Writing…':this.writer?'Next in '+Math.max(0,Math.ceil(this.next-f.time))+'s':'Manual mode'
    if(el('nextRule').textContent!==status)el('nextRule').textContent=status
    this.patch!.program.lines.forEach((line,i)=>{
      const row=el('ruleList').children[i]
      const active=f.active(line.effect)
      if(line.event==='start'){
        const description=describe(line,f.remaining(line.effect))
        if(row.textContent!==description)row.textContent=description
      }
      if(row.classList.contains('active')!==active)row.classList.toggle('active',active)
    })
  }

  // All LLM work happens off the game loop. A late result cannot touch a later round.
  tick(){
    const f=this.flight
    if(!f)return
    this.hud()
    if(!this.writer||this.writing||f.time<this.next)return
    this.writing=true
    const version=++this.generation
    direct(this.writer,snapshot(f),this.prior,this.patch).then(patch=>{
      if(version===this.generation&&!lab.open)this.install(patch)
    }).catch(()=>{
      if(version===this.generation){
        this.next=f.time+interval
        el('mood').textContent='Kept last mix'
      }
    }).finally(()=>{if(version===this.generation)this.writing=false})
  }

  finish(){
    this.generation++
    this.writing=false
    this.flight=undefined
    el('mixHud').hidden=true
  }

  stop(){
    this.finish()
    this.controller?.abort()
    void this.writer?.close()
    this.writer=undefined
    this.patch=undefined
  }
}
