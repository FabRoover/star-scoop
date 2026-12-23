import { Invention } from './invent'
import { examples } from './examples'
import type { Flight } from './physics'

const el=(id:string)=>document.getElementById(id)!
const input=el('idea') as HTMLInputElement
const form=el('order') as HTMLFormElement
const editor=el('mechanic') as HTMLTextAreaElement
const mode=()=>document.body.dataset.state
const notices:Record<string,string>={
  offline:'Astra is offline. Try Rockets, Orbit or Boss.',
  busy:'Astra is busy. Give it a few seconds.',
  budget:'Daily limit reached. Tap the rule field for instant ideas.',
  validation:'Astra’s two attempts failed the flight check. Try a simpler idea.',
  refused:'Astra couldn’t use that idea. Try another game rule.',
  prompt:'Keep your idea short and try again.',
  unavailable:'Astra couldn’t connect. Try Rockets, Orbit or Boss.',
}
const match=(text:string)=>examples.find(e=>[e.prompt,e.name].some(t=>t.toLowerCase()===text.toLowerCase()))

export class Deck {
  private flight?:Flight
  private current?:Invention
  private pending?:AbortController
  private hold=false
  private message=''
  private label=''
  private api:string
  private offline=false
  modified=false

  constructor(endpoint:string,private refresh:()=>void,private resume:()=>void){
    this.api=endpoint?endpoint.replace(/^ws/,'http')+'/api/astra':''
    if(this.api){
      // Free readiness check. A sleeping Render service can warm up while the pilot chooses.
      void fetch(this.api,{signal:AbortSignal.timeout(75000),credentials:'omit'})
        .then(r=>r.json()).then(data=>{this.offline=data.enabled===false;this.placeholder()})
        .catch(()=>{})
    }else this.offline=true
    for(const example of examples){
      const button=document.createElement('button')
      button.type='button'
      button.textContent=example.name
      button.title=example.prompt
      button.onpointerdown=e=>e.preventDefault()
      button.onclick=()=>{
        const selected=match(input.value.trim())===example
        input.value=selected?'':example.prompt
        this.highlight()
        if(this.flight&&!selected)form.requestSubmit()
      }
      el('quick').append(button)
    }
    input.oninput=()=>this.highlight()
    input.onkeydown=e=>{if(e.key==='Escape'){e.preventDefault();input.blur()}}
    form.onsubmit=e=>{
      e.preventDefault()
      if(mode()==='menu'){el('go').click();return}
      if(mode()!=='playing'||this.pending)return
      const prompt=input.value.trim()
      input.blur()
      if(prompt)void this.request(prompt,match(prompt)?.code)
    }
    el('fly').onclick=()=>{this.hold=false;el('fly').hidden=true}
    el('undo').onclick=()=>this.clear()
    el('runMechanic').onclick=()=>void this.request('Your code',editor.value,true)
  }

  get frozen(){return this.hold||document.activeElement===input}
  get active(){return !!this.current}
  focus(){if(this.flight&&!this.pending)input.focus()}
  private placeholder(){
    input.placeholder=this.offline?'Offline · Pick a rule':this.flight?'Change the rules…':'Invent a rule for this flight…'
  }
  private highlight(){
    const selected=match(input.value.trim())
    el('quick').querySelectorAll('button').forEach(b=>b.setAttribute('aria-pressed',String(selected?.name===b.textContent)))
  }
  private render(){
    const status=this.message||this.flight?.mission?.text||this.label
    el('transmission').hidden=!status
    el('ruleList').textContent=status
    el('undo').hidden=!this.current&&!this.message
    el('undo').title=this.message?'Dismiss':'Clear current rule'
    el('undo').setAttribute('aria-label',el('undo').title)
    el('building').hidden=!this.pending
    form.hidden=!!this.pending
    el('quick').hidden=!!this.pending
    el('fly').hidden=!this.hold
    el('sourceView').hidden=!this.flight||mode()!=='paused'||!!this.pending
    el('nextFlight').hidden=mode()!=='over'||(!this.pending&&!this.message&&!this.current)
    el('nextFlight').textContent=this.pending?'Astra is still writing for your next flight…':
      this.message||(this.current?'Next flight · '+this.label:'')
  }
  private empty(){
    input.value=''
    input.blur()
    this.highlight()
  }
  menu(enabled:boolean){
    this.pending?.abort()
    this.current?.close()
    this.flight=this.pending=this.current=undefined
    this.label=this.message=''
    this.modified=this.hold=false
    this.empty()
    el('preflight').append(el('console'))
    el('preflight').hidden=!enabled
    el('send').hidden=el('flightDeck').hidden=true
    this.placeholder()
    this.render()
  }
  begin(f:Flight,solo:boolean){
    if(!solo){el('flightDeck').hidden=true;return}
    this.flight=f
    const prompt=input.value.trim()
    this.empty()
    this.placeholder()
    el('radio').append(el('console'))
    el('flightDeck').hidden=el('send').hidden=false
    this.modified=!!this.current
    this.current?.reset(f)
    this.message=''
    this.render()
    if(prompt&&!this.pending)void this.request(prompt,match(prompt)?.code)
  }
  pause(){
    input.blur()
    el('sourceView').removeAttribute('open')
    editor.value=this.current?.code??''
    el('codeStatus').textContent=''
    this.render()
  }
  finish(){
    this.empty()
    el('flightDeck').hidden=true
    this.render()
    el('sourceView').hidden=true
  }
  private clear(reason=''){
    if(this.message&&!reason)this.message=''
    else{
      this.current?.close()
      this.current=undefined
      this.label=''
      this.message=reason
      this.flight?.install()
      this.refresh()
    }
    this.render()
  }
  private async request(prompt:string,code?:string,manual=false){
    if(!this.flight||this.pending)return
    const controller=this.pending=new AbortController()
    const {signal}=controller
    this.hold=!manual
    this.message=''
    this.empty()
    el('progress').textContent=code===undefined?'Astra is writing your rule…':'Checking flight code…'
    if(manual)el('codeStatus').textContent='Checking…'
    this.render()
    let next:Invention|undefined
    const slow=window.setTimeout(()=>{el('progress').textContent='Still writing… You can fly while you wait.'},16000)
    const limit=window.setTimeout(()=>controller.abort(),240000)
    try{
      let label=manual?'Your code':match(prompt)?.name
      if(code===undefined){
        if(!this.api)throw Error('offline')
        const response=await fetch(this.api,{method:'POST',body:prompt,credentials:'omit',signal})
        const data=await response.json()
        if(!response.ok||typeof data.code!=='string')throw Error(data.error||'unavailable')
        code=data.code as string
        this.offline=false
        this.placeholder()
        label='Astra · '+prompt
      }
      if(signal.aborted)return
      next=new Invention(code,prompt)
      await next.check()
      if(signal.aborted){next.close();return}
      this.current?.close()
      this.current=next
      this.modified=true
      this.label=label||prompt
      if(mode()!=='over'){
        next.reset(this.flight)
        this.refresh()
        if(mode()==='paused')editor.value=code
        if(manual&&mode()==='paused')this.resume()
      }
    }catch(error){
      next?.close()
      if(this.pending!==controller)return
      const message=error instanceof Error?error.message:''
      if(message==='offline'){this.offline=true;this.placeholder()}
      if(manual)el('codeStatus').textContent=message||'Code failed the flight check.'
      else this.message=next?'Flight check failed. Your previous rules are still in place.':
        Object.hasOwn(notices,message)?notices[message]:notices.unavailable
    }finally{
      clearTimeout(slow)
      clearTimeout(limit)
      if(this.pending===controller){
        this.pending=undefined
        this.hold=false
        this.render()
      }
    }
  }
  tick(){
    const f=this.flight
    if(!f||!this.current)return
    const mission=f.mission
    try{
      this.current.tick(f)
      if(f.mission!==mission)this.render()
    }catch{this.clear('That rule stopped. Catch stars to finish.')}
  }
}
