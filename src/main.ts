import Phaser from 'phaser'
import R from '@dimforge/rapier2d-compat'
import type { Room } from '@colyseus/sdk'
import { Flight, STEP, GOAL } from './physics'
import { Models } from './models'
import { Sky } from './sky'
import { decodeChallenge, encodeChallenge } from './challenge'
import { Remix } from './remix'
import { TARGET, type Patch } from './director'

const byId=(id:string)=>document.getElementById(id)!
const button=(id:string)=>byId(id) as HTMLButtonElement
const show=(id:string,on:boolean)=>byId(id).hidden=!on
const title=(id:string,txt:string)=>byId(id).textContent=txt
const get=(k:string)=>{try{return localStorage.getItem('scoop.'+k)}catch{return null}}
const set=(k:string,v:string)=>{try{localStorage.setItem('scoop.'+k,v)}catch{}}
const icon=(id:string,name:string,label:string)=>{
  byId(id).querySelector('use')!.setAttribute('href','#'+name)
  byId(id).setAttribute('aria-label',label)
  byId(id).title=label
}
const seconds=(t:number)=>t.toFixed(2)+'s'
const models=new Models()
const endpoint:string=import.meta.env.VITE_RACE_URL??'wss://star-scoop-race.onrender.com'
const motion=!matchMedia('(prefers-reduced-motion: reduce)').matches
type Mode='menu'|'playing'|'over'|'paused'|'editing'|'credits'|'waiting'|'countdown'|'finishing'
type Finish={won:boolean;reason:'stars'|'lives'|'disconnect';timeMs:number;bestMs:number|null}

class Scoop extends Phaser.Scene {
  sky!:Sky
  f?:Flight
  mode:Mode='menu'
  muted=get('mute')==='yes'
  best=Number(get('time'))||0
  high=Number(get('stars'))||0
  target=5
  keys!:Record<string,Phaser.Input.Keyboard.Key>
  acc=0
  ready=false
  challenge=decodeChallenge(location.hash.slice(1))
  seed=0
  times:number[]=[]
  room?:Room
  session=0
  startsAt=0
  mix!:Remix

  preload(){
    for(const key of ['pickup','hit','loss','win'])this.load.audio(key,'./'+key+'.mp3')
  }

  create(){
    this.sky=new Sky(this,models)
    this.mix=new Remix(
      patch=>this.startRound(undefined,patch),
      ()=>this.state('editing'),
      ()=>this.resumeRound(),
      ()=>this.hud()
    )
    this.keys=this.input.keyboard!.addKeys('LEFT,RIGHT,A,D',false) as typeof this.keys
    const point=(p:Phaser.Input.Pointer)=>{
      if(this.mode==='playing')this.target=this.sky.world(p.x)
    }
    this.input.on('pointerdown',point)
    this.input.on('pointermove',(p:Phaser.Input.Pointer)=>{if(p.isDown)point(p)})
    this.input.keyboard!.on('keydown',(e:KeyboardEvent)=>{
      if(e.repeat||byId('lab').hasAttribute('open'))return
      if(e.code==='KeyR'&&this.mode==='playing'&&this.mix.patch){this.mix.open(true);return}
      if(e.code==='Escape'||e.code==='KeyP'){
        if(this.mode==='playing')this.pauseRound()
        else if(this.mode==='paused')this.resumeRound()
        else if(this.mode!=='menu')this.home()
      }
      if((e.code==='Space'||e.code==='Enter') && !(e.target instanceof HTMLButtonElement)){
        if(this.mode==='menu')button('go').click()
        else if(!byId('again').hidden&& !byId('shade').hidden)button('again').click()
      }
    })
    document.addEventListener('visibilitychange',()=>{if(document.hidden&&this.mode==='playing'&&!this.room)this.pauseRound()})
    window.addEventListener('blur',()=>{if(this.mode==='playing'&&!this.room)this.pauseRound()})
    byId('go').onclick=()=>this.startRound(this.challenge?.seed)
    byId('race').onclick=()=>void this.join()
    byId('hold').onclick=()=>this.pauseRound()
    byId('home').onclick=()=>this.home()
    byId('credits').onclick=()=>{
      this.state('credits')
      this.dialog('Credits','','Back',()=>this.home(),false)
      show('sources',true)
    }
    byId('share').onclick=()=>void this.share()
    byId('audio').onclick=()=>{
      this.muted=!this.muted
      set('mute',this.muted?'yes':'no')
      this.syncAudio()
      this.fx('pickup')
      button('audio').blur()
    }
    this.syncAudio()
    show('screen',document.fullscreenEnabled)
    byId('screen').onclick=async()=>{
      try{
        if(document.fullscreenElement)await document.exitFullscreen()
        else await document.documentElement.requestFullscreen()
      }catch{show('screen',false)}
    }
    document.addEventListener('fullscreenchange',()=>document.fullscreenElement
      ?icon('screen','contract','Exit full screen'):icon('screen','expand','Full screen'))
    this.home()
    Promise.all([R.init(), models.load()]).then(()=>{
      this.ready=true
      this.sky.draw(undefined,0)
      button('go').disabled=false
      show('race',!!endpoint)
      show('remix',!this.challenge)
      this.menuText()
    }).catch(()=>{
      title('message','Could not load the game. Reload to try again.')
      show('message',true)
    })
  }
  syncAudio(){
    this.sound.mute=this.muted
    this.muted?icon('audio','mute','Enable sound'):icon('audio','speaker','Mute sound')
  }
  fx(key:string){
    if(!this.muted&&this.cache.audio.exists(key))this.sound.play(key,{volume:.78})
  }
  state(mode:Mode){
    document.body.dataset.state=mode
    this.mode=mode
  }
  menuText(){
    title('best',this.best?seconds(this.best):this.high+'/10')
    byId('go').querySelector('span')!.textContent=this.ready?'Play':'Loading…'
    if(this.challenge){
      title('goal','Beat '+seconds(this.challenge.times[9])+' on the same course!')
    }else byId('goal').innerHTML='Catch <strong>10 stars</strong> and dodge the meteors!'
  }
  home(){
    if(this.mode!=='credits'&&this.mode!=='menu'&&this.challenge){
      this.challenge=null
      history.replaceState(null,'',location.pathname+location.search)
    }
    this.disconnect()
    this.mix.stop()
    this.f?.destroy()
    this.f=undefined
    this.state('menu')
    this.sky.bits=[]
    this.menuText()
    for(const id of ['shade','hold','stats','clock','rival'])show(id,false)
    for(const id of ['record','menu'])show(id,true)
    show('screen',document.fullscreenEnabled)
    show('race',this.ready&&!!endpoint)
    show('remix',this.ready&&!this.challenge)
    byId('tools').inert=false
    byId('menu').inert=false
  }
  dialog(header:string,detail:string,action:string,handler:()=>void,home=true){
    title('heading',header)
    title('detail',detail)
    title('again',action)
    title('home','Main menu')
    show('home',home)
    show('again',!!action)
    for(const id of ['url','sources','share'])show(id,false)
    show('shade',true)
    byId('tools').inert=true
    byId('menu').inert=true
    byId('again').onclick=handler
    button(action?'again':'home').focus({preventScroll:true})
  }
  startRound(seed?:number,patch?:Patch){
    this.seed=seed??crypto.getRandomValues(new Uint32Array(1))[0]
    this.f?.destroy()
    this.f=new Flight(this.seed,patch?TARGET:GOAL)
    if(patch)this.mix.begin(this.f,patch)
    title('target','/ '+this.f.goal)
    this.times=[]
    this.acc=0
    this.target=5
    this.sky.bits=[]
    this.state('playing')
    for(const id of ['shade','record','menu','screen'])show(id,false)
    for(const id of ['stats','clock','hold'])show(id,true)
    show('rival',!!(this.room||this.challenge))
    title('rival','Rival  0 / 10')
    byId('tools').inert=false
    icon('hold',this.room?'flag':'pause',this.room?'Leave race':'Pause')
    this.hud()
    this.fx('pickup')
  }
  hud(){
    const {stars,lives,mission,goal}=this.f!
    title('count',String(mission?.progress??stars))
    title('target','/ '+(mission?.target??goal))
    byId('stats').querySelector('img')!.hidden=!!mission
    byId('lives').setAttribute('aria-label',lives+' lives')
    Array.from(byId('lives').children).forEach((el,i)=>el.classList.toggle('empty',i>=lives))
  }
  pauseRound(){
    if(this.room){this.home();return}
    this.state('paused')
    this.dialog('Paused',this.f!.summary,'Resume',()=>this.resumeRound())
  }
  resumeRound(){
    this.hud()
    this.state('playing')
    show('shade',false)
    byId('tools').inert=false
  }
  end(race?:Finish){
    this.state('over')
    const f=this.f!
    const patch=this.mix.patch
    if(patch)this.mix.finish()
    const won=race?.won??f.won
    this.fx(won?'win':'loss')
    const newBest=!patch&&f.stars===GOAL&&(!this.best||f.time<this.best)
    if(newBest){this.best=f.time;set('time',String(f.time))}
    if(!patch&&f.stars>this.high){this.high=f.stars;set('stars',String(f.stars))}
    let heading=won?'Star scooper!':'Game over'
    let detail=f.summary+' in '+seconds(f.time)
    if(race){
      heading=won?'You won!':'Rival wins!'
      detail=race.reason==='disconnect'?'The other pilot left.':race.reason==='lives'
        ?(won?'Your rival':'You')+' ran out of lives.'
        :'Race time  '+seconds(race.timeMs/1000)
      if(race.bestMs)detail+='\nRace record  '+seconds(race.bestMs/1000)
      this.disconnect()
    }else if(won&&this.challenge){
      const diff=Math.round(f.time*100)-Math.round(this.challenge.times[9]*100)
      heading=diff<0?'You won!':diff===0?'Dead heat!':'Rival wins!'
      detail='You  '+seconds(f.time)+'   •   Rival  '+seconds(this.challenge.times[9])
    }else if(newBest)detail+='\nNew personal best!'
    if(patch&&won)heading=f.mission?'Mission complete!':'Remix complete!'
    this.dialog(heading,detail,race?'Race again':'Play again',()=>race?void this.join():this.startRound(this.challenge?.seed,patch))
    if(!patch&&f.stars===GOAL){
      show('share',true)
      title('share','Copy challenge link')
    }
  }
  async share(){
    const token=encodeChallenge({seed:this.seed,times:this.times})
    if(!token){title('share','Run too long to share');return}
    const link=location.origin+location.pathname+'#'+token
    try{await navigator.clipboard.writeText(link);title('share','Link copied!')}
    catch{
      const input=byId('url') as HTMLInputElement
      input.value=link
      input.hidden=false
      input.focus()
      input.select()
    }
  }

  disconnect(){
    this.session++
    if(this.room)void this.room.leave()
    this.room=undefined
  }

  async join(){
    this.home()
    this.challenge=null
    if(location.hash)history.replaceState(null,'',location.pathname+location.search)
    const session=this.session
    this.state('waiting')
    this.dialog('Live race','Waking the race server…\nThis can take up to a minute.','',()=>{})
    const fail=()=>{
      if(session!==this.session)return
      this.disconnect()
      this.state('over')
      this.dialog('Race ended','No rival found or the connection closed.','Play solo',()=>this.startRound())
    }
    try{
      const [{Client},health]=await Promise.all([import('@colyseus/sdk'),fetch(endpoint.replace(/^ws/,'http')+'/health',{signal:AbortSignal.timeout(75000)})])
      if(!health.ok)throw Error()
      if(session!==this.session)return
      const room=await new Client(endpoint).joinOrCreate('race')
      if(session!==this.session){void room.leave();return}
      this.room=room
      title('detail','Waiting for another pilot…\nFirst to 10 stars wins!')
      room.onLeave(fail)
      room.onError(fail)
      room.onMessage('start',({seed,countdownMs,bestMs}:{seed:number;countdownMs:number;bestMs:number|null})=>{
        if(session!==this.session)return
        this.seed=seed
        this.startsAt=performance.now()+countdownMs
        this.state('countdown')
        title('detail','First to 10 stars wins!'+(bestMs?'\nRace record  '+seconds(bestMs/1000):''))
      })
      room.onMessage('rival',({stars}:{stars:number})=>title('rival','Rival  '+stars+' / 10'))
      room.onMessage('finish',(data:Finish)=>{
        if(session!==this.session)return
        if(!this.f)this.startRound(this.seed)
        this.end(data)
      })
      room.send('ready',{})
    }catch{fail()}
  }

  update(_:number,delta:number){
    if(!this.ready)return
    const dt=Math.min(delta/1000,.15)
    if(this.mode==='countdown'){
      const remaining=this.startsAt-performance.now()
      if(remaining<=0)this.startRound(this.seed)
      else title('heading','Ready… '+Math.ceil(remaining/1000))
    }
    const f=this.f
    if(this.mode==='playing'&&f){
      if(this.mix.patch){
        const lives=f.lives,score=f.mission?.progress??f.stars,mission=f.mission
        this.mix.tick()
        const change=(f.mission?.progress??f.stars)-score
        if(lives!==f.lives||mission!==f.mission||change)this.hud()
        if(f.won||f.lives<=0){this.end();return}
        if(lives>f.lives)this.fx('hit')
        else if(lives<f.lives||(mission===f.mission&&change>0))this.fx('pickup')
      }
      this.acc+=dt
      while(this.acc>=STEP){
        this.acc-=STEP
        const dx=Number(this.keys.RIGHT.isDown||this.keys.D.isDown)-Number(this.keys.LEFT.isDown||this.keys.A.isDown)
        if(dx)this.target=f.pilot.translation().x+dx*.165
        f.step(this.target,(drop,hit)=>{
          if(!hit)return
          this.sky.burst(drop)
          if(drop.kind==='star')this.times.push(f.time)
          if(f.lives&&f.stars!==f.goal)this.fx(drop.kind==='star'?'pickup':'hit')
          if(motion)byId(drop.kind==='star'?'stats':'lives').animate([{transform:'scale(1.11)'},{transform:'scale(1)'}],{duration:190})
          this.hud()
          this.room?.send('progress',{stars:f.stars,lives:f.lives})
        },rock=>{
          this.sky.burst(rock,true)
          if(!this.muted&&this.cache.audio.exists('hit'))this.sound.play('hit',{volume:.23,rate:1.6})
        })
        if(f.won||f.lives<=0){
          if(this.room)this.state('finishing')
          else this.end()
          break
        }
      }
      title('clock',f.time.toFixed(1)+'s')
      if(this.challenge)title('rival','Rival  '+this.challenge.times.filter(t=>t<=f.time).length+' / 10')
    }
    this.sky.draw(f,this.mode==='paused'||this.mode==='editing'?0:dt)
  }
}

new Phaser.Game({
  type:Phaser.CANVAS,parent:'field',transparent:true,banner:false,
  scale:{mode:Phaser.Scale.RESIZE,width:innerWidth,height:innerHeight},
  scene:Scoop, input:{touch:{capture:false},keyboard:{capture:[]}},
  fps:{target:60,smoothStep:false}
})
