// The whole snippet runs in a QuickJS worker. It receives copies of game state.
export const bootstrap=`
let state={}
globalThis.__step = frame => {
  if(frame.reset) state={}
  const {t,dt,player,stars,rocks}=frame
  const items=[...stars,...rocks]
  const original=items.map(d=>({...d}))
  const art=[]
  const births=[]
  let task,points=0,life=0
  function draw(shape,color,x,y,r=0.4,angle=0){
    if(art.length<64)art.push({shape,color,x,y,r,angle})
  }
  function touch(x,y,r=.4){
    return Math.hypot(x-player.x,y-player.y)<r+.4
  }
  function goal(text,target){task={text,target}}
  function point(n=1){points+=n}
  function hurt(){life=-1}
  function heal(){life=1}
  function spawn(kind,x,y,vx=0,vy=2){
    if(births.length<6)births.push({kind,x,y,vx,vy})
  }
  globalThis.play(t,dt,state,player,stars,rocks,draw,touch,goal,point,hurt,heal,rocks,spawn)
  // Accept common array operations as well as explicit spawn and remove calls.
  for(const [list,kind] of [[stars,"star"],[rocks,"rock"]]){
    for(const d of list)if(d && d.id===undefined && !items.includes(d))spawn(kind,d.x,d.y,d.vx,d.vy)
  }
  const edits=[]
  items.forEach((d,i)=>{
    const before=original[i]
    if(d.remove||(!stars.includes(d)&&!rocks.includes(d))){edits.push({id:before.id,remove:true});return}
    const edit={id:before.id}
    for(const k of ['x','y','vx','vy'])if(d[k]!==before[k])edit[k]=d[k]
    if(Object.keys(edit).length>1)edits.push(edit)
  })
  return {art,edits,task,points,life,births}
}
`

export function snippet(code:string){
  if(!code.trim()||code.length>6000)throw Error('Write a mechanic of up to 6,000 characters.')
  return `"use strict";globalThis.play=function(t,dt,s,player,stars,rocks,draw,touch,goal,point,hurt,heal,meteors,spawn){
${code}
}`
}

type Edit={id:number,x?:number,y?:number,vx?:number,vy?:number,remove?:boolean}
type Birth={kind:'star'|'rock',x:number,y:number,vx:number,vy:number}
type Mark={shape:string,x:number,y:number,r:number,color:string,angle:number}
export type Frame={
  births?:Birth[],
  art:Mark[], edits:Edit[],task?:{text:string,target:number},points:number,life:number
}

function limit(n:number,min:number,max:number){
  if(!Number.isFinite(n))throw Error('Invalid number in the game script.')
  return Math.min(max,Math.max(min,n))
}

// Validate independently of the guest. Never pass guest objects into the DOM or Rapier.
export function readFrame(json:string):Frame{
  if(typeof json!=='string'||json.length>24000)throw Error('Frame too large.')
  const v=JSON.parse(json)
  if(!Array.isArray(v?.art)||v.art.length>64||!Array.isArray(v.edits)||v.edits.length>40)throw Error('Invalid game frame.')
  const art=v.art.map(({shape,color,x,y,r,angle}:Frame['art'][number])=>{
    if(typeof shape!=='string'||typeof color!=='string')throw Error('Use strings for shapes and colours.')
    return {shape:shape.slice(0,20),color:color.slice(0,24),x:limit(x,-5,15),y:limit(y,-5,15),r:limit(r,.04,2.5),angle:limit(angle,-1e5,1e5)}
  })
  const edits=v.edits.map((e:Edit)=>{
    if(!Number.isSafeInteger(e.id))throw Error('Invalid object reference.')
    const edit:Edit={id:e.id,remove:e.remove===true}
    if(e.x!==undefined)edit.x=limit(e.x,.4,9.6)
    if(e.y!==undefined)edit.y=limit(e.y,-1,11)
    if(e.vx!==undefined)edit.vx=limit(e.vx,-9,9)
    if(e.vy!==undefined)edit.vy=limit(e.vy,-9,9)
    return edit
  })
  let task
  if(v.task!==undefined){
    const {text,target}=v.task
    if(typeof text!=='string'||!text.trim()||!Number.isInteger(target)||target<1||target>999)throw Error('Use goal("task", 5) with a target from 1 to 999.')
    task={text:text.trim().slice(0,60),target}
  }
  const frame:Frame={art,edits,task,points:Math.trunc(limit(v.points,0,5)),life:Math.sign(limit(v.life,-1,1))}
  if(v.births!==undefined){
    if(!Array.isArray(v.births)||v.births.length>6)throw Error('Too many new objects.')
    frame.births=v.births.map(({kind,x,y,vx,vy}:Birth)=>{
      if(kind!=='star'&&kind!=='rock')throw Error('Spawn a star or rock.')
      return {kind,x:limit(x,.4,9.6),y:limit(y,-1,10),vx:limit(vx,-9,9),vy:limit(vy,-9,9)}
    })
  }
  return frame
}

// Use the same rehearsal in the browser worker and in the server's disposable worker.
export async function rehearse(step:(json:string)=>Frame|undefined|Promise<Frame|undefined>){
  // A new round can start before a single falling body exists.
  await step(JSON.stringify({t:0,dt:1/30,reset:true,player:{x:5,y:8.4,lives:3,score:0},stars:[],rocks:[]}))
  let changed=false
  for(let i=0;i<=60;i++){
    const input={t:i*.05,dt:.05,reset:i===0,player:{x:2+i*.1,y:8.4,lives:3,score:0},
      stars:[{x:4,y:i*.15,id:1,kind:'star',vx:0,vy:2.5}],rocks:[{x:6,y:i*.15,id:2,kind:'rock',vx:0,vy:3}]}
    const frame=await step(JSON.stringify(input))
    if(!frame)throw Error('Missing test frame.')
    if(frame.art.some(a=>a.x>=0&&a.x<=10&&a.y>=0&&a.y<=10)||frame.edits.length||frame.life||frame.points||frame.births?.length)changed=true
  }
  if(!changed)throw Error('No visible change in the first three seconds. Try a more specific idea.')
}
