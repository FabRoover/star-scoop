import R from '@dimforge/rapier2d-compat'

export type Kind = 'star' | 'rock'
export interface Drop { kind: Kind; body: R.RigidBody; collider: R.Collider; id: number }
export const STEP = 1 / 60
export const GOAL = 10
export const clamp = (x: number, a: number, b: number) => Math.min(b, Math.max(a, x))

// Normalized 10 x 10 field so a race has the same physics on phones and desktops.
export class Flight {
  world = new R.World({x:0, y:0.98})
  pilot = this.world.createRigidBody(R.RigidBodyDesc.kinematicPositionBased().setTranslation(5, 8.4))
  hull = this.world.createCollider(R.ColliderDesc.cuboid(0.52,0.24).setSensor(true), this.pilot)
  drops: Drop[] = []
  time = 0
  invincible = 0
  stars = 0
  lives = 3
  tilt = 0
  next = 0
  wave = 0
  id = 0
  constructor(private seed: number){
    this.world.timestep = STEP
  }

  private random(){
    this.seed = (Math.imul(1664525, this.seed) + 1013904223) >>> 0
    return this.seed / 4294967296
  }

  private spawn(kind: Kind, x: number, speed: number){
    const body = this.world.createRigidBody(R.RigidBodyDesc.dynamic().setTranslation(x,-0.42).setLinvel(0,speed))
    const collider = this.world.createCollider(R.ColliderDesc.ball(kind === 'star' ? .32 : .18).setSensor(true),body)
    this.drops.push({kind,body,collider,id:this.id++})
  }

  step(target: number, contact:(drop:Drop, caught:boolean)=>void){
    this.time+=STEP
    this.invincible-=STEP
    const x = this.pilot.translation().x
    const dx = clamp(clamp(target,.67,9.33)-x,-.182,.182)
    this.pilot.setNextKinematicTranslation({x:x+dx,y:8.4})
    this.tilt+=(-dx*1.2-this.tilt)*.14

    if(this.time>=this.next){
      const speed = 2.35+Math.min(2.15,this.time*.077)
      const sx = this.wave===0 ? 5 : .78+this.random()*8.44
      this.spawn('star',sx,speed)
      if(this.wave>=1){
        const options = Array.from({length:9},(_,i)=>i+1).filter(x=>Math.abs(x-sx)>1.68)
        const m = options[Math.floor(this.random()*options.length)]
        this.spawn('rock',m,speed+.08)
        if(this.wave>=6 && this.wave%2===0){
          const rest=options.filter(x=>Math.abs(x-m)>1.75)
          this.spawn('rock',rest[Math.floor(this.random()*rest.length)],speed+.12)
        }
      }
      this.wave++
      this.next+=Math.max(.74,1.17-this.time*.018)
    }

    this.world.step()
    for(let i=this.drops.length-1;i>=0;i--){
      const drop = this.drops[i]
      const overlap=this.world.intersectionPair(this.hull,drop.collider)
      if(!overlap && drop.body.translation().y<11)continue
      const caught = overlap && (drop.kind==='star' || this.invincible<=0)
      if(caught){
        if(drop.kind==='star')this.stars++
        else {this.lives--; this.invincible=1.35}
      }
      contact(drop,caught)
      this.world.removeRigidBody(drop.body)
      this.drops.splice(i,1)
      if(this.stars===GOAL || !this.lives)break
    }
  }

  destroy(){this.world.free()}
}
