import {readFileSync,writeFileSync} from 'node:fs'
import {join} from 'node:path'
import {gunzipSync} from 'node:zlib'
import assert from 'node:assert/strict'
import {World,distance,nearest,isRail,isDrive} from '../src/geography.ts'
import {buildLandmarkObstacles} from '../src/landmark-collision.ts'
import {parkWalks} from '../src/parkWalks.ts'
import {streetFittings} from '../src/streetFittings.ts'
import {siteFixtures} from './siteFixtures.ts'
import {walkGaps,nextGaps,gapContext,surveyHistory,nearbyStreet} from './walkGaps.ts'

const [file,queue,out,previous,changes]=process.argv.slice(2)
assert.ok(out,'Pass a standalone build, queue.json and output directory')
const payload=readFileSync(file,'utf8').match(/id="data">([^<]+)</)?.[1]
assert.ok(payload)
const w=new World(JSON.parse(gunzipSync(Buffer.from(payload,'base64'))))
const blocked=buildLandmarkObstacles(w.city)
const places=JSON.parse(readFileSync(queue))
const paths=new Set(['footway','pedestrian'])
const candidates=[]
const permanent=siteFixtures(w)
const furniture=new Map()
function fixtures(c){
  if(!furniture.has(c)){
    const points=c.items.filter(i=>i.type==='bench'||i.type==='street_lamp').map(i=>i.p)
    for(const d of c.details){
      if(d.kind==='bus_stop'&&(d.stop?.bench||d.stop?.shelter))points.push(d.p[0])
    }
    for(const f of [...parkWalks(w,c),...streetFittings(w,c)]){
      if(f.kind==='seat'||f.kind==='lamp')points.push([f.x,f.z])
    }
    furniture.set(c,points)
  }
  return furniture.get(c)
}
function empty(p){
  const [x,z]=p
  if(!places.some(a=>Math.hypot(a.x-x,a.z-z)<=100))return false
  if(w.wet(x,z)||w.wall(x,z,.55)||blocked(x,z,.55,w.ground(x,z)))return false
  const street=w.street(x,z,false,true)
  if(street.edge&&street.d<street.edge.r.w/2+.75)return false
  if(permanent.some(([,q])=>distance(p,q)<=12))return false
  if(w.near(x,z).edges.some(e=>isRail(e.r)&&distance(p,nearest(x,z,e.a,e.b))<4))return false
  // A nearby bench can belong to a neighbouring page, even across a corner.
  const {i,j}=w.near(x,z)
  for(let u=i-1;u<=i+1;u++)for(let v=j-1;v<=j+1;v++){
    if(fixtures(w.at(u,v)).some(q=>distance(p,q)<=12))return false
  }
  return true
}
for(const road of w.city.roads){
  if(!paths.has(road.type)||road.footway==='crossing'||road.bridge)continue
  for(const {length,start,back,toward,middle,entrance} of walkGaps(road.p,empty)){
    const pose=([x,z],suffix,target)=>({id:'gap-'+road.id+suffix,x,z,yaw:Math.atan2(target[0]-x,z-target[1]),pitch:-.06,hour:14,fov:68})
    if(distance(start,middle)<8)continue
    const range=a=>Math.hypot(a.x-middle[0],a.z-middle[1])
    const anchor=places.reduce((a,b)=>range(a)<=range(b)?a:b)
    const context=gapContext(middle,road.footway,w.near(...middle).areas)
    const street=nearbyStreet(middle,w.near(...middle).edges.filter(e=>isDrive(e.r)))
    candidates.push({road:road.id,length,middle,street,entrance,context,anchor:anchor.id,name:anchor.name,
      pose:pose(start,'',middle),reverse:pose(back,'-back',toward)})
  }
}
// Only a validated report can advance the queue. A crashed browser
// leaves its positions eligible for the next run.
const visited=previous?JSON.parse(readFileSync(join(previous,'visited.json'))):[]
const history=changes?surveyHistory(candidates,visited,JSON.parse(readFileSync(changes))):visited
const selected=nextGaps(candidates,history)
const save=(name,data)=>writeFileSync(join(out,name),JSON.stringify(data,null,2))
save('history.json',history)
save('gapCandidates.json',candidates)
const groups=new Map([['walk','Дорожки'],['sidewalk','Тротуары'],['apron','Открытые площадки']])
const rows=['# Участки без учтённой мебели','',
  'Группа определяется по середине участка. Ориентир может находиться за его пределами.','']
for(const [key,title] of groups){
  const batch=candidates.filter(c=>c.context===key).sort((a,b)=>b.length-a.length||a.road-b.road)
  rows.push('## '+title+' · '+batch.length,'')
  for(const {name,length,road,street,entrance,middle:[x,z]} of batch){
    const map='https://www.google.com/maps/@'+(47.85-z/111180).toFixed(7)+','+(35.11+x/74800).toFixed(7)+',115m/data=!3m1!1e3'
    const nearby=street?' · '+street.name+' в '+street.metres+' м':''
    rows.push('- '+length+' м · '+(entrance?'проходит через входную площадку · ':'')+'['+name+']('+map+')'+nearby+' · [OSM](https://www.openstreetmap.org/way/'+road+')')
  }
  rows.push('')
}
writeFileSync(join(out,'sections.md'),rows.join('\n'))
save('gapViews.json',selected.map(s=>s.pose))
// Reverse frames are optional evidence. Only the primary view advances the visit history.
save('gapReverse.json',selected.flatMap(s=>s.reverse?[s.reverse]:[]))
console.log(candidates.length,'gaps',selected.length,'views')
for(const s of selected)console.log(s.name,s.length,s.road)
