import {installGroundMaskReader} from './groundMask.mjs'
import {writeFile,mkdir} from 'node:fs/promises'
import assert from 'node:assert/strict'
import {withBrowser,openGame} from './harness.mjs'
import {metalurhiv22Beds} from '../src/gagarinYardsSector10Plan.ts'

const dir=process.argv[2]??'dist/gardens'
await withBrowser(async browser=>{
  const {page,errors}=await openGame(browser,{init:installGroundMaskReader,file:process.argv[3],viewport:{width:640,height:390},console:true,frames:4})
  const report=await page.evaluate(beds=>{
    const {district,world,renderer}=sim
    // b6b9ffe: surveyed Metalurhiv 22 tyre beds keep one rosette at LOD1 and sit
    // on the photographed apron (src/frontPlants.ts), so they are not soil gardens.
    const tyreBed=(x,z)=>beds.some(({p:[a,b],r})=>Math.hypot(x-a,z-b)<r)
    const failed=[],hard=[],rails=[0,0],returns=[0,0],roots=[0,0],distant=[]
    let pages=0
    for(const [key,c] of [...world.cells]){
      const {i,j}=c,fences=c.details.filter(d=>d.fenceType==='garden')
      if(!fences.length&&!c.gardens?.some(([x,z])=>world.near(x,z)===c))continue
      pages++
      district.update((i+.5)*128,(j+.5)*128,0,0)
      // Limit the live queue to the page under test. A second pass replaces
      // the medium meshes, so checking a stale batch cannot pass both levels.
      for(const lod of [1,0]){
        district.queue=[{i,j,lod,priority:0,architecture:lod}]
        district.load(Infinity)
        const tile=district.pages.get(key)
        if(tile?.lod!==lod){failed.push({i,j,lod});continue}
        const image=tile.ground.material.map.image,res=image.width/130
        let pixels
        const rods=[]
        tile.group.children[2].traverse(mesh=>{
          if(!mesh.isInstancedMesh)return
          const leaves=mesh.geometry.name==='garden-leaves'
          if(!leaves&&!fences.length)return
          const m=mesh.instanceMatrix.array
          for(let k=0;k<mesh.count;k++){
            const a=k*16,x=m[a+12],y=m[a+13],z=m[a+14]
            if(!leaves){rods.push([x,y,z]);continue}
            if(tyreBed(x,z))continue
            roots[lod]++
            if(lod)distant.push({i,j,x,z})
            // A root can extend 81 cm beyond its clump's owner. The one-metre
            // ground border lets us check it even when the next page is unloaded.
            if(x<128*i-1||x>=128*i+129||z<128*j-1||z>=128*j+129){
              failed.push({i,j,x,z})
              continue
            }
            pixels??=window.groundMaskPixels(image)
            const o=(Math.floor((z-128*j+1)*res)*image.width+Math.floor((x-128*i+1)*res))*4
            if(pixels[o+1]>42||pixels[o+2]>42)hard.push({x,z})
          }
        })
        for(const r of fences){
          const [[x,z],[u,v]]=r.p,n=Math.ceil(Math.hypot(x-u,z-v)/2.65)
          for(let s=0;s<n;s++){
            const a=x+(u-x)*s/n,b=z+(v-z)*s/n,p=a+(u-x)/n,q=b+(v-z)/n
            const cx=(a+p)*.5,cz=(b+q)*.5,cy=(world.height(a,b)+world.height(p,q))*.5+r.height-.023
            // 0284319 draws stick borders as sagging poles without a top rail
            // (src/barriers.ts, qa/stickBorders.spec.ts). Collision is still checked.
            if(!world.wall(cx,cz,.05)||r.material!=='stick'&&!rods.some(([x,y,z])=>Math.hypot(x-cx,y-cy,z-cz)<.002)){
              failed.push({id:r.id,s,lod})
            }
          }
          if(r.id.startsWith('return/'))returns[lod]++
          // f0b5d4b campus piers (src/institutionPlan.ts) share the garden fence type.
          else if(r.id.startsWith('garden/'))rails[lod]++
        }
      }
    }
    return {pages,rails,returns,roots,distant,hard,failed,lost:renderer.getContext().isContextLost()}
  },metalurhiv22Beds)
  await mkdir(dir,{recursive:true})
  await writeFile(dir+'/gardens.json',JSON.stringify({...report,errors},null,2))
  const {hard,failed,distant,...counts}=report
  console.log({...counts,hard:hard.length,failed:failed.length},distant,hard)
  assert.ok(counts.pages>0&&counts.roots[0]>0&&!counts.roots[1]&&!counts.lost)
  // The two measured sites keep 20 rails. b79b796 adds short returns at other approaches.
  assert.deepEqual(counts.rails,[20,20])
  assert.ok(counts.returns[0]>100&&counts.returns[0]===counts.returns[1])
  assert.deepEqual(failed,[])
  assert.deepEqual(hard,[])
  assert.deepEqual(errors,[])
})
