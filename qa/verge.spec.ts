import {prepareSobornyiTrees,sobornyiTrees} from '../src/sobornyiTrees.ts'
import {inCrossing} from '../src/crossings.ts'
import {decodeCrowns} from '../src/treeSurvey.ts'
import type {Point} from '../src/types.ts'
import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {World,key,nearest,distance,size} from '../src/geography.ts'
import {avenueLayout} from '../src/avenueLayout.ts'
import {avenueStreet} from '../src/avenueStreet.ts'
import type {Batch} from '../src/street.ts'
import {vergeCrowns} from '../src/vergeCrowns.ts'

const read=(file:string)=>JSON.parse(readFileSync(file,'utf8'))
const w=new World({...read('data/city.json'),details:read('data/details.json'),trees:read('data/trees.json')})
const trees=[...vergeCrowns.values()].flat()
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
          assert.ok(clearance>0&&clearance<h&&form>=0&&form<3)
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

test('both outer kerbs of Sobornyi retain rows per 100 m, away from traffic and entrances',()=>{
  const pages=sobornyiTrees(w),stems=[...pages.values()].flat()
  assert.ok(stems.length>800, `only ${stems.length} inferred stems`)
  const candidates:Point[]=[...stems]
  for(const [x,z] of trees)candidates.push([x,z])
  for(const c of w.cells.values())if(c.crowns&&c.i>=-10&&c.i<=18&&c.j>=-13&&c.j<=11){
    for(const [x,z] of decodeCrowns(c.i,c.j,c.crowns))candidates.push([x,z])
  }
  for(const r of w.city.trees?.rows??[])for(const [x,z] of r.stems)candidates.push([x,z])
  // Project onto the independently sorted centreline in each direction,
  // clipping the first and last ways at the survey limits.
  for(const sign of [-1,1]){
    const roads=w.city.roads.filter(r=>r.type==='primary'&&r.name==='Соборний проспект')
    const spans=roads.flatMap(r=>r.p.slice(1).map((b,i)=>({a:r.p[i],b})))
      .filter(({a,b})=>(b[0]-a[0])*sign>0&&Math.min(a[0],b[0])<2200&&Math.max(a[0],b[0])> -1135)
      .sort((s,t)=>sign*(s.a[0]-t.a[0]))
    const bins:number[]=[]
    let along=0
    for(const {a,b} of spans){
      const length=distance(a,b),u=(b[0]-a[0])/length,v=(b[1]-a[1])/length
      const clip=(x:number)=>(Math.max(-1135,Math.min(2200,x))-a[0])/u
      const start=clip(a[0]),end=clip(b[0])
      for(const [x,z] of candidates){
        const s=(x-a[0])*u+(z-a[1])*v,d=(z-a[1])*u-(x-a[0])*v
        if(s<start||s>=end||d<5||d>16)continue
        const i=Math.floor((along+s-start)/100)
        bins[i]=(bins[i]??0)+1
      }
      along+=end-start
    }
    assert.ok(along>4000)
    for(let i=0;i<Math.floor(along/100);i++)assert.ok(bins[i]>=5,`direction ${sign}, interval ${i}, crowns ${bins[i]??0}`)
  }
  for(const [owner,points] of pages)for(const p of points){
    const [x,z]=p,c=w.near(x,z)
    assert.equal(owner,key(c.i,c.j))
    assert.ok(!w.wall(x,z,1)&&!w.wet(x,z))
    assert.ok(c.edges.every(e=>distance(p,nearest(x,z,e.a,e.b))>e.r.w/2+.8))
    assert.ok(c.walks.every(d=>!d.to||distance(p,nearest(x,z,d.p,d.to))>=1.8))
    assert.ok(c.covers.every(d=>d.kind!=='bus_stop'||distance(p,d.p[0])>=8))
    assert.ok(c.crossings.every(t=>!inCrossing(t,x,z,1.8)))
    assert.ok(stems.every(q=>p===q||distance(p,q)>=5))
  }
})

test('turning away mid-search preserves progress and publishes only complete avenue rows',()=>{
  // Share immutable survey data, give the resumable search a fresh cache key.
  const moving:World=Object.create(w)
  const page=prepareSobornyiTrees(moving)
  for(let i=0;i<10;i++)assert.equal(page.next().done,false)
  const next=prepareSobornyiTrees(moving)
  const remaining=[...next].length
  assert.ok(remaining>0)
  assert.equal(remaining+10,[...prepareSobornyiTrees(Object.create(w))].length)
  const complete=sobornyiTrees(moving)
  assert.deepEqual(complete,sobornyiTrees(w))
  for(const request of [page,prepareSobornyiTrees(moving)]){
    const result=request.next()
    assert.equal(result.done,true)
    assert.equal(result.value,complete)
  }
})
