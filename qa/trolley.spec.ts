import {test} from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {World,type Edge} from '../src/geography.ts'
import type {City} from '../src/types.ts'
import {drawOverhead} from '../src/trolleyStreet.ts'
import type {Batch} from '../src/street.ts'
import {damName,axis,midline,roadLevel} from '../src/damba.ts'

const city:City=JSON.parse(readFileSync(new URL('../data/city.json',import.meta.url),'utf8'))
const world=new World(city)
const edges=[...new Set([...world.cells.values()].flatMap(c=>c.edges))]
const first=(id:number)=>edges.find(e=>e.r.id===id&&e.start===0)!

test('city retains mapped wire directions independently of road class',()=>{
  assert.equal(city.roads.filter(r=>r.trolley).length,330)
  assert.equal(city.roads.filter(r=>r.trolley==='backward').length,13)
  assert.equal(first(37702394).r.trolley,'forward')
  assert.equal(first(36902348).r.trolley,'backward')
  assert.equal(first(29498349).r.trolley,'both')
  assert.equal(first(226883157).wires,undefined)
  assert.ok(edges.every(e=>e.r.name!==damName||!e.wires))
})
test('one conductor pair per travel direction on Peremohy and Portova',()=>{
  assert.equal(first(873413978).wires?.length,1)
  assert.equal(first(29498349).wires?.length,2)
  for(const e of edges)for(const pair of e.wires??[]){
    for(const end of [pair.a,pair.b]){
      if((end===pair.a?pair.baseA:pair.baseB)!==undefined)continue
      const [[x,z],[u,v]]=end
      assert.ok(Math.abs(Math.hypot(x-u,z-v)-.6)<.001)
    }
  }
})
test('segments meet at every interior bend on the eastbound avenue and across OSM way splits',()=>{
  const ordered=(id:number):Edge[]=>edges.filter(e=>e.r.id===id).sort((a,b)=>a.start-b.start)
  const parts=[...ordered(29498247),...ordered(160348224)]
  for(let i=1;i<parts.length;i++){
    assert.ok(parts[i].wires)
    assert.deepEqual(parts[i-1].wires![0].b,parts[i].wires![0].a)
  }
})

test('four Sobornyi approach pairs land on the authored Damba hangers without a gap',()=>{
  for(const [id,start,s,sign] of [[362234211,1,13,-1],[808727819,0,13,1],[163288101,0,773,-1],[362227739,1,773,1]]){
    const parts=edges.filter(e=>e.r.id===id).sort((a,b)=>a.start-b.start)
    const e=parts[start?0:parts.length-1]
    const end=e.wires![0][start?'a':'b']
    for(let i=0;i<2;i++){
      const target=axis(s,midline(s)+sign*(4.114+(i===0?-.33:.33)))
      assert.deepEqual(end[i],target)
    }
    assert.equal(start?e.wires![0].baseA:e.wires![0].baseB,roadLevel(s))
  }
})

test('the central avenue shares its painted light standards with trolley brackets',()=>{
  function supports(id:number){
    const mounts:boolean[]=[]
    // Reject the planned mount to check road classification without a renderer.
    for(const edge of edges)if(edge.r.id===id){
      drawOverhead({rod(){}} as Batch,world,edge,0,()=>true,(_x,_z,_dx,_dz,_h,avenue)=>{
        mounts.push(avenue)
        return false
      })
    }
    assert.ok(mounts.length>0)
    return new Set(mounts)
  }
  assert.deepEqual(supports(1388433373),new Set([true]))
  assert.deepEqual(supports(213514944),new Set([true]))
  assert.deepEqual(supports(873413978),new Set([false]))
})

test('the grey supports by 218-A do not repaint the neighbouring avenue',()=>{
  let grey=0,avenue=0
  for(const edge of edges)if(edge.wires){
    drawOverhead({rod(){}} as Batch,world,edge,0,()=>true,(x,z,_dx,_dz,_h,striped,neutral)=>{
      const here=Math.hypot(x+405.45,z+929.975)<35
      if(neutral){
        assert.ok(here&&!striped)
        grey++
      }
      if(striped&&here)avenue++
      return false
    })
  }
  assert.ok(grey>0&&avenue>0)
})

test('both sides of the avenue and both directions on Portova share tied spans',()=>{
  const poles=(id:number)=>edges.filter(e=>e.r.id===id).flatMap(e=>e.wires?.flatMap(s=>s.poles??[])??[])
  assert.ok(poles(213514944).some(p=>p.tie))
  assert.ok(poles(1388433373).some(p=>p.tie))
  assert.ok(poles(29498349).some(p=>p.tie))
  assert.ok(edges.every(e=>!e.r.bridge||!e.wires?.some(s=>s.poles.length)))
})

test('each cross-span has two owners and each hanger falls on its conductor',()=>{
  const counts=new Map<string,number>()
  for(const e of edges)for(const s of e.wires??[])for(const p of s.poles??[]){
    if(!p.tie)continue
    const {mid,grips}=p.tie
    const id=mid.join(',')
    counts.set(id,(counts.get(id)??0)+1)
    assert.equal(grips.length,2)
    for(const {t,i} of grips){
      assert.ok(t>=0&&t<=1)
      const x=s.a[i][0]+t*(s.b[i][0]-s.a[i][0]),z=s.a[i][1]+t*(s.b[i][1]-s.a[i][1])
      const dx=mid[0]-p.x,dz=mid[2]-p.z
      assert.ok(Math.abs(dx*(z-p.z)-dz*(x-p.x))<.0001)
      assert.ok(Math.hypot(x-p.x,z-p.z)<Math.hypot(dx,dz))
    }
  }
  assert.ok(counts.size>100)
  assert.ok([...counts.values()].every(n=>n===2))
})

test('a seam through a cross-span preserves its two halves at mixed near and middle LOD',()=>{
  const candidates=edges.filter(e=>e.r.name==='Соборний проспект'&&e.wires)
  const tied=candidates.flatMap(e=>e.wires!.flatMap(s=>s.poles.filter(p=>p.tie)))
  const a=tied.find(a=>tied.some(b=>a!==b&&a.tie!.mid===b.tie!.mid&&world.near(a.x,a.z)!==world.near(b.x,b.z)))!
  assert.ok(a)
  const b=tied.find(b=>a!==b&&a.tie!.mid===b.tie!.mid)!
  const mid=a.tie!.mid
  for(const [lod,pole] of [a,b].entries()){
    const cell=world.near(pole.x,pole.z)
    const drawn:number[][]=[]
    const batch={block(){},rod(...args:number[]){drawn.push(args)}} as unknown as Batch
    for(const edge of cell.edges)drawOverhead(batch,world,edge,lod,(x,z)=>world.near(x,z)===cell,()=>true)
    const ends=drawn.filter(r=>mid.every((v,i)=>r[i+3]===v))
    assert.equal(ends.length,1)
  }
})

test('the Baburka platform mast supports the wires without blocking the waiting lane',()=>{
  const street=first(162975639)
  const masts=street.wires![0].poles.filter(p=>Math.hypot(p.x+511.8,p.z+840.27)<5)
  assert.equal(masts.length,1)
  const [{x,z}]=masts
  const gap=world.street(x,z,false,true).d-street.r.w/2
  assert.ok(gap>.55&&gap<.85)
  assert.ok(!world.wall(x,z,.5))
})
