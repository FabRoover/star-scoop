import R from '@dimforge/rapier2d-compat'
import type { Effect, EventName, Program } from './rules'
import type { Frame } from './game-api'

export type Kind = 'star' | 'rock'
export interface Drop { kind: Kind; body: R.RigidBody; collider: R.Collider; id: number }
export type Mark={shape:string,x:number,y:number,r:number,color:string,angle:number}
interface Rocket { x:number; y:number; angle:number; target?:number; expires:number }
export const STEP = 1 / 60
export const GOAL = 10
export const clamp = (x: number, a: number, b: number) => Math.min(b, Math.max(a, x))

// Normalized 10 x 10 field so a race has the same physics on phones and desktops.
export class Flight {
  world = new R.World({x:0, y:0.98})
  pilot = this.world.createRigidBody(R.RigidBodyDesc.kinematicPositionBased().setTranslation(5, 8.4))
  hull = this.world.createCollider(R.ColliderDesc.cuboid(0.52,0.24).setSensor(true), this.pilot)
  drops: Drop[] = []
  rockets: Rocket[] = []
  private nextShot = 0
  time = 0
  invincible = 0
  stars = 0
  misses = 0
  lives = 3
  tilt = 0
  next = 0
  wave = 0
  id = 0
  private seed: number
  readonly goal: number
  art:Mark[]=[]
  mission?:{text:string,target:number,progress:number}
  get endless(){return this.goal===Infinity}
  get speed(){
    if(!this.endless)return 1
    // Both survival and catches raise the pace. Approach 3.4× smoothly, leaving
    // enough time to read the next wave even in a very long run.
    const pressure=this.time*.008+this.stars*.01
    return 1+2.4*pressure/(1+pressure)
  }
  get won(){return this.mission?this.mission.progress>=this.mission.target:this.stars>=this.goal}
  get summary(){
    if(this.endless)return this.stars+(this.stars===1?' star':' stars')
    const m=this.mission
    return m?m.text+' · '+m.progress+' / '+m.target:this.stars+' of '+this.goal+' stars'
  }
  program?: Program
  private until: Partial<Record<Effect,number>> = {}
  private rate = 1
  private motion: readonly number[] = []

  constructor(seed: number, goal = GOAL){
    this.seed=seed
    this.goal=goal
    this.world.timestep = STEP
  }

  install(program?: Program, motion: readonly number[] = []){
    this.art=[]
    this.mission=undefined
    this.program=program
    this.motion=motion.map(v=>Number.isFinite(v) ? clamp(v,-2,2) : 0)
    this.until={}
    this.rockets=[]
    this.nextShot=this.time
    this.fire('start')
    this.applyMotion()
  }

  applyFrame({art,edits,task,points,life,births}:Frame){
    this.art=art
    // Endless runs score only by catching stars from the normal wave schedule.
    if(!this.endless){
      if(task&&!this.mission)this.mission={...task,progress:0}
      if(this.mission)this.mission.progress=Math.min(this.mission.target,this.mission.progress+points)
      else this.stars=Math.min(this.goal,this.stars+points)
      if(life<0&&this.invincible<=0){this.lives--;this.invincible=1.35}
      if(life>0)this.lives=Math.min(3,this.lives+1)
      for(const b of births??[])if(this.drops.length<24)this.spawn(b.kind,b.x,b.vy,b.y,b.vx)
    }
    for(const edit of edits){
      const index=this.drops.findIndex(d=>d.id===edit.id)
      if(index<0)continue
      const {body,kind}=this.drops[index]
      if(this.endless&&kind==='star'){
        if(edit.vx===undefined&&edit.vy===undefined)continue
        const v=body.linvel()
        // Bound against free fall at this height, so repeated edits can't
        // compound into stopping or reversing a star.
        const fall=this.speed*Math.sqrt(2.35**2+2*.98*Math.max(0,body.translation().y+.42))
        body.setLinvel({x:clamp(edit.vx??v.x,-4,4),y:clamp(edit.vy??v.y,fall*.65,fall*1.25)},true)
      }else if(edit.remove){
        this.world.removeRigidBody(body)
        this.drops.splice(index,1)
      }else{
        const p=body.translation(),v=body.linvel()
        if(edit.x!==undefined||edit.y!==undefined)body.setTranslation({x:edit.x??p.x,y:edit.y??p.y},true)
        if(edit.vx!==undefined||edit.vy!==undefined)body.setLinvel({x:edit.vx??v.x,y:edit.vy??v.y},true)
      }
    }
  }

  remaining(effect: Effect){
    const left=(this.until[effect]??0)-this.time
    return left>1e-8 ? left : 0
  }

  active(effect: Effect){return this.remaining(effect)>0}

  private fire(event: EventName){
    if(!this.program)return
    for(const {effect,seconds} of this.program.fire(event)){
      // Retriggers refresh the timer. Opposing speed effects replace each other.
      if(effect==='slow')delete this.until.surge
      if(effect==='surge')delete this.until.slow
      this.until[effect]=this.time+seconds
    }
  }

  private updateRockets(intercept?:(rock:Drop)=>void){
    if(this.active('rockets') && this.time>=this.nextShot){
      const ship=this.pilot.translation()
      this.rockets.push({x:ship.x,y:ship.y-.4,angle:0,expires:this.time+1.25})
      this.nextShot=this.time+.5
    }
    // Each projectile tracks a different incoming meteor. Fire straight up in clear skies.
    for(let i=this.rockets.length-1;i>=0;i--){
      const shot=this.rockets[i]
      const rock=this.drops.find(d=>d.id===shot.target) ?? this.drops.find(d=>
        d.kind==='rock' && d.body.translation().y<shot.y && !this.rockets.some(r=>r.target===d.id))
      if(rock){
        shot.target=rock.id
        const p=rock.body.translation(),dx=p.x-shot.x,dy=p.y-shot.y
        if(Math.hypot(dx,dy)<.44){
          intercept?.(rock)
          this.world.removeRigidBody(rock.body)
          this.drops.splice(this.drops.indexOf(rock),1)
          this.rockets.splice(i,1)
          continue
        }
        shot.angle=Math.atan2(dx,-dy)
      }else shot.angle=0
      shot.x+=Math.sin(shot.angle)*11*STEP
      shot.y-=Math.cos(shot.angle)*11*STEP
      if(shot.y<-.5||shot.y>9||this.time>=shot.expires)this.rockets.splice(i,1)
    }
  }

  private applyMotion(){
    const rate = this.active('slow') ? .58 : this.active('surge') ? 1.35 : 1
    const drift=this.active('drift'),magnet=this.active('magnet')
    const ship=this.pilot.translation().x
    for(const {body,kind,id} of this.drops){
      const p=body.translation(),v=body.linvel()
      let vx=0
      if(kind==='star'){
        if(magnet && p.y>=2.5)vx=clamp((ship-p.x)*3,-3.8,3.8)
        else if(this.motion.length){
          const period=2*Math.PI
          const phase=((this.time+id)%period)/period
          vx=this.motion[Math.floor(phase*this.motion.length)]
        }
      }else if(drift)vx=2.4*Math.sin(this.time*3.5+id)
      vx=clamp(vx,(.55-p.x)/STEP,(9.45-p.x)/STEP)
      // Scale the existing fall only on rate transitions so gravity is reversible.
      if(rate!==this.rate)body.setGravityScale(rate,true)
      if(vx!==v.x || rate!==this.rate)body.setLinvel({x:vx,y:v.y*rate/this.rate},true)
    }
    this.rate=rate
  }

  private random(){
    this.seed = (Math.imul(1664525, this.seed) + 1013904223) >>> 0
    return this.seed / 4294967296
  }

  private spawn(kind: Kind, x: number, speed: number,y=-.42,vx=0){
    if(this.drops.length>=32)return
    const body = this.world.createRigidBody(R.RigidBodyDesc.dynamic().setTranslation(x,y)
      .setLinvel(vx,speed*this.rate).setGravityScale(this.rate))
    const collider = this.world.createCollider(R.ColliderDesc.ball(kind === 'star' ? .32 : .18).setSensor(true),body)
    this.drops.push({kind,body,collider,id:this.id++})
  }

  step(target: number, contact:(drop:Drop, caught:boolean)=>void, intercept?:(rock:Drop)=>void){
    if(this.endless&&this.lives<=0)return
    this.time+=STEP
    this.invincible-=STEP
    const x = this.pilot.translation().x
    const dx = clamp(clamp(target,.67,9.33)-x,-.182,.182)
    this.pilot.setNextKinematicTranslation({x:x+dx,y:8.4})
    this.tilt+=(-dx*1.2-this.tilt)*.14

    if(this.time>=this.next){
      this.fire('wave')
      const pace=this.speed
      const speed=this.endless ? 2.35*pace : 2.35+Math.min(2.15,this.time*.077)
      if(this.endless)this.world.gravity.y=.98*pace*pace
      // An occasional straight shot at the launch-time lane discourages
      // parking in a corner. Keep that wave's star clear of the shot.
      const aimed=this.endless&&this.wave>0&&this.wave%5===0
      let sx=this.wave===0 ? 5 : .78+this.random()*8.44
      if(aimed&&Math.abs(sx-x)<1.68)sx+=sx<=5?4.2:-4.2
      this.spawn('star',sx,speed)
      const twin = !this.endless&&this.active('double') ? sx+(sx<=5 ? 2 : -2) : undefined
      if(twin!==undefined)this.spawn('star',twin,speed)
      if(this.wave>=1){
        const options = Array.from({length:9},(_,i)=>i+1).filter(x=>
          Math.abs(x-sx)>1.68 && (twin===undefined || Math.abs(x-twin)>1.68))
        const m = aimed ? x : options[Math.floor(this.random()*options.length)]
        this.spawn('rock',m,speed+.08)
        if(this.wave>=6 && this.wave%2===0){
          const rest=options.filter(x=>Math.abs(x-m)>1.75)
          if(rest.length)this.spawn('rock',rest[Math.floor(this.random()*rest.length)],speed+.12)
        }
      }
      this.wave++
      this.next+=this.endless ? 1.17/(1+.55*(pace-1)) : Math.max(.74,1.17-this.time*.018)
    }

    if(this.program)this.applyMotion()
    else if(this.endless){
      // A velocity edit can outlive the worker frame that issued it.
      for(const {body,kind} of this.drops){
        if(kind!=='star')continue
        const v=body.linvel()
        if(!v.x)continue
        const x=body.translation().x
        const vx=clamp(v.x,(.55-x)/STEP,(9.45-x)/STEP)
        if(vx!==v.x)body.setLinvel({x:vx,y:v.y},true)
      }
    }
    this.world.step()
    if(this.rockets.length||this.active('rockets'))this.updateRockets(intercept)
    for(let i=this.drops.length-1;i>=0;i--){
      const drop = this.drops[i]
      const overlap=this.world.intersectionPair(this.hull,drop.collider)
      const pos=drop.body.translation()
      if(!overlap && pos.y<11 && pos.y>-2 && pos.x>-1 && pos.x<11)continue
      const caught = overlap && (drop.kind==='star' || (this.invincible<=0 && !this.active('shield')))
      if(drop.kind==='star'){
        if(caught){this.stars=Math.min(this.goal,this.stars+1); this.fire('catch')}
        else {this.misses++; this.fire('miss')}
      }else if(caught){
        this.lives--
        this.invincible=1.35
        this.fire('hit')
      }
      contact(drop,caught)
      this.world.removeRigidBody(drop.body)
      this.drops.splice(i,1)
      if(this.won || !this.lives)break
    }
  }

  destroy(){this.world.free()}
}
