import {withBrowser,openGame,settle} from './harness.mjs'
import {readFileSync,writeFileSync} from 'node:fs'
import assert from 'node:assert/strict'

// Only inspect architecture passed to the main camera. The distant
// BatchedMesh and shadow passes have separate visibility rules.
async function inspect(){
  const {stats,district,world,cam}=sim
  const collected=new Map(),restore=[]
  for(const [key,page] of district.pages){
    const clock=world.cells.get(key)?.buildings.some(b=>b.id===92417267)
    // District.assemble puts the building group immediately after terrain.
    page.group.children[1].traverse(o=>{
      if(!o.isMesh||o.isBatchedMesh)return
      const original=o.onBeforeRender
      restore.push(()=>{o.onBeforeRender=original})
      o.onBeforeRender=function(renderer,scene,camera,g,...rest){
        original.call(this,renderer,scene,camera,g,...rest)
        if(camera!==cam||collected.has(o))return
        const view=camera.projectionMatrix.clone().multiply(camera.matrixWorldInverse)
        // Only single-sided front faces can safely exclude triangles facing away.
        const eye=camera.isPerspectiveCamera&&rest[0]?.side===0&&o.matrixWorld.determinant()>0
          ?o.worldToLocal(camera.getWorldPosition(camera.position.clone())):undefined
        collected.set(o,{key,clock,eye,geometry:g,range:{...g.drawRange},m:view.multiply(o.matrixWorld).elements})
      }
    })
  }
  // A complete frame must occur between registration and disposal.
  // Restore before scanning the arrays so a bad sample cannot leak hooks.
  try{await new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)))}
  finally{restore.forEach(r=>r())}
  let total=0,outside=0,local=0,localOutside=0,box=0,localBox=0
  let skipped=0,localSkipped=0
  for(const {clock,eye,geometry:g,range,m} of collected.values()){
    const pos=g.attributes.position,ix=g.index.array
    const mask=new Uint8Array(pos.count)
    function bits(x,y,z){
      const a=x*m[0]+y*m[4]+z*m[8]+m[12],b=x*m[1]+y*m[5]+z*m[9]+m[13]
      const c=x*m[2]+y*m[6]+z*m[10]+m[14],w=x*m[3]+y*m[7]+z*m[11]+m[15]
      return (a< -w?1:0)|(a>w?2:0)|(b< -w?4:0)|(b>w?8:0)|(c< -w?16:0)|(c>w?32:0)
    }
    for(let i=0;i<pos.count;i++)mask[i]=bits(pos.getX(i),pos.getY(i),pos.getZ(i))
    const a=eye?.clone(),b=eye?.clone(),c=eye?.clone(),ray=eye?.clone()
    let count=0
    // All three vertices must lie beyond the same plane. This is a
    // lower bound, since occlusion and back-face culling are ignored.
    for(let j=0;j<ix.length;j+=3){
      const rejected=mask[ix[j]]&mask[ix[j+1]]&mask[ix[j+2]]
      if(rejected)count++
      // The real draw range is transient. Compare its exclusions against
      // the original index buffer, independent of the runtime grouping.
      if(j<range.start||j>=range.start+range.count){
        if(!rejected){
          if(!eye)throw Error('unclipped triangle skipped at index '+j)
          a.fromBufferAttribute(pos,ix[j])
          b.fromBufferAttribute(pos,ix[j+1])
          c.fromBufferAttribute(pos,ix[j+2])
          const facing=b.sub(a).cross(c.sub(a)).dot(ray.copy(eye).sub(a))
          if(!(facing<=0))throw Error('visible triangle skipped at index '+j)
        }
        skipped++
        if(clock)localSkipped++
      }
    }
    total+=ix.length/3;outside+=count
    if(clock){local+=ix.length/3;localOutside+=count}
    if(!g.boundingBox)g.computeBoundingBox()
    const {min,max}=g.boundingBox
    let planes=63
    for(const x of [min.x,max.x])for(const y of [min.y,max.y])for(const z of [min.z,max.z])planes&=bits(x,y,z)
    if(planes){
      if(count!==ix.length/3)throw Error('bounds do not enclose all clipped triangles')
      box+=count
      if(clock)localBox+=count
    }
  }
  return {total,outside,local,localOutside,box,localBox,skipped,localSkipped,tri:stats.triangles}
}

const [file,output='dist/frustum.json',views]=process.argv.slice(2)
const defaults=new Set(['dumkaWest','clock171','second','home','side190','arches222Side','april'])
const cameras=JSON.parse(readFileSync(views??'qa/clockWingViews.json')).filter(c=>views||defaults.has(c.id))
assert.ok(cameras.length)
const report=[]
await withBrowser(async browser=>{
  const {page:p,errors}=await openGame(browser,{file,viewport:{width:1120,height:680},frames:3})
  for(const c of cameras){
    const height=c.viewportHeight??680
    if(p.viewportSize().height!==height)await p.setViewportSize({width:1120,height})
    await p.evaluate(c=>{
      const {sky,city,jump}=sim
      sky.weather=c.weather??'Clear';sky.quality=c.quality??1;sky.hour=c.hour??14;sky.set()
      jump({...city.places[0],p:[c.x,c.z],target:[c.x+Math.sin(c.yaw),c.z-Math.cos(c.yaw)]},c)
    },c)
    await settle(p,{frames:8})
    const result=await p.evaluate(inspect)
    assert.ok(result.total>0&&result.box<=result.outside&&result.outside<=result.total,c.id)
    report.push({id:c.id,...result})
  }
  console.table(report)
  assert.deepEqual(errors,[])
  writeFileSync(output,JSON.stringify(report,null,2))
})
