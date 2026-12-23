import { bootstrap, snippet, readFrame, type Frame } from './game-api'
import type { Flight } from './physics'

// Exactly one frame may be in flight. A slow or stuck worker never blocks Phaser.
export class Invention {
  private worker=new Worker(new URL('./invent-worker.ts',import.meta.url),{type:'module'})
  private result?:Frame
  private failed?:Error
  private pending=false
  private request=0
  private last=-1
  private origin=0
  private timer=0
  constructor(readonly code:string,readonly prompt:string){}

  private send(message:object,timeout=1200){
    return new Promise<Frame|undefined>((resolve,reject)=>{
      const fail=(reason:string)=>{
        this.close()
        reject(new Error(reason))
      }
      this.timer=window.setTimeout(()=>fail('The script took too long to respond.'),timeout)
      this.worker.onerror=e=>{e.preventDefault();fail('Could not start the code sandbox.')}
      this.worker.onmessage=({data})=>{
        clearTimeout(this.timer)
        if(data.type==='ready')resolve(undefined)
        else if(data.type==='frame'){
          try{resolve(readFrame(data.json))}catch{fail('The script returned invalid game data.')}
        }else fail(data.message||'Script stopped.')
      }
      this.worker.postMessage(message)
    })
  }

  // Exercise the actual code with sample objects before disturbing the current round.
  async check(){
    await this.send({type:'init',bootstrap,code:snippet(this.code)},12000)
    let changed=false
    for(let i=0;i<=60;i++){
      const input={t:i*.05,dt:.05,reset:i===0,player:{x:2+i*.1,y:8.4,lives:3,score:0},
        stars:[{x:4,y:i*.15,id:1,kind:'star',vx:0,vy:2.5}],rocks:[{x:6,y:i*.15,id:2,kind:'rock',vx:0,vy:3}]}
      const frame=await this.send({type:'step',json:JSON.stringify(input)})
      if(!frame)throw Error('Missing test frame.')
      if(frame.art.some(a=>a.x>=0&&a.x<=10&&a.y>=0&&a.y<=10)||frame.edits.length||frame.life||frame.points||frame.births?.length)changed=true
    }
    if(!changed)throw Error('No visible change in the first three seconds. Try a more specific idea.')
  }

  reset(f:Flight){
    this.request++
    this.result=undefined
    this.failed=undefined
    this.origin=f.time
    this.last=-1
    f.install()
  }

  tick(f:Flight){
    if(this.failed)throw this.failed
    if(this.result){
      f.applyFrame(this.result)
      this.result=undefined
    }
    const t=f.time-this.origin
    if(this.pending||t-this.last<1/30-.001||f.won||f.lives<=0)return
    const drops=f.drops.map(d=>{
      const {x,y}=d.body.translation(),v=d.body.linvel()
      return {id:d.id,kind:d.kind,x,y,vx:v.x,vy:v.y}
    })
    const input={t,dt:this.last<0?1/30:Math.min(.15,t-this.last),reset:this.last<0,
      player:{x:f.pilot.translation().x,y:8.4,lives:f.lives,score:f.mission?.progress??f.stars},
      stars:drops.filter(d=>d.kind==='star'),rocks:drops.filter(d=>d.kind==='rock')}
    this.last=t
    const version=this.request
    this.pending=true
    this.send({type:'step',json:JSON.stringify(input)}).then(frame=>{
      if(version===this.request)this.result=frame
    },error=>{this.failed=error}).finally(()=>{this.pending=false})
  }

  close(){
    this.request++
    clearTimeout(this.timer)
    this.worker.terminate()
  }
}
