import assert from 'node:assert/strict'
import { chromium } from 'playwright'
import { mkdir } from 'node:fs/promises'

const url = process.env.GAME_URL || 'http://127.0.0.1:5173/'
const browser = await chromium.launch({channel:process.env.CHANNEL||'chrome'})
const out='output/playwright'
await mkdir(out,{recursive:true})
const script='draw("diamond","violet",5,4,.4,t)'
const requests=[],errors=[]
async function open(phone=false){
  const page=await browser.newPage({
    viewport:phone?{width:390,height:844}:{width:1280,height:800},
    hasTouch:phone,isMobile:phone,
  })
  page.on('pageerror',e=>errors.push(e.message))
  page.on('request',r=>{if(/\.gguf|wllama|huggingface|api\.openai/i.test(r.url()))errors.push(r.url())})
  // Fixtures exercise the real browser worker. No billable requests, even on the published site.
  await page.route('**/api/astra',async route=>{
    const req=route.request()
    const send=(json,status=200)=>route.fulfill({json,status,headers:{'Access-Control-Allow-Origin':'*'}})
    if(req.method()==='GET')return send({enabled:true})
    const prompt=req.postData()
    requests.push(prompt)
    if(prompt==='broken')return send({code:'while(true){}',effort:'medium'})
    if(prompt==='spent')return send({error:'budget'},429)
    if(prompt==='reject')return send({error:'validation'},422)
    if(prompt==='offline')return send({error:'offline'},503)
    if(prompt==='violet crystal'||prompt==='slow')await new Promise(resolve=>setTimeout(resolve,1300))
    return send({code:script,effort:'medium'})
  })
  await page.goto(url)
  await page.waitForSelector('#go:enabled')
  return page
}
async function send(p,idea){
  await p.fill('#idea',idea)
  await p.press('#idea','Enter')
}
async function drawn(p,shape){
  await p.waitForFunction(s=>JSON.parse(document.querySelector('#field').dataset.art||'[]').some(a=>a.shape===s),shape)
}
async function status(p,text){
  await p.waitForFunction(s=>document.querySelector('#ruleList').innerText.includes(s),text)
}
try{
  const p=await open()
  await p.screenshot({path:out+'/deck.png'})
  await send(p,'violet crystal')
  await p.waitForSelector('#building')
  await p.click('#fly')
  await p.waitForFunction(()=>parseFloat(document.querySelector('#clock').innerText)>.1)
  await drawn(p,'diamond')
  await status(p,'violet crystal')
  await p.press('body','r')
  await p.waitForSelector('#radio #idea:focus')
  const time=await p.innerText('#clock')
  await p.keyboard.type('p and r must be ordinary letters',{delay:6})
  assert.equal(await p.innerText('#clock'),time)
  assert.equal(await p.inputValue('#idea'),'p and r must be ordinary letters')
  await send(p,'reject')
  await status(p,'two attempts')
  await drawn(p,'diamond')
  await send(p,'broken')
  await status(p,'Flight check failed')
  await drawn(p,'diamond')
  await send(p,'spent')
  await status(p,'Daily limit')
  await send(p,'offline')
  await status(p,'offline')
  await p.click('#undo')
  await status(p,'violet crystal')
  await p.click('#undo')
  await p.waitForSelector('#transmission',{state:'hidden'})
  await p.waitForFunction(()=>!document.querySelector('#field').dataset.art)
  await p.click('#idea')
  await p.getByRole('button',{name:'Rockets',exact:true}).click()
  await status(p,'Rockets')
  await p.waitForFunction(()=>document.querySelector('#field').dataset.art)
  await p.screenshot({path:out+'/rockets-flight.png'})
  await p.click('#hold')
  await p.click('#sourceView summary')
  assert.ok((await p.inputValue('#mechanic')).includes('draw'))
  await p.fill('#mechanic','while(true){}')
  await p.click('#runMechanic')
  await p.waitForFunction(()=>document.querySelector('#codeStatus').innerText.length>0 && !document.querySelector('#codeStatus').innerText.includes('Checking'))
  await p.fill('#mechanic','goal("Pilot test",1);draw("heart","pink",5,4,.5); if(t>0.45)point()')
  await p.click('#runMechanic')
  await p.waitForSelector('body[data-state=over]')
  assert.equal(await p.innerText('#heading').then(t=>t.toLowerCase()),'mission complete!')
  assert.equal(await p.isVisible('#share'),false)
  await p.click('#again')
  await drawn(p,'heart')
  await send(p,'slow')
  await p.click('#fly')
  await p.waitForSelector('body[data-state=over]')
  await p.waitForFunction(()=>document.getElementById('nextFlight').innerText.includes('slow'))
  await p.click('#again')
  await drawn(p,'diamond')
  assert.deepEqual(requests,['violet crystal','reject','broken','spent','offline','slow'])
  await p.close()
  console.log('Passed custom launch, fly while writing, typing pause, error recovery, undo, manual sandbox, delayed rewrite and replay')
  const mobile=await open(true)
  await mobile.tap('#quick button:last-child')
  await mobile.tap('#go')
  await status(mobile,'Line up')
  await drawn(mobile,'eye')
  await mobile.screenshot({path:out+'/boss-phone.png'})
  await mobile.tap('#idea')
  await mobile.tap('#quick button:nth-of-type(2)')
  await status(mobile,'Orbit')
  await drawn(mobile,'moon')
  await mobile.tap('#undo')
  await mobile.waitForSelector('#transmission',{state:'hidden'})
  await mobile.tap('#idea')
  await mobile.fill('#idea','new crystal')
  await mobile.tap('#send')
  await drawn(mobile,'diamond')
  assert.equal(requests.length,7)
  assert.deepEqual(errors,[])
  console.log('Passed phone touch launch, instant switches, clearing a mission and a custom rule. No model downloads.')
}finally{await browser.close()}
