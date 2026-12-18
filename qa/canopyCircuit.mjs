import assert from 'node:assert/strict'
import {execFileSync} from 'node:child_process'
import {mkdirSync,readFileSync,writeFileSync} from 'node:fs'
import {join} from 'node:path'
import {circuitStops} from './walkGaps.ts'

const [game,sections,evidence,out,previous]=process.argv.slice(2)
assert.ok(out,'Pass a build, gapCandidates.json, canopyQueue JSON, new directory and optional previous directory')
const read=file=>JSON.parse(readFileSync(file,'utf8'))
const rows=read(sections)
const history=previous?read(join(previous,'visited.json')):[]
const batch=circuitStops(rows,read(evidence),history,8)
const views=[],lines=['# Дорожки с пропусками крон','',
  'В радиусе 32 м сравниваются стволы в игре и высокие точки съёмки. Одна крона может давать несколько точек. Название указывает на ближайший ориентир.','']
for(const {index,rendered,unmatched} of batch){
  const {road,name,pose,reverse,middle:[x,z]}=rows[index]
  const url='https://www.google.com/maps/@'+(47.85-z/111180).toFixed(7)+','+(35.11+x/74800).toFixed(7)+',135m/data=!3m1!1e3'
  lines.push('## '+name+' · '+road,'','[Вид сверху]('+url+') · Стволов в игре — '+rendered+' · Точек без близкого ствола — '+unmatched,'')
  for(const v of [pose,reverse].filter(Boolean)){
    views.push(v)
    lines.push('!['+(v===pose?'Вперёд':'Обратно')+'](frames/'+v.id+'.png)','')
  }
}
mkdirSync(out)
const poses=join(out,'poses.json'),frames=join(out,'frames')
writeFileSync(poses,JSON.stringify(views))
if(views.length){
  execFileSync(process.execPath,['qa/layers.mjs',frames,game,poses],{stdio:'inherit'})
  const {report,errors}=read(join(frames,'results.json'))
  assert.deepEqual(errors,[])
  assert.deepEqual(report.map(v=>v.id),views.map(v=>v.id))
}else lines.push('Нет новых участков с расхождениями.')
// Failed renders must remain eligible for another visit. The history
// records camera checks only, never verification against a photograph.
writeFileSync(join(out,'report.md'),lines.join('\n')+'\n')
writeFileSync(join(out,'visited.json'),JSON.stringify([...history,...batch.map(s=>s.signature)]))
console.log(batch.length,'sections',views.length,'frames')
