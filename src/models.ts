import * as T from 'three/webgpu'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import type {Kind} from './physics'

type Item = Kind | 'ship'
export interface Sprite {
  kind: Item
  x: number
  y: number
  size: number
  spin: number
  turn: number
}

function star(){
  const shape = new T.Shape()
  const points = Array.from({length:10},(_,i)=>{
    const a = Math.PI*i/5
    const r = i%2===0 ? .5 : .266
    return new T.Vector2(Math.sin(a)*r, Math.cos(a)*r)
  })
  points.forEach((p,i)=>{
    const a=p.clone().lerp(points[(i+9)%10],.17)
    const b=p.clone().lerp(points[(i+1)%10],.17)
    if(i===0) shape.moveTo(a.x,a.y)
    else shape.lineTo(a.x,a.y)
    shape.quadraticCurveTo(p.x,p.y,b.x,b.y)
  })
  shape.closePath()
  const geo = new T.ExtrudeGeometry(shape,{depth:.068,bevelThickness:.055,bevelSize:.044,bevelSegments:5,curveSegments:6})
  geo.center()
  return new T.Mesh(geo,[
    new T.MeshStandardMaterial({color:0xffe343,emissive:0xffb604,emissiveIntensity:.48,roughness:.3}),
    new T.MeshStandardMaterial({color:0xffaa12,emissive:0xff7d00,emissiveIntensity:.37,roughness:.28})
  ])
}

export class Models {
  private scene=new T.Scene()
  private camera=new T.OrthographicCamera(-1,1,1,-1,1,4000)
  private renderer?:T.WebGPURenderer
  private meshes={} as Record<Item,T.Object3D>
  private pool:Record<Item,T.Object3D[]>={ship:[],star:[],rock:[]}
  private images:Record<Item,HTMLImageElement[]>={ship:[],star:[],rock:[]}
  private parent=document.querySelector('#models')!
  private eyes?:T.Object3D
  private w=0
  private h=0

  async load(){
    try{
      const params=new URLSearchParams(location.search)
      if(params.get('gpu')==='off')throw Error('Canvas mode')
      const renderer=new T.WebGPURenderer({alpha:true,antialias:true,forceWebGL:params.get('gpu')==='gl'||!('gpu' in navigator)})
      const loader = new GLTFLoader()
      const [ship,rock] = await Promise.all([loader.loadAsync('./saucer.glb'),loader.loadAsync('./meteor.glb'),renderer.init()])
      renderer.setPixelRatio(Math.min(2,window.devicePixelRatio))
      renderer.setClearColor(0,0)
      this.camera.position.z=2000
      const key=new T.DirectionalLight(0xfff4e6,2.08)
      key.position.set(-4,6,4)
      const rim=new T.DirectionalLight(0xc0eaff,1.7)
      rim.position.set(3,4,-2)
      this.scene.add(new T.HemisphereLight(0xffffff,0xb5acff,1.48),key,rim)
      this.meshes={ship:ship.scene,rock:rock.scene,star:star()}
      this.renderer=renderer
      this.parent.append(renderer.domElement)
      document.body.dataset.renderer='isWebGPUBackend' in renderer.backend ? 'webgpu':'webgl'
    }catch{
      await Promise.all(['ship.webp','rock.webp','star.svg'].map(async file=>{
        const image=new Image()
        image.src='./'+file
        await image.decode()
      }))
      document.body.dataset.renderer='canvas'
    }
  }

  draw(items:Sprite[],t:number,w:number,h:number){
    const used={ship:0,star:0,rock:0}
    const r=this.renderer
    if(!r){
      // Same objects rendered to transparent stills for devices without hardware 3D.
      for(const {kind,x,y,size,spin} of items){
        const pool=this.images[kind]
        const index=used[kind]++
        if(!pool[index]){
          const img=new Image()
          img.src='./'+({star:'star.svg',ship:'ship.webp',rock:'rock.webp'})[kind]
          img.style.position='absolute'
          this.parent.append(img)
          pool.push(img)
        }
        const img=pool[index]
        img.hidden=false
        img.width=Math.round(size)
        img.style.transform='translate('+x+'px,'+y+'px) translate(-50%,-50%) rotate('+(-spin)+'rad)'
      }
      for(const k of Object.keys(used) as Item[])this.images[k].slice(used[k]).forEach(o=>o.hidden=true)
      return
    }
    if(this.w!==w||this.h!==h){
      this.w=w
      this.h=h
      r.setSize(w,h)
      Object.assign(this.camera,{left:0,right:w,top:h,bottom:0})
      this.camera.updateProjectionMatrix()
    }
    for(const {kind,x,y,size,spin,turn} of items){
      const pool=this.pool[kind]
      const index=used[kind]++
      if(!pool[index]){
        const clone=this.meshes[kind].clone(); pool.push(clone)
        this.scene.add(pool[index])
        if(kind==='ship')this.eyes=clone.getObjectByName('Eyes')
      }
      const o=pool[index]
      o.visible=true
      o.position.set(x,h-y,kind==='ship'?0:200)
      o.scale.setScalar(size/({ship:4.165,rock:2,star:1})[kind])
      o.rotation.set(kind==='rock'?spin*.45:kind==='star'?.08:.016,turn,spin,'ZXY')
    }
    for(const k of Object.keys(used) as Item[])this.pool[k].slice(used[k]).forEach(o=>o.visible=false)
    if(this.eyes)this.eyes.scale.y=Math.min(1, .07+Math.abs((t%4)-3.7)*14)
    r.render(this.scene,this.camera)
  }
}
