import {finishSweep} from './walkGaps.ts'
import {execFileSync} from 'node:child_process'
import {mkdirSync,readFileSync,writeFileSync} from 'node:fs'
import {join} from 'node:path'
import assert from 'node:assert/strict'

const [file,queue,out,previous,changes]=process.argv.slice(2)
assert.ok(out,'Pass a standalone build, queue.json and a fresh output directory, optionally a previous validated sweep')
assert.ok(!changes||previous,'Pass the last validated round before the changes file')
mkdirSync(out)
const run=(script,...args)=>execFileSync(process.execPath,['qa/'+script+'.mjs',...args],{stdio:'inherit'})
const read=(dir,name)=>JSON.parse(readFileSync(join(dir,name+'.json')))
let last=previous
const lines=[]
for(let n=1;;n++){
  const name='round-'+n,dir=join(out,name)
  mkdirSync(dir)
  // Reapplying changes to newly checked frames would repeat this loop forever.
  run('publicGaps',file,queue,dir,...(last?[last]:[]),...(n===1&&changes?[changes]:[]))
  const poses=read(dir,'gapViews')
  if(!poses.length){
    const {visited,report}=finishSweep(name,read(dir,'history'),lines)
    writeFileSync(join(dir,'visited.json'),JSON.stringify(visited))
    writeFileSync(join(out,'report.md'),report)
    console.log('Survey complete',visited.length)
    break
  }
  // Keep one browser at a time. Multiple SwiftShader sessions compete
  // for the same CPU and can starve another camera before it settles.
  run('layers',join(dir,'gaps'),file,join(dir,'gapViews.json'))
  run('gapReview',dir)
  const visited=read(dir,'visited')
  assert.equal(visited.length,read(dir,'history').length+poses.length)
  lines.push('- [Круг '+n+']('+name+'/gaps.md) · Снимков — '+poses.length)
  writeFileSync(join(out,'report.md'),['# Осмотр дорожек','',...lines,''].join('\n'))
  last=dir
}
