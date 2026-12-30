import {test} from 'node:test'
import assert from 'node:assert/strict'
import {mallArt} from '../src/ukrainaPrints.ts'
import {digits} from '../src/plateAtlas.ts'
import type {City} from '../src/types.ts'
import {surveyCity} from './surveyCity.ts'
import {importSource} from './mount.mjs'

const city:City=surveyCity
const mall=city.buildings.find(b=>b.id===60908531)!
const ring=mall.p.slice().reverse()
const edge=ring.findIndex(([x,z],i)=>{
  const [a,b]=ring[(i+1)%ring.length]
  return a<x&&b<z&&Math.hypot(a-x,b-z)>110
})
const start=ring[edge],end=ring[(edge+1)%ring.length]
const angle=Math.atan2(start[1]-end[1],start[0]-end[0])
const u=Math.cos(angle),v=Math.sin(angle)

test('Ukraina keeps the six four-light bays and the full shop mark at all distances',async()=>{
  // Exercise the real wall transforms and buffers, including the actual reversed OSM edge.
  const {ukraina}=await importSource("export * from './src/ukraina.ts'")
  let last=Infinity
  for(const lod of [0,1,2]){
    const points:number[][]=[]
    const leaves:number[][]=[]
    const wing:number[][]=[]
    const mida:number[][]=[]
    const batch=(kind:number)=>({
      vertex(x:number,y:number,z:number,...attrs:number[]){
        if(kind===2&&Math.abs(y-.08)<.001)leaves.push([x,z])
        // The right-hand wall in #293 now has a cafe window band.
        const along=(x-1511.58)*.631-(z-835.08)*.776
        const out=-(x-1511.58)*.776-(z-835.08)*.631
        if(along>1&&along<11.6&&y>=0&&y<5&&out>.08)wing.push([out,y,kind])
        if(kind===3&&y>=4.87&&y<6.65&&Math.hypot(x-1525.52,z-783.87)<3)mida.push([x,y,z])
        const dx=x-end[0],dz=z-end[1]
        points.push([56.09-dx*u-dz*v,y,dx*v-dz*u,kind,...attrs])
      },quad(){}
    })
    ukraina({plain:batch(0),stucco:batch(4),paint:batch(1),glass:batch(2),sign:batch(3)},ring,0,-1,lod,()=>{},()=>0,mall.entrances)
    assert.equal(wing.filter(([,,k])=>k===2).length,20,'five internal joins between six glazed bays')
    assert.ok(wing.every(([out])=>out<.4),'no projecting loading bay canopy')
    assert.equal(wing.filter(([,,k])=>k===3).length,32,'Jobs Cafe faces the parking court')
    assert.equal(mida.length,16,'MIDA sits above the canopy next to the curved shops')
    const [cx,cz]=mall.entrances!.find(([x,z])=>Math.hypot(x-1531.45,z-773.12)<.1)!
    const door=leaves.filter(([x,z])=>Math.hypot(x-cx,z-cz)<1.2)
    assert.equal(door.length,4,'two glass leaves below the MEGASPORT arc')
    const centre=door.reduce(([a,b],[x,z])=>[a+x/4,b+z/4],[0,0])
    assert.ok(Math.abs(Math.hypot(centre[0]-cx,centre[1]-cz)-.27)<.01)
    const rear=points.filter(([,level,depth])=>level>20&&depth< -57)
    assert.ok(rear.some(([,level,d,kind])=>kind===4&&Math.abs(d+58.6)<.01&&level>21),
      'a continuous wall must close the joints between rear panels')
    assert.ok(rear.length,'upper block must reach the rear service wing')
    assert.ok(points.some(([x,h,d,kind])=>kind===3&&d< -36&&d> -54&&x>24&&x<29&&h<5),
      'the parking entrance needs its sign facing Zaitseva')
    assert.ok(points.every(p=>p.every(Number.isFinite)))
    assert.ok(points.length<last)
    last=points.length
    const panels=points.flatMap(([x,y,z,kind],i)=>i%4===0&&x>0&&x<55.7&&y>=4.69&&z>.05
      ?[{left:x,level:y,kind,width:points[i+1][0]-x}]:[])
    const panes=panels.filter(p=>p.kind===2)
    assert.equal(panes.length,36)
    const windows=panes.filter((_,i)=>i%2===0).map((p,i)=>{
      const next=panes[i*2+1]
      assert.ok(Math.abs(next.left-p.left-p.width)<.001&&p.level===next.level)
      return {...p,width:p.width+next.width}
    })
    assert.equal(windows.length,18)
    for(const {left,width,level} of windows){
      const sill=points.some(([x,y,d,kind])=>kind===0&&Math.abs(x-left+.16)<.005&&
        Math.abs(y-level+.09)<.005&&d>.36)
      assert.ok(sill,'projecting sill at '+[left,width,level,lod])
    }
    // Upper row, walk121. Register the outer cladding at x=23 and x=753
    // before comparing the twelve jambs. Allow for perspective and the trim.
    const spans=[[141,203],[232,291],[322,380],[409,471],[495,558],[583,645]]
    const upper=windows.filter(p=>p.level>16).sort((a,b)=>a.left-b.left)
    assert.equal(upper.length,6)
    for(const [i,{left,width}] of upper.entries()){
      const [l,r]=spans[i]
      assert.ok(Math.abs(23+730*left/55.7-l)<5,'left edge of bay '+i)
      assert.ok(Math.abs(23+730*(left+width)/55.7-r)<5,'right edge of bay '+i)
    }
    assert.ok(panels.some(p=>p.kind===3&&p.width>14&&p.width<16.8&&p.level<6))
    const onReturn=points.filter(([x,y,z,kind],i)=>i%4===0&&kind===3&&x>55.7&&y>4.7&&y<6.2&&z<-8&&z>-20)
    assert.equal(onReturn.length,9,'MEGASPORT must wrap the Zaitseva curve')
    assert.equal(panels.filter(p=>p.kind===1).length,0,'paint shows stains through the panel grid')
  }
})

test('mall prints stay clear of house numbers, pilasters and one another',()=>{
  const used=Object.values(mallArt)
  for(const [i,[x,y,w,h]] of used.entries()){
    const lastDigit=(digits.length-12)*64
    assert.ok(x>=lastDigit+4&&x+w<=768-4)
    const row=(y-448)%192
    assert.ok(y>=448&&y+h<1024&&row>=100&&row+h<=188)
    for(const [l,t,du,dv] of used.slice(i+1))assert.ok(
      l>=x+w+4||l+du+4<=x||t>=y+h+4||t+dv+4<=y
    )
  }
})
