import {mkdir,readFile,writeFile} from 'node:fs/promises'
import {resolve} from 'node:path'
import {gunzipSync} from 'node:zlib'
import {cityPayload} from '../cityPayload.mjs'
import {World} from '../src/geography.ts'
import {decodeCrowns} from '../src/treeSurvey.ts'
import {walls} from '../src/storefronts.ts'
import {buildingStyle} from '../src/buildingStyle.ts'

const folder=resolve(process.argv[2]??'dist/skyline')
const count=Number(process.argv[3]??12)
if(!Number.isSafeInteger(count)||count<1)throw Error('Expected a positive view count')
const {queue}=JSON.parse(await readFile(resolve(folder,'targets.json'),'utf8'))
const world=new World(JSON.parse(gunzipSync(Buffer.from(cityPayload(),'base64'))))
const byId=new Map(world.city.buildings.map(b=>[b.id,b]))
const blocked=(x,z)=>world.wall(x,z,.42)||world.wet(x,z)

// Decode only nearby pages once per audit, keeping the runtime survey unchanged.
const cache=new Map()
function foliage(x,z){
  const cell=world.near(x,z)
  if(!cache.has(cell))cache.set(cell,[
    ...cell.crowns?decodeCrowns(cell.i,cell.j,cell.crowns):[],
    ...(cell.treeRows??[]).flatMap(row=>row.stems)
  ])
  return cache.get(cell).some(([a,b,h,d])=>h>=3&&(a-x)**2+(b-z)**2<(d*.5+.5)**2)
}

// Sample rays across the wall. A clear centre alone can leave the building
// hidden behind a nearer corner or a row of trees in the inspection shot.
function inspect(b){
  const {levels,rise}=buildingStyle(b)
  const h=levels*rise
  let best,bestScore=-1
  for(const {a,end,length} of walls(b).sort((a,b)=>b.length-a.length)){
    const u=(end[0]-a[0])/length,v=(end[1]-a[1])/length
    const ideal=Math.min(83,Math.max(20,h*1.14,length*.57))
    if(1.1*length<bestScore)break
    for(const t of [.5,.29,.71]){
      const X=a[0]+length*t*u,Z=a[1]+length*t*v
      for(let d=ideal;d>=9;d-=4){
        const x=X-v*d,z=Z+u*d
        if(blocked(x,z))continue
        let clear=true
        for(let r=1.5;r<d;r+=1.5)if(world.wall(X-v*r,Z+u*r,.12)){clear=false;break}
        if(!clear)continue
        const y=world.height(X,Z)-world.ground(x,z)-1.65
        const low=Math.atan2(y,d),high=Math.atan2(y+h,d)
        let visible=0
        for(const offset of [0,-.18,.18,-.36,.36]){
          const lateral=length*(Math.min(.99,Math.max(.01,t+offset))-t)
          let weight=1
          for(let r=d;r>1;r-=2){
            const side=lateral*(1-r/d),px=X-v*r+u*side,pz=Z+u*r+v*side
            if(world.wall(px,pz,.16)){weight=0;break}
            if(foliage(px,pz))weight=.35
          }
          visible+=weight
        }
        const score=length*(visible/5+.1)*(d/ideal)**.6*(t===.5?1:.92)
        if(score<=bestScore)continue
        bestScore=score
        best={id:String(b.id),x,z,yaw:Math.atan2(X-x,z-Z),pitch:(low+high)/2,
          fov:Math.max(47,Math.min(82,Math.ceil((high-low)*180/Math.PI)+13)),hour:14}
      }
    }
  }
  return best
}
const all=[],missed=[]
for(const {id} of queue){
  const pose=inspect(byId.get(id))
  if(pose)all.push(pose)
  else missed.push(id)
}
await mkdir(folder,{recursive:true})
await writeFile(resolve(folder,'facades.json'),JSON.stringify(all.slice(0,count),null,2))
await writeFile(resolve(folder,'sightlines.json'),JSON.stringify({all,missed},null,2))
console.log({generated:all.length,missed:missed.length,selected:Math.min(count,all.length)})
