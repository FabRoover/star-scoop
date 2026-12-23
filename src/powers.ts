import { examples } from './examples.ts'

export type Power={id:string;name:string;detail:string;code:string}

export const powers:Power[]=[
  {id:'rockets',name:'Rockets',detail:'Hunt down meteors',code:examples[0].code},
  {id:'orbit',name:'Orbit',detail:'Smash rocks with moons',code:examples[1].code},
  {id:'magnet',name:'Magnet',detail:'Pull stars to your ship',code:`
for(let i=0;i<3;i++){
  const u=(t*1.6+i/3)%1
  for(const side of [-1,1])draw('diamond',i%2?'#ff81ee':'#fff4aa',player.x+side*(.32+u),7.52-u,.13,t*3)
}
for(const star of stars){
  if(star.y<.2||star.y>8.6)continue
  const dx=player.x-star.x
  star.vx=Math.max(-4,Math.min(4,dx*4))
  if(Math.abs(dx)>.6){
    const u=(t*2.2+star.id*.3)%1
    draw('star','#ff92e7',star.x+dx*u,star.y,.14,t*5)
  }
}`},
  {id:'shield',name:'Shield',detail:'Block incoming hits',code:`
draw('ring','#42ffe1',player.x,8.32,1.09+Math.sin(t*5)*.05)
for(let i=0;i<6;i++){
  const a=t*2+i*Math.PI/3
  draw('hexagon','#aaffff',player.x+Math.cos(a)*1.05,8.32+Math.sin(a)*1.05,.105,a)
}
for(const rock of rocks)if(touch(rock.x,rock.y,1.05))rock.remove=true`},
  {id:'pulse',name:'Pulse',detail:'Blast a path ahead',code:`
const u=(t%1.4)/1.4
if(s.u===undefined||s.u>u)s.px=player.x
s.u=u
const y=7.28-8*u,r=.62+1.72*u
draw('ring','#ff61be',s.px,y,r)
for(let i=0;i<10;i++){
  const a=t*3+i*Math.PI/5
  draw('bolt',i%2?'#ffe8fd':'#df68ff',s.px+r*Math.cos(a),y+r*Math.sin(a),.17,a)
}
for(const rock of rocks)if(Math.hypot(rock.x-s.px,rock.y-y)<r+.46)rock.remove=true`},
  {id:'freeze',name:'Frost',detail:'Slow falling meteors',code:`
for(let i=0;i<9;i++){
  draw('star','#96ebff',.6+i*1.1,(i*1.7+t*1.4)%9,.12,t*.9)
}
for(const rock of rocks){
  rock.vy=Math.min(1.35,rock.vy)
  draw('ring','#60dbff',rock.x,rock.y,.47)
  draw('diamond','#edffff',rock.x+.32,rock.y-.32,.145,t)
}`},
]

// Independent scopes let two effects share one worker, one snapshot and one draw budget.
export function combine(pair:Power[]){
  return pair.map(p=>'{\n'+p.code+'\n}').join('\n')
}
