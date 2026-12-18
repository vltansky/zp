import assert from 'node:assert/strict'
import {readFileSync,writeFileSync,existsSync} from 'node:fs'
import {join} from 'node:path'

const dir=process.argv[2]
assert.ok(dir,'Pass the directory with memorials.json and survey/results.json')
const read=file=>JSON.parse(readFileSync(join(dir,file),'utf8'))
const entries=read('memorials.json').report
const {report,errors}=read('survey/results.json')
assert.deepEqual(errors,[])
const poses=read('survey/poses.json')
const frames=new Map(report.map(r=>[r.id,r]))
const cameras=new Map(poses.map(p=>[p.id,p]))
const ids=new Set(entries.map(m=>m.id))
assert.equal(entries.length,ids.size)
assert.equal(frames.size,report.length)
assert.equal(cameras.size,frames.size)
const escape=s=>s.replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;')
const cards=[]
for(const {id,name,x,z,insideBuilding,nearest,distance} of entries){
  assert.match(id,/^mem--?\d+--?\d+$/)
  const url='https://www.google.com/maps/@'+(47.85-z/111180).toFixed(7)+','+(35.11+x/74800).toFixed(7)+',90m/data=!3m1!1e3'
  const cam=cameras.get(id),frame=frames.get(id)
  let body=''
  if(cam){
    assert.ok(frame?.free&&!frame.lost,id)
    assert.ok(Math.hypot(frame.x-cam.x,frame.z-cam.z)<.001,id)
    // An open walkway can face away from a monument. Never present
    // a frame pointed down the path as a view of the actual marker.
    const d=Math.hypot(cam.x-x,cam.z-z)
    assert.ok(Math.abs((x-cam.x)*Math.sin(cam.yaw)-(z-cam.z)*Math.cos(cam.yaw)-d)<.001,id)
    const src='survey/'+id+'.png'
    assert.ok(existsSync(join(dir,src)))
    body='<a href="'+src+'"><img width="1120" height="680" loading="lazy" src="'+src+'" alt="'+escape(name).replaceAll('"','&quot;')+'"></a>'
    if(insideBuilding)body+='<p>Метка в контуре здания. В кадре фасад и крыша. Этаж неизвестен.</p>'
  }else assert.fail('Missing view '+id)
  cards.push('<article><h2><a href="'+url+'">'+escape(name)+'</a></h2>'+body+
    '<footer>'+escape(nearest)+' · '+distance+' м до ориентира</footer></article>')
}
assert.ok(report.every(r=>ids.has(r.id)))
writeFileSync(join(dir,'survey.html'),`<!doctype html><html lang="ru"><meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1"><title>Запорожье · Сверка памятников</title>
<style>body{font:16px system-ui;background:#182320;color:#f4f0e6;margin:3vw}a{color:#b0e5d4}
main{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(420px,100%),1fr));gap:2rem}
article{display:flex;flex-direction:column;justify-content:end}h2{font-size:1.1rem}
img{width:100%;height:auto;border-radius:6px}footer{color:#bfccc9;margin-top:.5em}</style>
<h1>Запорожье · Сверка памятников</h1>
<p>Без совпадения по координатам — ${entries.length}. Уличных видов — ${frames.size}. Наличие модели нужно проверить по снимку и карте.</p>
<main>${cards.join('\n')}</main></html>`)
console.log({frames:frames.size,exteriors:entries.filter(e=>e.insideBuilding).length})
