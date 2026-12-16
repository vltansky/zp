import {chromium} from 'playwright'
import {writeFile,mkdir} from 'node:fs/promises'
import {pathToFileURL} from 'node:url'
import assert from 'node:assert/strict'

const dir=process.argv[2]??'dist/gardens'
const game=pathToFileURL(process.argv[3]??'dist/Zaporizhzhia.html')
game.search='?qa&reference'
const browser=await chromium.launch({channel:'chrome',args:['--enable-unsafe-swiftshader']})
try{
  const page=await browser.newPage({viewport:{width:640,height:390}})
  const errors=[]
  page.on('pageerror',e=>errors.push(e.message))
  page.on('console',m=>{if(m.type()==='error')errors.push(m.text().slice(0,300))})
  await page.goto(game.href)
  await page.waitForFunction(()=>window.sim?.stats.frames>4)
  const report=await page.evaluate(()=>{
    const {district,world,renderer}=sim
    const failed=[],hard=[],rails=[0,0],roots=[0,0]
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
        const canvas=tile.ground.material.map.image,res=canvas.width/130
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
            roots[lod]++
            // A root can extend 81 cm beyond its clump's owner. The one-metre
            // ground border lets us check it even when the next page is unloaded.
            if(x<128*i-1||x>=128*i+129||z<128*j-1||z>=128*j+129){
              failed.push({i,j,x,z})
              continue
            }
            pixels??=canvas.getContext('2d').getImageData(0,0,canvas.width,canvas.height).data
            const o=(Math.floor((z-128*j+1)*res)*canvas.width+Math.floor((x-128*i+1)*res))*4
            if(pixels[o+1]>42||pixels[o+2]>42)hard.push({x,z})
          }
        })
        for(const r of fences){
          const [[x,z],[u,v]]=r.p,n=Math.ceil(Math.hypot(x-u,z-v)/2.65)
          for(let s=0;s<n;s++){
            const a=x+(u-x)*s/n,b=z+(v-z)*s/n,p=a+(u-x)/n,q=b+(v-z)/n
            const cx=(a+p)*.5,cz=(b+q)*.5,cy=(world.height(a,b)+world.height(p,q))*.5+r.height-.023
            if(!world.wall(cx,cz,.05)||!rods.some(([x,y,z])=>Math.hypot(x-cx,y-cy,z-cz)<.002)){
              failed.push({id:r.id,s,lod})
            }
          }
          rails[lod]++
        }
      }
    }
    return {pages,rails,roots,hard,failed,lost:renderer.getContext().isContextLost()}
  })
  await mkdir(dir,{recursive:true})
  await writeFile(dir+'/gardens.json',JSON.stringify({...report,errors},null,2))
  const {hard,failed,...counts}=report
  console.log({...counts,hard:hard.length,failed:failed.length})
  assert.ok(counts.pages>0&&counts.roots[0]>0&&!counts.roots[1]&&!counts.lost)
  assert.deepEqual(counts.rails,[20,20])
  assert.deepEqual(failed,[])
  assert.deepEqual(hard,[])
  assert.deepEqual(errors,[])
}finally{await browser.close()}
