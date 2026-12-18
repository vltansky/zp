import {chromium} from 'playwright'
import assert from 'node:assert/strict'
import {resolve} from 'node:path'
import {pathToFileURL} from 'node:url'

import {rows} from '../src/passageRows.ts'
import {courtArches,indexCourtArches} from '../src/courtyardArchPlan.ts'
import city from '../data/city.json' with {type:'json'}

indexCourtArches(city)
const routes=new Map([[60908477,1353938034],[60908481,1353938030],[112577435,1353938033],[112577440,1353938032]])
const passages=[]
for(const b of city.buildings){
  for(const arch of rows.get(b)??[courtArches.get(b)]){
    if(!arch||arch.style==='university')continue
    const {x,z,u,v,length,walkOnly}=arch
    // Preserve independent road-based probes for the four original driveways.
    const line=city.roads.find(r=>r.id===routes.get(b.id))?.p??
      [[x-.5*v,z+.5*u],[x+(length+.5)*v,z-(length+.5)*u]]
    passages.push({id:b.id,line,walkOnly})
  }
}
// The shared arch at 192 is probed in both building tiles.
assert.equal(passages.length,45)

const browser=await chromium.launch({channel:'chrome',args:['--enable-unsafe-swiftshader']})
try{
  const page=await browser.newPage()
  const errors=[]
  page.on('pageerror',e=>errors.push(e.message))
  await page.goto(pathToFileURL(resolve(process.argv[2]??'dist/Zaporizhzhia.html')).href+'?qa&reference')
  await page.waitForFunction(()=>window.sim?.stats.frames>4)
  const checks=await page.evaluate(paths=>{
    const {district,world,player}=sim,report=[]
    for(const {id,line,walkOnly} of paths){
      const building=world.city.buildings.find(b=>b.id===id)
      const key=world.owners.get(building),{i,j}=world.cells.get(key)
      const [[x,z],[a,b]]=line
      const len=Math.hypot(a-x,b-z),u=(a-x)/len,v=(b-z)/len,yaw=Math.atan2(u,-v)
      district.update(x,z,yaw,1)
      district.load(Infinity)
      for(const lod of [0,1,2,0]){
        district.queue=[{i,j,lod,architecture:lod,priority:0}]
        district.load(Infinity)
        let blocked=0,crossings=0,walls=0
        for(let k=0;k<=80;k++){
          const px=x+(a-x)*k/80,pz=z+(b-z)*k/80
          if(!player.free(px,pz,false)||!walkOnly&&(!player.free(px,pz,true,yaw)||!player.free(px,pz,true,yaw+Math.PI)))blocked++
        }
        // The architecture group follows the terrain. Project triangles onto
        // the road cross-section to catch a solid mesh even if movement passes.
        const eye=world.height((x+a)/2,(z+b)/2)+1.5
        district.pages.get(key).group.children[1].traverse(obj=>{
          if(!obj.isMesh)return
          const {index,attributes:{position:p}}=obj.geometry
          const point=k=>{
            const n=index?index.getX(k):k,dx=p.getX(n)-x,dz=p.getZ(n)-z
            return [dx*v-dz*u,p.getY(n)-eye,dx*u+dz*v]
          }
          for(let k=0;k<(index?.count??p.count);k+=3){
            const A=point(k),B=point(k+1),C=point(k+2)
            if([A,B,C].every(t=>t[2]<0)||[A,B,C].every(t=>t[2]>len))continue
            const edge=(p,q)=>p[0]*q[1]-p[1]*q[0]
            const ab=edge(A,B),bc=edge(B,C),ca=edge(C,A),sum=ab+bc+ca
            if(Math.abs(sum)<1e-7||ab/sum<0||bc/sum<0||ca/sum<0)continue
            const t=(bc*A[2]+ca*B[2]+ab*C[2])/sum
            if(t>=0&&t<=len)crossings++
          }
          walls+=p.count
        })
        report.push({id,lod,blocked,crossings,walls})
      }
    }
    return report
  },passages)
  console.table(checks)
  assert.deepEqual(errors,[])
  assert.ok(checks.every(r=>r.walls>0&&!r.blocked&&!r.crossings))
}finally{
  await browser.close()
}
