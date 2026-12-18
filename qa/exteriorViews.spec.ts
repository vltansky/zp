import {test} from 'node:test'
import assert from 'node:assert/strict'
import {execFileSync} from 'node:child_process'
import {readFileSync,writeFileSync,mkdtempSync,rmSync} from 'node:fs'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
import {gunzipSync} from 'node:zlib'
import {cityPayload} from '../cityPayload.mjs'
import {World} from '../src/geography.ts'

test('A marker inside a footprint gets an exterior view without assuming its floor',()=>{
  const folder=mkdtempSync(join(tmpdir(),'zp-exterior-'))
  try{
    const payload=cityPayload()
    const w=new World(JSON.parse(gunzipSync(Buffer.from(payload,'base64')).toString()))
    const report=[[-1018.39,-1756.01],[1857.49,5571.05]].map(([x,z])=>({
      id:'mem-'+Math.round(100*x)+'-'+Math.round(100*z),x,z,walkOnly:true,insideBuilding:true
    }))
    const input=join(folder,'markers.json'),output=join(folder,'poses.json'),game=join(folder,'game.html')
    writeFileSync(input,JSON.stringify({report}))
    writeFileSync(game,'<script id="data">'+payload+'</script>')
    execFileSync(process.execPath,['qa/publicInteriors.mjs',game,input,output])
    const poses=JSON.parse(readFileSync(output,'utf8'))
    assert.equal(poses.length,report.length)
    for(const [i,marker] of report.entries()){
      const {x,z,yaw,id,pitch}=poses[i]
      assert.equal(id,marker.id)
      assert.ok(!w.wall(x,z,.55)&&!w.wet(x,z))
      assert.ok(Number.isFinite(pitch))
      const dx=marker.x-x,dz=marker.z-z
      assert.ok(Math.abs(dx*Math.sin(yaw)-dz*Math.cos(yaw)-Math.hypot(dx,dz))<.001)
    }
  }finally{
    // The scratch HTML contains an entire city payload. Release it even on assertion failure.
    rmSync(folder,{recursive:true})
  }
})
