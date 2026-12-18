import assert from 'node:assert/strict'
import {existsSync,readFileSync,writeFileSync} from 'node:fs'
import {join} from 'node:path'

const dir=process.argv[2]
assert.ok(dir,'Pass a publicGaps output directory containing gaps/results.json')
const read=file=>JSON.parse(readFileSync(join(dir,file),'utf8'))
const {report,errors}=read('gaps/results.json')
assert.deepEqual(errors,[])
const poses=read('gapViews.json')
assert.deepEqual(poses,read('gaps/poses.json'))
const candidates=read('gapCandidates.json')
const visited=read('history.json')
const rows=[
  '# Дорожки для осмотра','',
  'Участков для проверки — '+candidates.length+'. Показано '+poses.length+' с разных точек маршрута. Название указывает на ближайший ориентир. Границы сквера могут проходить в стороне.','',
  'Длина оценена с шагом 4 м. В пределах 12 м от каждой пробы не найдено учтённой скамейки или фонаря. На снимке могут быть видны дорожное освещение, отдельные авторские объекты и мебель за пределами полосы.',''
]
assert.equal(report.length,poses.length)
for(const [i,pose] of poses.entries()){
  const frame=report[i]
  assert.match(pose.id,/^gap-\d+$/)
  assert.equal(frame.id,pose.id)
  assert.ok(frame.free&&!frame.lost&&Math.hypot(frame.x-pose.x,frame.z-pose.z)<.001,pose.id)
  // One OSM way can contain multiple gaps. Match the sampled start too.
  const candidate=candidates.find(c=>c.pose.id===pose.id&&c.pose.x===pose.x&&c.pose.z===pose.z)
  assert.ok(candidate,pose.id)
  visited.push(candidate.middle)
  const {road,length,name,street,entrance,middle:[x,z]}=candidate
  const map='https://www.google.com/maps/@'+(47.85-z/111180).toFixed(7)+','+(35.11+x/74800).toFixed(7)+',115m/data=!3m1!1e3'
  const image='gaps/'+pose.id+'.png'
  assert.ok(existsSync(join(dir,image)))
  rows.push('## '+(i+1)+'. '+name+' · '+length+' м'+(entrance?' · входная площадка':''),'',
    ...(street?['Рядом '+street.name+' · до оси дороги '+street.metres+' м','']:[]),
    '[Дорожка в OSM](https://www.openstreetmap.org/way/'+road+') · [Вид сверху]('+map+') · [Полный кадр]('+image+')','',
    '!['+name+']('+image+')','')
}
writeFileSync(join(dir,'gaps.md'),rows.join('\n'))
// Publish the cursor last so partial captures never suppress a second attempt.
writeFileSync(join(dir,'visited.json'),JSON.stringify(visited))
console.log(poses.length,'checked views')
