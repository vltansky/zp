import {test} from 'node:test'
import assert from 'node:assert/strict'
import {spawnSync} from 'node:child_process'
import {copyFileSync,mkdirSync,mkdtempSync,rmSync,writeFileSync} from 'node:fs'
import {tmpdir} from 'node:os'
import {join} from 'node:path'

test('Retina reports stay in the worktree unless --out selects another directory',t=>{
  const cwd=mkdtempSync(join(tmpdir(),'zp-retina-'))
  t.after(()=>rmSync(cwd,{recursive:true,force:true}))
  mkdirSync(join(cwd,'qa'))
  mkdirSync(join(cwd,'dist'))
  copyFileSync('qa/perf.mjs',join(cwd,'qa/perf.mjs'))
  writeFileSync(join(cwd,'dist/Zaporizhzhia.html'),'fixture')
  // Stop at launch. Directory preparation must work without Chrome or write access outside this tree.
  writeFileSync(join(cwd,'qa/harness.mjs'),`
    import {statSync} from 'node:fs'
    export const settle=null,loadGame=null,rendererInfo=null
    export function launch(){process.exit(statSync(process.env.EXPECTED).isDirectory()?0:1)}
  `)
  for(const [dir,...args] of [['dist/qa/perf'],['elsewhere','--out','elsewhere']]){
    const result=spawnSync(process.execPath,['--permission','--allow-fs-read=*','--allow-fs-write=.','qa/perf.mjs','local','--retina',...args],
      {cwd,env:{...process.env,EXPECTED:dir},encoding:'utf8'})
    assert.equal(result.status,0,result.stderr)
  }
})
