import Phaser from 'phaser'
import { Flight, clamp, type Drop } from './physics'
import { Models, type Sprite } from './models'
import { paint } from './paint'

const smallMotion=matchMedia('(prefers-reduced-motion: reduce)').matches
const field=document.getElementById('field')!

export class Sky {
  g:Phaser.GameObjects.Graphics
  lamps:Phaser.GameObjects.Image[]=[]
  bits:{x:number,y:number,dx:number,dy:number,life:number,c:number,r:number}[]=[]
  dust=Array.from({length:100},()=>[Math.random(),Math.random(),Math.random(),Math.random()*Math.PI*2])
  tick=0
  constructor(private scene:Phaser.Scene,private models:Models){
    this.g=scene.add.graphics()
    for(const [color,hex] of [['gold','#ffb100'],['red','#ff411f'],['cyan','#00f5fe']]){
      const texture = scene.textures.createCanvas(color,128,128)!
      const ctx=texture.getContext(),grad=ctx.createRadialGradient(64,64,0,64,64,64)
      grad.addColorStop(0,hex+'d0')
      grad.addColorStop(.4,hex+'55')
      grad.addColorStop(1,hex+'00')
      ctx.fillStyle=grad
      ctx.fillRect(0,0,128,128)
      texture.refresh()
    }
  }
  width(){
    const {width,height}=this.scene.scale
    // Keep the 76 px mobile ship fully visible at both limits of the hull's travel.
    const margin=Math.min(76,height*.2)+6
    return Math.max(1,Math.min(width,height*1.7,(width-margin)/.866))
  }
  screen(x:number){return this.scene.scale.width/2+(x-5)*this.width()/10}
  world(x:number){return (x-this.scene.scale.width/2)*10/this.width()+5}

  burst(drop:Drop,intercepted=false){
    const p=drop.body.translation(),gold=drop.kind==='star'
    for(let i=0;i<(smallMotion?4:19);i++){
      const angle = Math.random()*Math.PI*2, velocity=70+Math.random()*205
      this.bits.push({x:this.screen(p.x),y:p.y*this.scene.scale.height/10,
        dx:velocity*Math.cos(angle),dy:velocity*Math.sin(angle)-70,life:.42+Math.random()*.31,
        c:i%3===0?0xfff9e4:gold?0xffd625:0xff5536,r:2+Math.random()*7})
    }
    if(!gold&&!intercepted&&!smallMotion)this.scene.cameras.main.shake(140,.005)
  }

  private sparkle(x:number,y:number,r:number,color:number,a:number){
    this.g.fillStyle(color,a)
    this.g.fillTriangle(x-r*.8,y,x,y-r*.22,x+r*.8,y)
    this.g.fillTriangle(x-r*.8,y,x,y+r*.22,x+r*.8,y)
    this.g.fillTriangle(x,y-r,x-r*.22,y,x,y+r)
    this.g.fillTriangle(x,y-r,x+r*.22,y,x,y+r)
  }

  private rocket(x:number,y:number,angle:number,size:number,t:number){
    const g=this.g,scale=size/36,flame=33+3*Math.sin(t*27)
    g.save().translateCanvas(x,y).rotateCanvas(angle).scaleCanvas(scale,scale)
    g.fillStyle(0xff7138,.32).fillTriangle(-8,10,8,10,0,flame+12)
    g.fillStyle(0xff851e).fillTriangle(-6,10,6,10,0,flame)
    g.fillStyle(0xfff691).fillTriangle(-4,10,4,10,0,flame*.78)
    g.fillStyle(0x7265ba).fillRoundedRect(-5,8,10,6,1.5)
    for(const s of [-1,1])g.fillStyle(0xff4272).fillTriangle(s*5,0,s*12,14,s*4,11)
    g.fillStyle(0x9cd6ff).fillRoundedRect(-7,-10,14,21,5)
    g.fillStyle(0xfffefa).fillRoundedRect(-7,-10,11,21,5)
    g.fillStyle(0xff4272).fillTriangle(0,-20,-7,-7,7,-7)
    g.fillStyle(0x342064).fillCircle(0,-1,4.8)
    g.fillStyle(0x22eaff).fillCircle(0,-1,3.3)
    g.fillStyle(0xffffff).fillCircle(-1,-2,1.4)
    g.restore()
  }

  draw(f:Flight|undefined,dt:number){
    const {width:w,height:h}=this.scene.scale
    this.tick+=dt
    const t=smallMotion?0:this.tick
    const g=this.g
    g.clear()
    for(const [x,y,r,offset] of this.dust){
      const a=.56+.32*Math.sin(t*1.75+offset)
      if(r>.9)this.sparkle(x*w,y*h,4+r*4,0xacf6ff,a)
      else g.fillStyle(0xe3ecff,a).fillCircle(x*w,y*h,.5+r)
    }
    let lights=0
    const glow=(x:number,y:number,size:number,c:string)=>{
      const l=this.lamps[lights]??=this.scene.add.image(x,y,c).setDepth(-1)
      lights++
      l.setTexture(c).setPosition(x,y).setDisplaySize(size,size).setVisible(true)
    }
    const objects:Sprite[]=[]
    const object=(s:Sprite)=>{
      const {kind,x,y,size:d}=s
      if(kind==='rock'){
        glow(x,y,d*2.35,'red')
        const tail=f?0:.53
        for(let i=0;i<14;i++){
          const p=(i/14+t*1.22)%1
          const off=(Math.sin(i*35)*.27+tail*p)*d
          g.fillStyle(i%3?0xff4f29:0xffb735,(1-p)*.82).fillEllipse(x+off,y-d*(.23+p*.99),d*(1-p)*.32,d*(1-p)*.49)
        }
      }else if(kind==='star'){
        glow(x,y,d*2.3,'gold')
        this.sparkle(x-d*.46,y-d*.18,d*.13,0xfff6b4,.7+.27*Math.sin(t*4))
        this.sparkle(x+d*.41,y+d*.43,d*.085,0xffffff,.69)
      }else{
        glow(x,y+d*.235,d*1.34,'cyan')
        for(let i=0;i<6;i++){
          const p=(t*1.15+i/6)%1
          g.fillStyle(0x99fffa,.77*(1-p)).fillEllipse(x,y+d*(.26+p*.2),d*(.33-p*.24),d*.027)
        }
      }
      objects.push(s)
    }
    if(!f){
      const wide=w>=h*5/6
      const landscape=wide&&w>h&&h<=550
      const d=Math.min(w*.44,h*(landscape?.31:.221))
      const cx=w*(landscape?.23:.5)
      const cy=h*(landscape?.695:wide?.422:.413)+Math.sin(t*2.25)*d*.028
      const sep=Math.min(w*(landscape?.192:.37),h*(landscape?.345:.275))
      object({kind:'ship',x:cx,y:cy,size:d,spin:.078*Math.sin(t*1.45)+.044,turn:Math.sin(t*1.1)*.15})
      object({kind:'star',x:cx-sep*.84,y:cy+d*.037+Math.sin(t*2.4)*5,size:d*.34,spin:.32,turn:Math.cos(t)*.37})
      object({kind:'star',x:cx+sep*.83,y:cy-d*.135+Math.cos(t*2)*6,size:d*.245,spin:-.26,turn:Math.sin(t)*.4})
      if(wide&&!landscape){
        object({kind:'rock',x:w/2+Math.min(w*.39,h*.534),y:h*.37+Math.sin(t)*7,size:d*.36,spin:-t*.33,turn:t*.4})
        object({kind:'rock',x:w/2-Math.min(w*.36,h*.56),y:h*.664+Math.cos(t*1.4)*8,size:d*.234,spin:t*.36,turn:t*.7})
      }
    }else{
      const d=clamp(this.width()*.13,Math.min(h*.2,76),h*.225)
      const x=this.screen(f.pilot.translation().x),y=h*.84
      if(f.active('shield')){
        const r=d*(.59+.012*Math.sin(3*t))
        g.fillStyle(0x44faff,.13).fillCircle(x,y,r)
        g.lineStyle(r*.11,0x19edff,.28).strokeCircle(x,y,r)
        g.lineStyle(Math.max(2,r*.032),0x8bffff,.95).strokeCircle(x,y,r)
        g.lineStyle(r*.05,0xffffff,.8).beginPath().arc(x,y,r*.9,3.8,4.34).strokePath()
        this.sparkle(x-r*.61,y-r*.79,r*.16,0xffffff,.95)
      }
      if(f.invincible<=0 || Math.sin(f.time*28)>.05)
        object({kind:'ship',x,y,size:d,spin:f.tilt,turn:-f.tilt*.92})
      const drops=f.drops.map((drop)=>{
        const p=drop.body.translation()
        const isRock=drop.kind==='rock'
        const angle=f.time+drop.id*8.89
        const s={kind:drop.kind,x:this.screen(p.x),y:p.y*h/10}
        const size=Math.max(Math.min(38,h*.096),d*(isRock?.415:.4))
        if(!isRock && f.active('magnet') && p.y>=2.5 && s.y<y){
          const u=(t*1.45+.5)%1
          g.lineStyle(size*.15,0xff6fdf,.2).lineBetween(s.x,s.y,x,y)
          g.lineStyle(1.5,0xffbef5,.7).lineBetween(s.x,s.y,x,y)
          this.sparkle(s.x+(x-s.x)*u,s.y+(y-s.y)*u,size*.15,0xfff1fb,.96)
        }
        if(f.active('surge')){
          g.lineStyle(size*.045,0xffcf81,.68)
          g.lineBetween(s.x-size*.38,s.y-size*.32,s.x-size*.38,s.y-size*1.33)
          g.lineBetween(s.x+size*.38,s.y-size*.32,s.x+size*.38,s.y-size*.94)
        }else if(f.active('slow')){
          g.lineStyle(size*.05,0x91efff,.7).strokeCircle(s.x,s.y,size*.55)
          this.sparkle(s.x-size*.32,s.y-size*.68,size*.15,0xb1faff,.9)
          this.sparkle(s.x+size*.28,s.y-size*.9,size*.1,0xeaffff,.72)
        }
        object({...s,size,spin:isRock?angle*.6:Math.sin(2*angle)*.23,turn:isRock?angle:Math.sin(3.4*angle)*.48})
        return s
      })
      field.dataset.objects=JSON.stringify(drops)
    }
    const playing=document.body.dataset.state==='playing'
    if(f?.art.length){
      const unit=Math.min(this.width(),h)/10
      const art=f.art.slice(0,64).map(a=>{
        const mark={...a,x:this.screen(a.x),y:a.y*h/10,r:Math.max(3,a.r*unit)}
        paint(g,mark)
        return mark
      })
      if(playing)field.dataset.art=JSON.stringify(art)
    }
    if((!f?.art.length||!playing) && field.dataset.art)delete field.dataset.art
    const shots=f?.program && f.rockets.map(r=>{
      const x=this.screen(r.x),y=r.y*h/10,size=clamp(this.width()*.036,29,52)
      // Project heading through the same aspect ratio as the playfield.
      const heading=Math.atan2(Math.sin(r.angle)*this.width(),Math.cos(r.angle)*h)
      glow(x,y,size*1.55,'cyan')
      this.rocket(x,y,heading,size,t)
      return {x,y}
    })
    if(shots && playing)field.dataset.rockets=JSON.stringify(shots)
    else if(field.dataset.rockets)delete field.dataset.rockets
    for(let i=lights;i<this.lamps.length;i++)this.lamps[i].setVisible(false)
    for(const b of this.bits){
      b.x+=b.dx*dt
      b.y+=b.dy*dt
      b.dy+=360*dt
      b.life-=dt
      this.sparkle(b.x,b.y,b.r,b.c,clamp(b.life*3,0,1))
    }
    this.bits=this.bits.filter(b=>b.life>0)
    this.models.draw(objects,t,w,h)
  }
}
