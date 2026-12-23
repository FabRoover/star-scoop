import { direct, describe, snapshot, validate, RequestError, type Patch, type Writer } from './director'
import type { Flight } from './physics'
import { compile } from './rules'
import { Invention } from './invent'

const el=(id:string)=>document.getElementById(id)!
const lab=el('lab') as HTMLDialogElement
const apply=el('apply') as HTMLButtonElement
const request=el('request') as HTMLInputElement
const script=el('script') as HTMLTextAreaElement
const expression=el('expression') as HTMLInputElement
const progress=el('loaded') as HTMLProgressElement
const idea=el('idea') as HTMLTextAreaElement
const mechanic=el('mechanic') as HTMLTextAreaElement
const sourceView=el('sourceView') as HTMLDetailsElement
const coding=el('coding') as HTMLProgressElement
type Tab='invent'|'ask'|'code'
type Coder=Awaited<ReturnType<typeof import('./coder').loadCoder>>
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
  private panel:Tab='ask'
  private live?:Invention
  private coder?:Coder
  private job?:AbortController
  private inFlight=false
  patch?:Patch

  constructor(
    private start:(patch:Patch)=>void,
    private pause:()=>void,
    private resume:()=>void,
    private refreshScore:()=>void
  ){
    el('remix').onclick=()=>this.open(false)
    el('tune').onclick=()=>this.open(true)
    for(const tab of ['ask','code','invent'] as const)el(tab).onclick=()=>this.tab(tab)
    el('manual').onclick=()=>void this.launch(false)
    el('create').onclick=()=>void this.launch(false,true)
    el('undo').onclick=()=>{if(!apply.disabled){this.restore();lab.close();this.resume()}}
    el('runMechanic').onclick=()=>{if(!apply.disabled)void this.invent(true)}
    el('fly').onclick=()=>{this.inFlight=true;lab.close();this.resume()}
    el('backLab').onclick=()=>this.cancel()
    lab.oncancel=e=>{e.preventDefault();this.cancel()}
    request.oninput=()=>{if(!apply.disabled)say()}
    request.onkeydown=e=>{if(e.key==='Enter'){e.preventDefault();apply.click()}}
    document.querySelectorAll<HTMLButtonElement>('#ideas button').forEach(b=>{
      b.onclick=()=>{if(!apply.disabled){idea.value=b.dataset.idea!;idea.focus();say()}}
    })
    document.querySelectorAll<HTMLButtonElement>('#askPanel .examples button').forEach(b=>{
      b.onclick=()=>{request.value=b.innerText;request.focus();if(!apply.disabled)say()}
    })
    apply.onclick=()=>{
      if(!this.editing)void this.launch(true)
      else if(this.panel==='invent')void this.invent(false)
      else void this.edit()
    }
  }

  open(editing:boolean){
    if(lab.open || (editing&&(!this.flight||!this.patch)))return
    this.editing=editing
    el('studio').hidden=!editing
    el('brief').hidden=editing
    el('manual').hidden=editing
    el('create').hidden=false
    el('undo').hidden=!editing||!this.live
    el('fly').hidden=coding.hidden=true
    idea.disabled=mechanic.disabled=false
    progress.hidden=true
    apply.disabled=false
    say()
    if(editing){
      this.pause()
      this.cancelJob()
      this.generation++
      this.writing=false
      request.value=''
      script.value=this.patch!.program.source
      expression.value=this.patch!.js
      el('ask').hidden=!this.writer
      sourceView.open=false
      if(this.live){idea.value=this.live.prompt;mechanic.value=this.live.code}
      this.tab(this.live?'invent':this.writer?'ask':'code')
      el('backLab').textContent='Resume'
    }else{
      apply.textContent='Start AI'
      el('backLab').textContent='Back'
    }
    lab.showModal()
    lab.scrollTop=0
  }

  private tab(tab:Tab){
    if(apply.disabled)return
    if(tab==='invent'&&this.panel==='ask'&&request.value)idea.value=request.value
    this.panel=tab
    for(const id of ['ask','code','invent']){
      el(id+'Panel').hidden=tab!==id
      el(id).setAttribute('aria-pressed',String(tab===id))
    }
    apply.textContent=tab==='invent'?'Invent':tab==='code'?'Run code':'Remix'
    el('modelNote').hidden=!!this.coder
    say()
  }

  private cancel(){
    if(!this.editing)this.stop()
    else {this.generation++;this.cancelJob()}
    lab.close()
    if(this.editing)this.resume()
  }

  private async launch(useAI:boolean,create=false){
    const version=++this.generation
    apply.disabled=true
    el('manual').hidden=true
    el('create').hidden=true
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
      if(create){this.open(true);this.tab('invent')}
    }catch{
      if(version!==this.generation)return
      this.stop()
      say(useAI?'The model couldn’t start. Retry in a current browser or play with your own rules.':'The code sandbox couldn’t start. Try classic Play instead.')
      progress.hidden=true
      el('manual').hidden=!useAI
      el('create').hidden=false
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
    if(this.live)this.activate(this.live)
    el('mixHud').hidden=false
  }

  private install(patch:Patch){
    const f=this.flight!
    f.install(patch.program,patch.motion)
    this.patch=patch
    el('ruleList').classList.remove('custom')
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
    const code=this.panel==='code'
    say(code?'Checking code…':'Writing rules…')
    try{
      const patch=code?await validate(script.value,expression.value.trim(),'Your code')
        :await direct(this.writer!,snapshot(f),this.prior,this.patch,request.value.trim())
      if(version!==this.generation)return
      this.live?.close()
      this.live=undefined
      this.install(patch)
      lab.close()
      this.resume()
    }catch(error){
      if(version!==this.generation)return
      say(error instanceof RequestError || (code&&error instanceof Error)?error.message:'Couldn’t remix. Your current rules still work.')
      apply.disabled=false
    }
  }

  private activate(next:Invention){
    if(this.live!==next)this.live?.close()
    this.live=next
    next.reset(this.flight!)
    this.refreshScore()
    el('mood').textContent='Invented'
    el('nextRule').textContent='Live'
    el('ruleList').classList.add('custom')
    el('ruleList').textContent='Catch 30 stars'
  }

  private restore(){
    this.live?.close()
    this.live=undefined
    el('ruleList').classList.remove('custom')
    this.install({...this.patch!,program:compile(this.patch!.program.source)})
  }

  private cancelJob(){
    this.job?.abort()
    this.job=undefined
    this.inFlight=false
    if(this.live)el('nextRule').textContent='Live'
  }

  private async invent(manual:boolean){
    const prompt=idea.value.trim()
    if(!manual&&!prompt){say('Describe one change, or tap an idea above.');idea.focus();return}
    if(manual&&!mechanic.value.trim()){say('Enter JavaScript in the editor first.');return}
    const version=++this.generation
    const job=this.job=new AbortController()
    const current=()=>!job.signal.aborted&&version===this.generation
    const status=(message:string)=>{
      if(!current())return
      say(message)
      el('nextRule').textContent=message
    }
    apply.disabled=idea.disabled=mechanic.disabled=true
    el('undo').hidden=true
    el('fly').hidden=manual
    sourceView.open=manual
    try{
      if(!manual&&!this.coder){
        status('Loading the coding model…')
        coding.hidden=false
        coding.value=0
        const {loadCoder}=await import('./coder')
        if(!current())return
        const progress=(p:number)=>{
          if(current()){coding.value=p;status(p<100?'Loading · '+p+'%':'Starting the model…')}
        }
        const coder=await loadCoder(progress,job.signal)
        if(!current()){void coder.close();return}
        this.coder=coder
        coding.hidden=true
        el('modelNote').hidden=true
      }
      for(let attempt=0;attempt<(manual?1:2);attempt++){
        if(!manual){
          status(attempt?'Trying a simpler version…':'Writing code…')
          const source=await this.coder!.write(prompt,job.signal,attempt>0)
          if(!current())return
          mechanic.value=source
        }
        status('Testing the script…')
        const next=new Invention(mechanic.value,prompt)
        try{await next.check()}catch(error){
          next.close()
          if(!current())return
          if(!manual&&!attempt)continue
          throw error
        }
        if(!current()){next.close();return}
        this.activate(next)
        if(!this.inFlight){lab.close();this.resume()}
        return
      }
    }catch(error){
      if(!current())return
      const message=!manual&&!this.coder?'The model couldn’t load. Try a recent desktop browser with 2 GB of free storage, or use the code editor.'
        :manual&&error instanceof Error?error.message:'No working script yet. Try a simpler idea or edit the code. Your round is unchanged.'
      if(this.inFlight)el('mood').textContent='Invent failed'
      else say(message)
    }finally{
      if(current()){
        apply.disabled=idea.disabled=mechanic.disabled=false
        el('undo').hidden=!this.live
        el('fly').hidden=coding.hidden=true
        this.cancelJob()
      }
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
    if(this.live){
      try{
        this.live.tick(f)
        const task=f.mission?.text||'Catch 30 stars'
        if(el('ruleList').textContent!==task)el('ruleList').textContent=task
      }catch{
        this.restore()
        el('mood').textContent='Script stopped'
      }
      return
    }
    if(this.job)return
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
    this.cancelJob()
    this.writing=false
    this.flight=undefined
    el('mixHud').hidden=true
  }

  stop(){
    this.finish()
    this.live?.close()
    this.live=undefined
    void this.coder?.close()
    this.coder=undefined
    idea.value=mechanic.value=''
    this.controller?.abort()
    void this.writer?.close()
    this.writer=undefined
    this.patch=undefined
  }
}
