import {needsWalk} from './surveyEdge.ts'
import assert from 'node:assert/strict'
import {constants,copyFileSync,existsSync,mkdirSync,readFileSync,writeFileSync} from 'node:fs'
import {join} from 'node:path'

const [out,drive,paths]=process.argv.slice(2)
assert.ok(out&&drive&&paths,'Pass output, drive and pedestrian capture directories')
const read=(dir,name)=>JSON.parse(readFileSync(join(dir,name),'utf8'))
const {report,errors,bounds}=read(drive,'drive.json')
const walks=read(paths,'results.json')
assert.deepEqual(errors,[])
assert.deepEqual(walks.errors,[])
const foot=new Set(walks.report.map(v=>v.id))
const ids=new Set(report.map(v=>v.id))
assert.equal(report.length,ids.size)
assert.equal(foot.size,walks.report.length)
for(const id of foot)assert.ok(ids.has(id),id)
const escape=s=>s.replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;')
const cards=[]
const files=[]
for(const {id,name,x,z,walkOnly,inFrame,anchorDistance} of report){
  assert.match(id,/^(way|node)-[0-9]+$/)
  assert.ok(Number.isFinite(x)&&Number.isFinite(z))
  const interior=foot.has(id)
  assert.equal(interior,needsWalk({x,z,walkOnly,inFrame,anchorDistance},bounds),id)
  const label=walkOnly?'Только пешком':Math.round(anchorDistance)+' м до точки · '+
    (!inFrame?'точка за кадром':anchorDistance>50?'дальний план':'точка в кадре')
  const maps='https://www.google.com/maps/@'+(47.85-z/111180).toFixed(6)+','+(35.11+x/74800).toFixed(6)+',353m/data=!3m1!1e3'
  const image=(source,folder,caption)=>{
    const target=folder+'/'+id+'.png'
    files.push([join(source,id+'.png'),target])
    return '<figure><a href="'+target+'"><img loading="lazy" width="1120" height="680" alt="'+caption+'" src="'+target+'"></a><figcaption>'+caption+'</figcaption></figure>'
  }
  const road=walkOnly?'':image(drive,'roads','С дороги')
  const walk=interior?image(paths,'paths','С дорожки'):''
  cards.push(`<section id="${id}" data-walk="${interior}">
    <h2>${escape(name)}</h2><small>${label}</small>
    <div>${road}${walk}</div>
    <a href="${maps}">Спутниковый вид</a> · <a href="https://www.openstreetmap.org/${id.replace('-','/')}">OSM</a>
  </section>`)
}

// Validate the entire pair of surveys before replacing any saved views.
// Keep OSM ids across reordering and omit the road image for foot-only stops.
files.push([join(drive,'drive.json'),'roads/drive.json'])
for(const name of ['poses.json','results.json'])files.push([join(paths,name),'paths/'+name])
for(const [src] of files)assert.ok(existsSync(src),src)
for(const sub of ['roads','paths'])mkdirSync(join(out,sub),{recursive:true})
for(const [src,dest] of files)copyFileSync(src,join(out,dest),constants.COPYFILE_FICLONE)
const links=[['index.html','Сравнить ракурсы'],['coverage.md','Отчёт по объектам']]
  .filter(([name])=>existsSync(join(out,name)))
  .map(([name,title])=>'<a href="'+name+'">'+title+'</a>').join(' · ')
writeFileSync(join(out,'drive.html'),`<!doctype html><html lang="ru"><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1"><title>Запорожье · Объезд</title>
<style>
body{background:#152321;color:#f6f3ea;max-width:1080px;margin:40px auto;padding:0 4vw;font:16px system-ui}
a{color:#afe4d0}section{border-top:1px solid #45645e;padding:22px 0}h2{font-size:19px;margin:0}
div{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,390px),1fr));gap:16px}
figure{margin:12px 0}img{width:100%;height:auto;border-radius:8px;display:block}
small,figcaption{color:#bad3cc;font-size:14px}figcaption{margin-top:4px}
label{display:block;margin:1.3em 0}body:has(input:checked) [data-walk=false]{display:none}
</style><nav>${links}</nav><h1>Объезд Запорожья</h1>
<p>С дороги — ${report.filter(v=>!v.walkOnly).length} · С дорожки — ${foot.size}</p>
<label><input type="checkbox"> Только с видом с дорожки</label>
<main>${cards.join('')}</main></html>`)
console.log(cards.length,'stops',foot.size,'pedestrian views')
