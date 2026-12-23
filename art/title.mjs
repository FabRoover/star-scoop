import ot from 'opentype.js'
import { readFileSync, writeFileSync } from 'node:fs'

const font=ot.parse(Uint8Array.from(readFileSync('node_modules/@fontsource/luckiest-guy/files/luckiest-guy-latin-400-normal.woff')).buffer)
let s = `<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" viewBox="0 0 600 312" stroke-linejoin="round" stroke-linecap="round">
<defs>
<linearGradient id="gold" x2="0" y2="1"><stop stop-color="#ffff9a"/><stop offset=".51" stop-color="#ffe737"/><stop offset=".52" stop-color="#ffcf28"/><stop offset="1" stop-color="#ffb119"/></linearGradient>
<linearGradient id="ice" x2="0" y2="1"><stop stop-color="white"/><stop offset=".52" stop-color="#faffff"/><stop offset=".53" stop-color="#dafaff"/><stop offset="1" stop-color="#83ddff"/></linearGradient>
<path id="spark" d="M0 -24 Q3 -4 17 0 Q3 4 0 24 Q-3 4 -17 0 Q-3 -4 0 -24"/>
</defs>`
function row(word, layout, front, lip, depth, highlight){
  let paths = ''
  for(let [i,[x,y,w,h,angle]] of layout.entries()){
    const p=font.getPath(word[i],0,0,174)
    const b=p.getBoundingBox()
    paths+=`<path transform="translate(${x} ${y}) rotate(${angle}) scale(${w/(b.x2-b.x1)} ${h/(b.y2-b.y1)}) translate(${-(b.x1+b.x2)/2} ${-(b.y1+b.y2)/2})" d="${p.toPathData({flipY:false,decimalPlaces:2})}"/>`
  }
  s+=`<defs><g id="${word}">${paths}</g></defs>`
  const layer=(y,fill,stroke,weight)=>s+=`<use xlink:href="#${word}" y="${y}" fill="${fill}" stroke="${stroke}" stroke-width="${weight}"/>`
  for(const d of [17,7,0])layer(d,'#190e4b','#190e4b',26)
  for(const d of [13,7,0])layer(d,depth,depth,13)
  layer(4,lip,lip,10)
  layer(0,highlight,highlight,8)
  layer(3,front,'none',0)
}
row('STAR',[[133,95,108,122,-12],[241,79,108,116,-4],[350,77,128,118,4],[466,91,115,124,12]],'url(#gold)','#ff9721','#cf4923','#fff4a3')
row('SCOOP',[[85,213,98,123,-9],[188,202,95,117,-5],[298,197,115,119,-1],[416,201,111,118,5],[526,212,104,121,10]],'url(#ice)','#5dd0ff','#3463c9','#fff')
s+=`<g fill="#fff"><use xlink:href="#spark" transform="translate(110 53) scale(.85)"/><use xlink:href="#spark" transform="translate(448 165) scale(.84)"/><use xlink:href="#spark" transform="translate(163 238) scale(.52)"/></g></svg>`
writeFileSync('public/title.svg',s)
