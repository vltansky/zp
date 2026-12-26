import assert from 'node:assert/strict'
import {test} from 'node:test'
import * as plan from '../src/riverMastPlan.ts'

test('the three river silhouette arcs meet the masts and stay in one small batch',()=>{
  assert.equal(typeof plan.riverCrossingPaths,'function')
  const paths=plan.riverCrossingPaths(x=>x*.01)
  assert.equal(paths.length,3)
  for(const [i,path] of paths.entries()){
    const [[x,z],[u,v]]=plan.riverMastSites.map(triple=>triple[i].p)
    assert.deepEqual(path[0],[x,x*.01+plan.mastHeight-1.3,z])
    assert.ok(Math.hypot(path[24][0]-u,path[24][2]-v)<1e-8)
    assert.ok(Math.abs(path[24][1]-(u*.01+plan.mastHeight-1.3))<1e-8)
    const chord=(path[0][1]+path[24][1])/2
    assert.ok(path[12][1]<chord)
  }
  assert.equal(paths.reduce((n,p)=>n+(p.length-1)*12,0),864)
})

test('island masts have separate open heads and a lower gallery spanning the gaps',async()=>{
  const {build}=await import('esbuild')
  // Record the actual rod commands without loading canvas, WebGL or the street assets.
  const result=await build({
    entryPoints:['src/riverMasts.ts'],bundle:true,format:'esm',write:false,
    plugins:[{name:'record-beams',setup(b){
      b.onResolve({filter:/^three$/},()=>({path:import.meta.resolve('three'),external:true}))
      b.onLoad({filter:/\/street(Batch)?\.ts$/},()=>({contents:`
        import {Group} from 'three'
        export class Batch {
          beams=[]
          rod(...args){this.beams.push(args)}
          finish(){return Object.assign(new Group(),{beams:this.beams})}
        }`}))
    }}]
  })
  const {riverMasts}=await import('data:text/javascript;base64,'+Buffer.from(result.outputFiles[0].contents).toString('base64'))
  const [island]=riverMasts({height:()=>0})
  const rods:number[][]=island.beams
  assert.ok(rods.every(row=>row.every(Number.isFinite)))
  const lod=island.children.find((child:{isLOD?:boolean})=>child.isLOD)
  const nearby:number[][]=lod.levels[0].object.beams
  assert.ok(nearby.length>0&&nearby.length<800&&nearby.every(row=>row.every(Number.isFinite)))
  assert.ok(lod.levels[1].distance<325&&!lod.levels[1].object.beams)
  const [sites]=plan.riverMastSites
  for(const {p:[x,z]} of sites){
    const head=rods.filter(([a,b,c,d,e,f])=>b>70&&e>70&&Math.hypot((a+d)/2-x,(c+f)/2-z)<16)
    const span=Math.max(...head.map(([a,,c,d,,f])=>Math.hypot(d-a,f-c)))
    assert.ok(span>=26&&span<=32,`top chord spans ${span} m`)
    assert.ok(head.every(r=>r[6]<.4),'solid flange closes the sky')
    const legs=rods.filter(([a,b,c,d,e,f])=>e-b>8&&Math.hypot(a-x,c-z)<7&&Math.hypot(d-x,f-z)<7)
    const stripes=new Map(legs.map(r=>[r[4],r[7]]))
    assert.equal(stripes.size,7)
    const paint=[...stripes.values()]
    assert.notEqual(paint[0],paint[1])
    assert.ok(paint.every((color,i)=>color===paint[i%2]))
  }
  for(let i=1;i<sites.length;i++){
    const [x,z]=sites[i-1].p,[u,v]=sites[i].p
    assert.ok(rods.some(([a,b,c,d,e,f])=>b>60&&b<70&&e>60&&e<70&&
      Math.hypot(a-x,c-z)<2&&Math.hypot(d-u,f-v)<2),'gallery stops short of next mast')
  }
  assert.ok(rods.length<700,'keep the distant silhouette under 8400 triangles')
})
