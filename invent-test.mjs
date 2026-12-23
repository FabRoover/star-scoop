import assert from 'node:assert/strict'
import { chromium } from 'playwright'
import { mkdir } from 'node:fs/promises'

const url=process.env.GAME_URL||'http://127.0.0.1:5173/'
const browser=await chromium.launch({channel:process.env.CHANNEL||'chrome'})
const p=await browser.newPage({viewport:{width:1280,height:800}})
const errors=[]
let gets=0
p.on('pageerror',e=>errors.push(e.message))
p.on('request',q=>{if(q.method()==='GET'&&/qwen.*gguf/i.test(q.url()))gets++})
const read=()=>p.evaluate(()=>({
  art:JSON.parse(document.querySelector('#field').dataset.art||'[]'),
  goal:document.querySelector('#ruleList').innerText,
  time:parseFloat(document.querySelector('#clock').textContent),
  status:document.querySelector('#nextRule').innerText,
  mode:document.body.dataset.state,
  target:document.querySelector('#target').textContent,
  score:+document.querySelector('#count').textContent
}))

async function invent(text,background=false){
  await p.fill('#idea',text)
  const before=await read()
  await p.click('#apply')
  if(background){
    await p.click('#fly')
    await p.locator('body[data-state=playing]').waitFor()
    await p.waitForFunction(()=>document.querySelector('#nextRule').textContent==='Live'||
      document.querySelector('#mood').textContent==='Invent failed',null,{timeout:90000})
  }else{
    await p.waitForFunction(()=>!document.querySelector('#lab').open||!document.querySelector('#apply').disabled,null,{timeout:240000})
    assert.equal(await p.isVisible('#lab'),false,await p.innerText('#labStatus'))
  }
  await p.waitForTimeout(600)
  const after=await read()
  const source=await p.inputValue('#mechanic')
  console.log(text,after.goal,'at',after.time,'seconds',after.art.map(a=>a.shape),source.slice(0,600))
  assert.match(after.status,/live/i)
  if(background)assert.ok(after.time>before.time+.6)
  return {source,after}
}

try{
  await mkdir('output/playwright',{recursive:true})
  await p.goto(url)
  await p.click('#remix')
  await p.click('#create')
  await p.waitForSelector('#idea')
  assert.equal(gets,0)
  const mission=await invent('Catch 3 falling cyan diamonds to win.')
  assert.ok(gets>0)
  assert.match(mission.source,/goal\(/)
  assert.match(mission.after.target,/3$/)
  await p.screenshot({path:'output/playwright/mission.png'})
  // Fly towards the new collectible using only normal player input.
  await p.mouse.move(640,672)
  await p.mouse.down()
  const deadline=Date.now()+12000
  while(Date.now()<deadline){
    const {art,score,mode}=await read()
    if(mode!=='playing'||score)break
    const nearest=art.sort((a,b)=>b.y-a.y)[0]
    if(nearest)await p.mouse.move(nearest.x,672)
    await p.waitForTimeout(40)
  }
  await p.mouse.up()
  assert.ok((await read()).score>0,'Generated objective must award points on contact')
  await p.click('#tune')
  const boss=await invent('A purple boss with a cyan eye moves left and right and fires red spikes at my ship.',true)
  assert.notEqual(boss.source,mission.source)
  assert.match(boss.after.target,/30$/,'Mid-flight objective replacement must update the scoreboard')
  assert.ok(boss.after.art.length>=2)
  await p.screenshot({path:'output/playwright/boss.png'})
  await p.click('#tune')
  const gravity=await invent('A giant orange ring at the center attracts falling stars.')
  assert.match(gravity.source,/star/i)
  assert.ok(gravity.after.art.length>0)
  await p.click('#tune')
  await p.click('#undo')
  await p.waitForFunction(()=>!document.querySelector('#field').dataset.art)
  assert.match((await read()).target,/30$/)
  assert.deepEqual(errors,[])
  console.log('Local generation, contact scoring, mid-flight rewrite, procedural drawing and undo passed.')
}finally{await browser.close()}
