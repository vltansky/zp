import {execFileSync} from 'node:child_process'
import {mkdirSync,readFileSync,writeFileSync} from 'node:fs'
import {join} from 'node:path'
import assert from 'node:assert/strict'
import {bareWalks,nextGaps,surveyHistory} from './walkGaps.ts'

const [game,sections,render,out,previous]=process.argv.slice(2)
assert.ok(out,'Pass game, gapCandidates.json, canopyAudit JSON, fresh output directory and optional previous directory')
const read=file=>JSON.parse(readFileSync(file,'utf8'))
const audit=read(render)
assert.equal(audit.lost,false)
const rows=bareWalks(read(sections),audit)
let history=previous?read(join(previous,'visited.json')):[]
// Reopen changed sections just once per build. Subsequent batches share
// a single survey, so applying the same changes would repeat indefinitely.
if(previous&&audit.added)history=surveyHistory(rows,history,audit)
const run=(name,...args)=>execFileSync(process.execPath,['qa/'+name+'.mjs',...args],{stdio:'inherit'})
mkdirSync(out)
const report=['# Дорожки без деревьев рядом','',
  'В радиусе 19 м от середины нет стволов в проверенной сцене. Площадки у входов исключены. Отобрано участков — '+rows.length+'.','']
for(let n=1;;n++){
  const selected=nextGaps(rows,history)
  console.log(rows.length,'candidates',selected.length,'views')
  if(!selected.length){
    if(n===1)report.push('Новых ракурсов нет.')
    writeFileSync(join(out,'visited.json'),JSON.stringify(history))
    writeFileSync(join(out,'report.md'),report.join('\n')+'\n')
    break
  }
  const dir=join(out,'round-'+n)
  mkdirSync(dir)
  const save=(name,data)=>writeFileSync(join(dir,name+'.json'),JSON.stringify(data,null,2))
  save('gapCandidates',rows)
  save('gapViews',selected.map(s=>s.pose))
  save('history',history)
  run('layers',join(dir,'gaps'),game,join(dir,'gapViews.json'))
  run('gapReview',dir)
  // Only a validated camera report can advance the next batch.
  const visited=read(join(dir,'visited.json'))
  assert.equal(visited.length,history.length+selected.length)
  history=visited
  report.push('- [Круг '+n+'](round-'+n+'/gaps.md) · Снимков — '+selected.length)
  writeFileSync(join(out,'report.md'),report.join('\n')+'\n')
}
