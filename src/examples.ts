// Instant starts run through the same worker and game API as a custom idea.
export const examples = [
  {
    name: 'Rockets',
    prompt: 'Send rockets',
    code: `
s.shots ??= []
s.bursts ??= []
if (t >= (s.next ?? 0)) {
  s.shots.push({x:player.x, y:player.y-.7})
  s.next = t + .48
}
s.shots = s.shots.filter(q => {
  const target = rocks.filter(r => !r.remove && r.y < q.y)
    .sort((a,b) => Math.abs(a.x-q.x)-Math.abs(b.x-q.x))[0]
  const dx = target ? Math.max(-4, Math.min(4, (target.x-q.x)*5))*dt : 0
  const dy = -8*dt
  // Sweep the whole path so a rock cannot slip through on a slow frame.
  const hit = rocks.find(r => {
    if (r.remove) return false
    const x = q.x-r.x, y = q.y-r.y+r.vy*dt, h = dy-r.vy*dt
    const u = Math.max(0,Math.min(1,-(x*dx+y*h)/(dx*dx+h*h || 1)))
    return Math.hypot(x+u*dx,y+u*h) < .5
  })
  if (hit) {
    hit.remove = true
    s.bursts.push({x:hit.x, y:hit.y, at:t})
    return false
  }
  q.x += dx
  q.y += dy
  if (q.y < -.6) return false
  const {x,y} = q, a = Math.atan2(dx,-dy)
  const tail = d => [x-Math.sin(a)*d, y+Math.cos(a)*d]
  draw("diamond","#ff8540",...tail(.64),.13+.04*Math.sin(t*38),a)
  draw("spike","#ffdd41",...tail(.31),.34,Math.PI+a)
  draw("triangle","#ff3362",...tail(.08),.32,a)
  draw("spike","#fff8f2",x,y,.43,a)
  draw("circle","#20e2ff",x,y,.105)
  return true
})
s.bursts = s.bursts.filter(b => {
  const u = (t-b.at)/.34
  if (u >= 1) return false
  if (u < .65) draw("ring","#ff9243",b.x,b.y,.28+u)
  for (let i=0; i<6; i++) {
    const a = i*Math.PI/3+u*.6, r = .24+u*.96
    draw("star",i%2?"#ffdd41":"#ff7840",b.x+r*Math.cos(a),b.y+r*Math.sin(a),.21-.16*u,a)
  }
  return true
})`,
  },
  {
    name: 'Orbit',
    prompt: 'Give me two moons that attract stars and smash meteors',
    code: `
const cx = Math.max(1.55, Math.min(8.45, player.x))
for (const star of stars) {
  const dx = player.x-star.x
  if (star.y > 4 && star.y < 8.6 && Math.abs(dx) < 3) {
    star.vx = Math.max(-4,Math.min(4,dx*3))
    if (Math.abs(dx) > .75) {
      const u = (t*2+star.id*.37)%1
      draw("diamond","#fcf8c2",star.x+u*dx,star.y+u*(player.y-star.y),.13,t*4)
    }
  }
}
s.flashes ??= []
for (let i=0; i<2; i++) {
  const a = t*2.8 + i*Math.PI, color = i ? "#4fffea" : "#d28cff"
  const path = b => [cx+1.32*Math.cos(b),7.21+.61*Math.sin(b)]
  for (let j=1; j<=6; j++) draw("circle",color,...path(a-j*.19),.145-j*.016)
  const [x,y] = path(a)
  draw("moon",color,x,y,.46,a)
  draw("star","#fff9a3",x+.22*Math.cos(a),y+.2*Math.sin(a),.16,-a)
  for (const rock of rocks) {
    if (!rock.remove && Math.hypot(rock.x-x,rock.y-y) < .66) {
      rock.remove = true
      s.flashes.push({x:rock.x,y:rock.y,at:t,color})
    }
  }
}
s.flashes = s.flashes.slice(-4).filter(f => {
  const u = (t-f.at)/.3
  if (u >= 1) return false
  draw("ring",f.color,f.x,f.y,.22+.65*u)
  draw("star","#ffffff",f.x,f.y,.34-.29*u,u*3)
  return true
})`,
  },
  {
    name: 'Boss',
    prompt: 'Fight a giant alien eye with automatic lasers',
    code: `
goal("Line up 6 hits on the eye",6)
for (const drop of [...stars,...rocks]) drop.remove = true
const x = 5+2.85*Math.sin(t*.85), y = 2.65+.23*Math.sin(t*2.5)
s.beams ??= []
s.spikes ??= []
s.next ??= 1.3
if (t >= (s.fire ?? 0)) {
  s.beams.push({x:player.x,y:player.y-.68})
  s.fire = t+.55
}
s.beams = s.beams.filter(b => {
  const from = b.y
  b.y -= 9*dt
  if (from >= y-.58 && b.y <= y+.58 && Math.abs(b.x-x) < .87) {
    point()
    s.hit = t
    return false
  }
  if (b.y < -.5) return false
  draw("diamond","#35ffdc",b.x,b.y+.22,.26)
  draw("spike","#c0ffff",b.x,b.y,.32)
  return true
})
if (t >= s.next) {
  s.spikes.push({x,y:y+.76,vx:Math.max(-2,Math.min(2,(player.x-x)*.7))})
  s.next = t+1.7
}
s.spikes = s.spikes.filter(b => {
  b.y += 3.55*dt
  b.x += b.vx*dt
  if (touch(b.x,b.y,.26)) { hurt(); return false }
  if (b.y > 10.5) return false
  const a = Math.PI-Math.atan2(b.vx,3.55)
  draw("circle","#ffbd2b",b.x-b.vx*.1,b.y-.36,.17)
  draw("spike","#ff2752",b.x,b.y,.45,a)
  return true
})
const age = t-(s.hit ?? -1)
for (const side of [-1,1]) {
  for (let j=1; j<=4; j++) {
    const u = t*4+j*.8
    draw("circle",j===4?"#ff65b1":"#9742e6",x+side*(.52+j*.27),y+.32*Math.sin(u),.34-j*.032)
  }
  draw("spike","#ffb627",x+side*.55,y-.51,.42,side*.46)
}
draw("hexagon",age<.17?"#ff94d6":"#903cf1",x,y,1.13,Math.sin(t*2)*.12)
draw("eye",s.next-t<.42?"#ff2244":"#07e8ff",x,y,.84)
if (s.next-t<.42) draw("ring","#ff433d",x,y+.76,.49-(s.next-t)*.83)
if (age < .32) draw("ring","#43ffed",x,y,.9+age*2.1)
for (let i=0; i<6; i++) draw("diamond",i<player.score?"#503478":"#ffcc39",x+(i-2.5)*.38,y+1.13,.16)`,
  },
]
