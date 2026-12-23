import{W as h,w as d,L as p}from"./wllama-DaLODyXu.js";const y="https://huggingface.co/Qwen/Qwen2.5-Coder-1.5B-Instruct-GGUF/resolve/f86cb2c1fa58255f8052cc32aeede1b7482d4361/qwen2.5-coder-1.5b-instruct-q4_0.gguf",m=`You are a JavaScript expert. Implement the user request as a short JS snippet. It runs each frame inside an existing function. All variables and drawing functions below ALREADY EXIST. Never define a function, import, use canvas, timers or console. No explanations or TODOs.
x range 0..10 left to right, y range 0..10 top to bottom. Falling means y+=3*dt. Player moves horizontally at y=8.4. Chase with x+=(player.x-x)*dt. Draw requested objects visibly every frame.
Variables: player.x, player.y, player.score, player.lives; t time seconds; dt delta seconds; s is persistent memory initially empty; stars and rocks are arrays of editable {x,y,vx,vy,remove}. Remove one with item.remove=true.
API: draw(shape,color,x,y,radius,angle=0) draws a colored shape. Shapes: ring circle heart hexagon triangle diamond star square eye bolt moon wing spike. Combine shapes for creatures.
touch(x,y,radius) checks contact with player. hurt() or heal() changes lives. goal("task",target) sets custom objective. point() scores one. spawn("star" or "rock",x,y,vx,vy) creates a falling object. Use Math functions. All custom arrays must be initialized in s. Use the existing API exactly. Write less than 25 lines. Code only.`,f=[["A swinging pink heart that heals me",`const x=5+4*Math.sin(t);
const y=7.9;
if(t>(s.next||0)){
  draw("heart","pink",x,y,0.5);
  if(touch(x,y,0.5)){ heal(); s.next=t+3; }
}`],["A white square at the center attracts nearby rocks",`draw("square","white",5,5,0.7,t);
for(const rock of rocks){
  const dx=5-rock.x, dy=5-rock.y;
  const d=Math.hypot(dx,dy)+0.01;
  if(d<3){ rock.vx+=dx/d*15*dt; rock.vy+=dy/d*15*dt; }
}`],["Two orbiting shields around my ship destroy nearby stars",`const n=2;
for(let i=0;i<n;i++){
  const a=t*3+i*2*Math.PI/n;
  const x=player.x+1.3*Math.cos(a), y=player.y+1.3*Math.sin(a);
  draw("ring","blue",x,y,.35);
  for(const o of stars)if(Math.hypot(o.x-x,o.y-y)<.7)o.remove=true;
}`],["A green monster boss that moves left and right and fires spike bullets",`const x=5+3*Math.cos(t*2);
draw("hexagon","lime",x,2,0.9);
draw("eye","blue",x,2,0.4);
if(!s.spikes) s.spikes=[];
if(t>=(s.next||0)){s.spikes.push({x,y:2.7});s.next=t+1;}
for(const p of s.spikes){
  p.y+=3*dt;
  draw("spike","red",p.x,p.y,0.3,Math.PI);
  if(touch(p.x,p.y,0.3)){hurt();p.y=11;}
}
s.spikes=s.spikes.filter(p=>p.y<10);`],["Every three seconds launch a rock from the left",`if(t>=(s.next||0)){
  spawn("rock",0.5,3,4,0);
  s.next=t+3;
}`],["Change the horizontal velocity of all falling rocks",`for(const r of rocks){
  r.vx=Math.sin(t+r.y)*2;
}`],["Catch 4 falling gold stars to win",`goal("Collect gold stars",4);
if(!s.item || s.item.y>10) s.item={x:1+Math.random()*8,y:1};
s.item.y+=3*dt;
draw("star","gold",s.item.x,s.item.y,0.5,t);
if(touch(s.item.x,s.item.y,0.5)){point();s.item.y=11;}`]];function x(n){const a=e=>e.toLowerCase().match(/[a-z]{3,}/g)?.map(t=>t.slice(0,4))??[],i=new Set(a(n)),r=new Set(["star","rock","fall","ship","arou","the","and","that","with","from","all"]),o=e=>a(e).filter(t=>i.has(t)).reduce((t,l)=>t+(r.has(l)?.15:1),0),s=f.slice().sort(([e],[t])=>o(t)-o(e)).slice(0,3).reverse();return`<|im_start|>system
`+m+`<|im_end|>
`+s.map(([e,t])=>`<|im_start|>user
`+e+`<|im_end|>
<|im_start|>assistant
`+t+`<|im_end|>
`).join("")}async function u(n,a,i=!0){const r=new h({default:new URL(d,location.href).href},{suppressNativeLog:!0,allowOffline:!0});let o=!1;try{await r.loadModelFromUrl(y,{n_ctx:2048,n_threads:1,n_gpu_layers:i?99:0,n_batch:256,n_ubatch:128,n_parallel:1,log_level:p.ERROR,signal:a,progressCallback:({loaded:s,total:e})=>{o=e>0&&s===e,n(Math.round(100*s/e))}})}catch(s){if(await r.exit(),i&&o&&!a.aborted)return u(n,a,!1);throw s}return{close:()=>r.exit(),async write(s,e,t=!1){const c=(await r.createCompletion({prompt:x(s)+`<|im_start|>user
`+s.replaceAll("<|","")+(t?`
Simplify. Use only the provided API. Draw every frame.`:"")+`<|im_end|>
<|im_start|>assistant
`,max_tokens:500,temperature:t?.46:.17,top_p:.92,stop:["<|im_end|>"],abortSignal:e})).choices[0].text;return(c.match(/```(?:js|javascript)?\s*([\s\S]*?)```/i)?.[1]??c).trim()}}}export{u as loadCoder};
