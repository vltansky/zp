import {execFileSync} from 'node:child_process'
import {mkdirSync,readFileSync,writeFileSync} from 'node:fs'
import {join} from 'node:path'
import assert from 'node:assert/strict'

const [file,queue,out,previous]=process.argv.slice(2)
assert.ok(out,'Pass a standalone build, queue.json and a fresh output directory, optionally a previous validated sweep')
mkdirSync(out)
const run=(script,...args)=>execFileSync(process.execPath,['qa/'+script+'.mjs',...args],{stdio:'inherit'})
const read=(dir,name)=>JSON.parse(readFileSync(join(dir,name+'.json')))
let last=previous
const lines=['# Осмотр дорожек','']
for(let n=1;;n++){
  const name='round-'+n,dir=join(out,name)
  mkdirSync(dir)
  run('publicGaps',file,queue,dir,...(last?[last]:[]))
  const poses=read(dir,'gapViews')
  if(!poses.length)break
  // Keep one browser at a time. Multiple SwiftShader sessions compete
  // for the same CPU and can starve another camera before it settles.
  run('layers',join(dir,'gaps'),file,join(dir,'gapViews.json'))
  run('gapReview',dir)
  const visited=read(dir,'visited')
  assert.equal(visited.length,read(dir,'history').length+poses.length)
  lines.push('- [Круг '+n+']('+name+'/gaps.md) · Снимков — '+poses.length)
  writeFileSync(join(out,'report.md'),lines.join('\n')+'\n')
  last=dir
}
if(!last)writeFileSync(join(out,'report.md'),lines.join('\n')+'Подходящих участков нет.\n')
console.log('Survey complete',last?read(last,'visited').length:0)
