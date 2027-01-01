import test from 'node:test'
import assert from 'node:assert/strict'
import {bakeOcclusion,type BakePart} from '../src/carBake.ts'

const identity=[1,0,0,0,0,1,0,0,0,0,1,0,0,0,0,1]
// A horizontal quad facing `up` at height y, as two triangles.
function quad(y:number,size:number,up:number,matrix=identity):BakePart{
  const s=size/2
  const position=new Float32Array([-s,y,-s,s,y,-s,s,y,s,-s,y,-s,s,y,s,-s,y,s])
  const normal=new Float32Array(18).map((_,i)=>i%3===1?up:0)
  return {position,normal,index:null,matrix,wheel:false,twoSided:false,occluder:true}
}

test('a roof shades the floor under it, open sky does not', ()=>{
  // A small floor patch on the road under a wide roof 0.3 m above.
  const [floor,roof]=bakeOcclusion([quad(.02,.2,1),quad(.32,1.6,1)]).bytes
  const centre=(bytes:Uint8Array)=>Math.max(...Array.from({length:bytes.length/2},(_,i)=>bytes[i*2]))
  assert.ok(centre(floor)>150,'floor under the roof is occluded: '+centre(floor))
  assert.ok(centre(roof)<10,'roof facing the sky stays open: '+centre(roof))
})

test('the road occludes downward faces', ()=>{
  const [under]=bakeOcclusion([quad(.15,1,-1),quad(0,.01,1)]).bytes
  assert.ok(under[0]>200,'underbody facing the road: '+under[0])
})

test('a mirrored part keeps its normals outward', ()=>{
  // Mirror in X: the up-facing roof must still read as open.
  const mirror=[-1,0,0,0,0,1,0,0,0,0,1,0,0,0,0,1]
  const [roof]=bakeOcclusion([quad(.6,1,1,mirror),quad(0,.01,1)]).bytes
  assert.ok(roof[0]<10,'mirrored roof stays open: '+roof[0])
})

test('a continuous door filters sampling noise without spreading it into a folded edge',()=>{
  const position:number[]=[],normal:number[]=[],index:number[]=[]
  for(let i=0;i<9;i++)for(let j=0;j<9;j++){
    position.push(0,.4+i*.03,j*.03)
    normal.push(1,0,0)
    const k=i*9+j
    if(i&&j)index.push(k-10,k-1,k,k-10,k,k-9)
  }
  const panel:BakePart={position:new Float32Array(position),normal:new Float32Array(normal),
    index:new Uint16Array(index),matrix:identity,wheel:false,twoSided:false,occluder:false}
  const bake=(part:BakePart)=>bakeOcclusion([part]).bytes[0]
  // Compare at equal heights so the natural ground gradient cancels out.
  const variation=(b:Uint8Array)=>{
    let total=0
    for(let i=0;i<81;i++)if(i%9)total+=Math.abs(b[2*i]-b[2*i-2])
    return total
  }
  assert.ok(variation(bake(panel))<variation(bake({...panel,index:null})))
  const folded=panel.normal!.slice()
  folded.set([0,1,0],0)
  assert.equal(bake({...panel,normal:folded})[0],bake({...panel,normal:folded,index:null})[0])
})

test('the wheel shadow uses the actual tyre radius across shared wheel sizes',async()=>{
  const {wheelGeometry}=await import('../src/carWheels.ts')
  for(const [name,radius] of [['tavria',.272],['samara',.28],['classic',.311],['zaz',.287],['zaz965',.29],['lanos',.288],['aveo',.289],['bmwm5',.326],['audirs6',.345],['coach',.43]] as const){
    const g=wheelGeometry(name,radius)
    const {position,finish}=g.attributes
    let outer=0
    for(let i=0;i<position.count;i++){
      outer=Math.max(outer,Math.hypot(position.getY(i),position.getZ(i)))
      assert.ok(Math.abs(finish.getW(i)+radius)<1e-6,name)
    }
    assert.ok(Math.abs(outer-radius)<.0001,name)
  }
})
