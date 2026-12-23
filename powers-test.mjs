import test from 'node:test'
import assert from 'node:assert/strict'
import { powers, combine } from './src/powers.ts'
import { bootstrap, snippet, readFrame, rehearse } from './src/game-api.ts'
import { startVM } from './src/invent-vm.ts'

test('all 30 ordered card pairs run in one sandbox and affect actual drops',async()=>{
  assert.equal(new Set(powers.map(p=>p.id)).size,6)
  for(const a of powers)for(const b of powers){
    if(a===b)continue
    const vm=await startVM(bootstrap,snippet(combine([a,b])))
    try{
      let changed=false,frames=0
      await rehearse(json=>{
        const frame=readFrame(vm.step(json))
        if(!frames++)assert.ok(frame.art.length>0,a.name+' + '+b.name)
        if(frame.edits.length)changed=true
        assert.ok(!frame.points&&!frame.life&&!frame.task&&!frame.births.length)
        return frame
      })
      assert.ok(changed,a.name+' + '+b.name)
    }finally{vm.close()}
  }
})
