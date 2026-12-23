import assert from 'node:assert/strict'
import { chromium } from 'playwright'
import { mkdir } from 'node:fs/promises'

const base=process.env.GAME_URL||'http://127.0.0.1:5173/'
const out='output/playwright'
await mkdir(out,{recursive:true})
const browser=await chromium.launch({channel:process.env.CHANNEL||'chrome'})
try {
  for(const [query,w,h,expected] of [['',1440,900,'auto'],['?gpu=gl',854,393,'webgl'],['?gpu=off',360,720,'canvas']]){
    const page=await browser.newPage({viewport:{width:w,height:h}, serviceWorkers:'block'})
    const errors=[]
    await page.route('**/*',route=>{
      const req=route.request()
      if(['GET','HEAD','OPTIONS'].includes(req.method()))return route.continue()
      errors.push('Blocked unexpected '+req.method()+' to '+new URL(req.url()).pathname)
      return route.abort()
    })
    page.on('pageerror',e=>errors.push(e.message))
    page.on('response',r=>{if(r.status()>=400)errors.push(r.url()+' '+r.status())})
    await page.goto(base+query)
    await page.locator('#go:enabled').waitFor({timeout:60000})
    const renderer=await page.getAttribute('body','data-renderer')
    if(expected!=='auto')assert.equal(renderer,expected)
    console.log(w,h,'renderer:',renderer)
    await page.waitForTimeout(350)
    await page.screenshot({path:out+'/'+expected+'-menu.png'})
    await page.click('#go')
    await page.locator('body[data-state=playing]').waitFor()
    await page.locator('#clock').filter({hasText:/^1\.0×$/}).waitFor({timeout:5000})
    assert.ok(await page.locator('#target').isHidden())
    await page.keyboard.down('ArrowRight')
    await page.waitForTimeout(650)
    await page.keyboard.up('ArrowRight')
    await page.waitForTimeout(2100)
    assert.equal(await page.innerText('#count'),'0','ArrowRight must move off the first star')
    await page.screenshot({path:out+'/'+expected+'-playing.png'})
    if(renderer==='canvas'){
      const ship=await page.locator('img[src$="ship.webp"]').boundingBox()
      assert.ok(ship&&ship.x>0&&ship.x+ship.width<=w,'Keep the ship on screen at full right')
    }
    await page.keyboard.press('Escape')
    await page.locator('body[data-state=paused]').waitFor()
    await page.click('#home')
    await page.locator('body[data-state=menu]').waitFor()
    await page.click('#go')
    await page.waitForFunction(()=>Number(document.querySelector('#count').textContent)>=1)
    assert.equal(await page.innerText('#count'),'1')
    assert.equal(await page.locator('#lives .empty').count(),0)
    assert.deepEqual(errors,[])
    await page.close()
    console.log('Passed keyboard movement, pause, restart and first pickup')
  }
} finally { await browser.close() }
