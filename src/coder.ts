import { LogLevel, Wllama } from '@wllama/wllama'
import wasm from '@wllama/wllama/esm/wasm/wllama.wasm?url'

const MODEL='https://huggingface.co/Qwen/Qwen2.5-Coder-1.5B-Instruct-GGUF/resolve/f86cb2c1fa58255f8052cc32aeede1b7482d4361/qwen2.5-coder-1.5b-instruct-q4_0.gguf'

const system=`You are a JavaScript expert. Implement the user request as a short JS snippet. It runs each frame inside an existing function. All variables and drawing functions below ALREADY EXIST. Never define a function, import, use canvas, timers or console. No explanations or TODOs.
x range 0..10 left to right, y range 0..10 top to bottom. Falling means y+=3*dt. Player moves horizontally at y=8.4. Chase with x+=(player.x-x)*dt. Draw requested objects visibly every frame.
Variables: player.x, player.y, player.score, player.lives; t time seconds; dt delta seconds; s is persistent memory initially empty; stars and rocks are arrays of editable {x,y,vx,vy,remove}. Remove one with item.remove=true.
API: draw(shape,color,x,y,radius,angle=0) draws a colored shape. Shapes: ring circle heart hexagon triangle diamond star square eye bolt moon wing spike. Combine shapes for creatures.
touch(x,y,radius) checks contact with player. hurt() or heal() changes lives. goal("task",target) sets custom objective. point() scores one. spawn("star" or "rock",x,y,vx,vy) creates a falling object. Use Math functions. All custom arrays must be initialized in s. Use the existing API exactly. Write less than 25 lines. Code only.`

const examples=[
  ['A swinging pink heart that heals me',`const x=5+4*Math.sin(t);
const y=7.9;
if(t>(s.next||0)){
  draw("heart","pink",x,y,0.5);
  if(touch(x,y,0.5)){ heal(); s.next=t+3; }
}`],
  ['A white square at the center attracts nearby rocks',`draw("square","white",5,5,0.7,t);
for(const rock of rocks){
  const dx=5-rock.x, dy=5-rock.y;
  const d=Math.hypot(dx,dy)+0.01;
  if(d<3){ rock.vx+=dx/d*15*dt; rock.vy+=dy/d*15*dt; }
}`],
  ['Two orbiting shields around my ship destroy nearby stars',`const n=2;
for(let i=0;i<n;i++){
  const a=t*3+i*2*Math.PI/n;
  const x=player.x+1.3*Math.cos(a), y=player.y+1.3*Math.sin(a);
  draw("ring","blue",x,y,.35);
  for(const o of stars)if(Math.hypot(o.x-x,o.y-y)<.7)o.remove=true;
}`],
  ['A green monster boss that moves left and right and fires spike bullets',`const x=5+3*Math.cos(t*2);
draw("hexagon","lime",x,2,0.9);
draw("eye","blue",x,2,0.4);
if(!s.spikes) s.spikes=[];
if(t>=(s.next||0)){s.spikes.push({x,y:2.7});s.next=t+1;}
for(const p of s.spikes){
  p.y+=3*dt;
  draw("spike","red",p.x,p.y,0.3,Math.PI);
  if(touch(p.x,p.y,0.3)){hurt();p.y=11;}
}
s.spikes=s.spikes.filter(p=>p.y<10);`],
  ['Every three seconds launch a rock from the left',`if(t>=(s.next||0)){
  spawn("rock",0.5,3,4,0);
  s.next=t+3;
}`],
  ['Change the horizontal velocity of all falling rocks',`for(const r of rocks){
  r.vx=Math.sin(t+r.y)*2;
}`],
  ['Catch 4 falling gold stars to win',`goal("Collect gold stars",4);
if(!s.item || s.item.y>10) s.item={x:1+Math.random()*8,y:1};
s.item.y+=3*dt;
draw("star","gold",s.item.x,s.item.y,0.5,t);
if(touch(s.item.x,s.item.y,0.5)){point();s.item.y=11;}`]
]
// Select API examples for the prompt only. Only generated source enters the sandbox.
function prefix(request:string){
 const words=(s:string)=>s.toLowerCase().match(/[a-z]{3,}/g)?.map(x=>x.slice(0,4))??[]
 const input=new Set(words(request))
 const common=new Set(['star','rock','fall','ship','arou','the','and','that','with','from','all'])
 const weight=(q:string)=>words(q).filter(w=>input.has(w)).reduce((sum,w)=>sum+(common.has(w)?0.15:1),0)
 const near=examples.slice().sort(([a],[b])=>weight(b)-weight(a)).slice(0,3).reverse()
 return '<|im_start|>system\n'+system+'<|im_end|>\n'+near.map(([q,a])=>'<|im_start|>user\n'+q+'<|im_end|>\n<|im_start|>assistant\n'+a+'<|im_end|>\n').join('')
}

export async function loadCoder(progress:(pct:number)=>void,signal:AbortSignal,gpu=true){
 const m=new Wllama({default:new URL(wasm,location.href).href},{suppressNativeLog:true,allowOffline:true})
 let downloaded=false
 try{
   await m.loadModelFromUrl(MODEL,{n_ctx:2048,n_threads:1,n_gpu_layers:gpu?99:0,n_batch:256,n_ubatch:128,n_parallel:1,log_level:LogLevel.ERROR,signal,progressCallback:({loaded,total})=>{
     downloaded=total>0&&loaded===total
     progress(Math.round(100*loaded/total))
   }})
 }catch(e){
   await m.exit()
   if(gpu&&downloaded&&!signal.aborted){
     return loadCoder(progress,signal,false)
   }
   throw e
 }
 return {
   close:()=>m.exit(),
   async write(request:string,abortSignal:AbortSignal,retry=false){
     const reply=await m.createCompletion({
       prompt:prefix(request)+'<|im_start|>user\n'+request.replaceAll('<|','')+(retry?'\nSimplify. Use only the provided API. Draw every frame.':'')+'<|im_end|>\n<|im_start|>assistant\n',
       max_tokens:500,temperature:retry?0.46:0.17,top_p:.92,stop:['<|im_end|>'],abortSignal
     })
     const text=reply.choices[0].text
     return (text.match(/```(?:js|javascript)?\s*([\s\S]*?)```/i)?.[1]??text).trim()
   }
 }
}
