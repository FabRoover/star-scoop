import type Phaser from 'phaser'
import type { Mark } from './physics'

// Normalize named CSS colors and both hex forms without inserting any DOM content.
const swatch=document.createElement('canvas').getContext('2d')!
function ink(value:string){
  swatch.fillStyle='#5deaff'
  if(/^(?:[a-z]{1,24}|#[a-f0-9]{3}(?:[a-f0-9]{3})?)$/i.test(value))swatch.fillStyle=value
  return swatch.fillStyle.startsWith('#')?parseInt(swatch.fillStyle.slice(1),16):0x5deaff
}

// Flat x,y outlines in a 100-unit radius. The origin is also the pivot.
const outlines=new Map<string,number[]>([
  ['square',[-78,-78,78,-78,78,78,-78,78]],
  ['triangle',[0,-96,87,64,-87,64]],
  ['diamond',[0,-96,73,0,0,96,-73,0]],
  ['star',[0,-97,26,-34,94,-30,42,13,57,79,0,43,-57,79,-42,13,-94,-30,-26,-34]],
  ['hexagon',[-47,-81,47,-81,94,0,47,81,-47,81,-94,0]],
  ['bolt',[-12,-95,59,-95,15,-20,68,-20,-45,98,-17,20,-67,20]],
  ['wing',[-85,64,-70,-4,-42,-32,84,-76,63,-32,24,-13,67,-18,43,15,1,30,38,30,6,57,-46,68]],
  ['spike',[0,-99,43,87,0,65,-43,87]],
])

export function paint(g:Phaser.GameObjects.Graphics,{shape,x,y,r,color,angle}:Mark){
  const c=ink(color),p=Math.PI,scale=r/100
  shape=shape.toLowerCase()
  const points=outlines.get(shape)
  g.save().translateCanvas(x,y).rotateCanvas(angle).scaleCanvas(scale,scale).lineJoin('round')
  g.beginPath()
  if(points){
    g.moveTo(points[0],points[1])
    for(let i=2;i<points.length;i+=2)g.lineTo(points[i],points[i+1])
  }else if(shape==='heart'){
    g.moveTo(0,93).arc(-43,-31,50,3*p/4,11*p/6).arc(43,-31,50,7*p/6,9*p/4)
  }else if(shape==='moon'){
    g.arc(0,0,94,p/3,5*p/3).arc(94,0,94,4*p/3,2*p/3,true)
  }else if(shape==='eye'){
    g.arc(0,56,112,7*p/6,11*p/6).arc(0,-56,112,p/6,5*p/6)
  }else g.arc(0,0,shape==='ring'?77:90,0,2*p)
  g.closePath()

  // A translucent halo, dark keyline and thin white rim keep overlapping pieces legible.
  const ring=shape==='ring',band=ring?29:0,rim=Math.max(7,Math.min(16,170/r))
  g.lineStyle(band+40,c,.19).strokePath()
  g.lineStyle(band+rim+11,0x211345,.96).strokePath()
  g.lineStyle(band+rim,0xffffff,.86).strokePath()
  if(ring){
    g.lineStyle(band,c).strokePath()
    g.lineStyle(6,0xffffff,.85).beginPath().arc(0,0,83,3.62,4.48).strokePath()
  }else if(shape==='eye'){
    g.fillStyle(0xfffcff).fillPath()
    g.fillStyle(c).fillCircle(0,0,48)
    g.fillStyle(0x180c37).fillCircle(0,0,28)
    g.fillStyle(0xffffff).fillCircle(-13,-15,12)
  }else{
    g.fillStyle(c).fillPath()
    if(!points && shape!=='heart' && shape!=='moon'){
      g.lineStyle(15,0x24104a,.26).beginPath().arc(0,0,80,.1,1.92).strokePath()
      g.fillStyle(0xffffff,.82).fillCircle(-35,-41,16).fillCircle(-10,-52,6)
    }else{
      const left=shape==='moon'?-55:shape==='spike'||shape==='bolt'?0:-19
      g.fillStyle(0xffffff,.8).fillCircle(left,-18,9)
    }
  }
  g.restore()
}
