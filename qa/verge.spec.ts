import {avenueTrees,besideAvenue} from '../src/avenueTrees.ts'
import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {World,key,nearest,distance,size} from '../src/geography.ts'
import {Species} from '../src/treeSurvey.ts'
import {avenueLayout} from '../src/avenueLayout.ts'
import {avenueStreet} from '../src/avenueStreet.ts'
import type {Batch} from '../src/street.ts'
import {vergeCrowns} from '../src/vergeCrowns.ts'

const read=(file:string)=>JSON.parse(readFileSync(file,'utf8'))
const w=new World({...read('data/city.json'),details:read('data/details.json'),trees:read('data/trees.json')})
const trees=[...vergeCrowns.values(),...avenueTrees.values()].flat()
const views=read('qa/archSurveyViews.json')
test('street panoramas retain trees flanking the avenue and the trimmed median',()=>{
  for(const id of ['dumka','roses218','arches222','metal24']){
    const v=views.find((q:{id:string})=>q.id===id)
    const s=Math.sin(v.yaw),c=Math.cos(v.yaw)
    const visible=trees.filter(([x,z])=>{
      const depth=(x-v.x)*s-(z-v.z)*c
      return depth>0&&depth<40&&Math.abs((x-v.x)*c+(z-v.z)*s)<Math.min(28,depth*1.1)
    })
    assert.ok(visible.length>=2,id+' '+visible.length)
  }
})

test('each recovered crown has one owner and a free trunk footprint',()=>{
  const bins=new Map<number,[number,number][]>()
  for(const [owner,rows] of vergeCrowns)for(const [x,z,h,d] of rows){
    assert.equal(owner,key(Math.floor(x/size),Math.floor(z/size)))
    assert.ok(h>=4&&d>=3&&!w.wall(x,z,1)&&!w.wet(x,z))
    const cell=w.near(x,z)
    assert.ok(!besideAvenue(cell.edges,x,z),'the avenue has a survey of its own')
    assert.ok(!cell.edges.some(e=>distance([x,z],nearest(x,z,e.a,e.b))<e.r.w/2+.65))
    const i=Math.floor(x/5),j=Math.floor(z/5)
    for(let a=i-1;a<=i+1;a++)for(let b=j-1;b<=j+1;b++){
      assert.ok(!bins.get(key(a,b))?.some(p=>distance([x,z],p)<4.7))
    }
    const k=key(i,j)
    if(!bins.has(k))bins.set(k,[])
    bins.get(k)!.push([x,z])
  }
})

test('street pass submits every new stem once per detail level, grates only up close',()=>{
  const layout=avenueLayout(w)
  for(const [owner,rows] of vergeCrowns){
    const cell=w.cells.get(owner)!
    const original=layout.get(owner)
    // Isolate the survey from storefront posters that need a browser canvas.
    layout.delete(owner)
    try{
      for(const lod of [0,1,2]){
        let grates=0
        const batch={block(){grates++}} as unknown as Batch
        const emitted:number[][]=[]
        avenueStreet(w,cell,batch,[],lod,(x,z,h,form,clearance,d)=>{
          assert.ok(clearance>0&&clearance<h&&form>=0&&form<12&&form!==Species.fir)
          emitted.push([x,z,h,d])
        })
        assert.deepEqual(emitted,rows.map(row=>row.slice(0,4)))
        assert.equal(grates>0,lod===0&&rows.some(row=>row[4]===3))
      }
    }finally{
      if(original)layout.set(owner,original)
    }
  }
})
