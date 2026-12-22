import assert from 'node:assert/strict'
import {writeFile} from 'node:fs/promises'
import {withBrowser} from './harness.mjs'
import {mount} from './mount.mjs'
import {apartmentPane,occupied} from '../src/distantWindows.ts'

// Fixed facade without fog or exposure changes. From one pixel per bay
// to a long lens, test the real MeshStandardMaterial shader in Chromium.
await withBrowser(async browser=>{
  const {page,errors}=await mount(browser,`
    import * as T from 'three'
    import {DistantWindows,skyline,windowGlow} from './src/distantWindows.ts'
    const scene=new T.Scene(),camera=new T.OrthographicCamera(0,12,9,0,.1,20)
    camera.position.z=10
    const light=new T.AmbientLight()
    scene.add(light)
    const renderer=new T.WebGLRenderer()
    const geometry=new T.BufferGeometry(),grid=new DistantWindows()
    grid.wall(0,12,9,3,0,.5,0)
    geometry.setAttribute('position',new T.Float32BufferAttribute([0,0,0,12,0,0,12,9.22,0,0,9.22,0],3))
    geometry.setAttribute('windows',new T.BufferAttribute(grid.pack(4),4))
    geometry.setIndex([0,1,2,0,2,3])
    geometry.computeVertexNormals()
    scene.add(new T.Mesh(geometry,skyline(new T.MeshStandardMaterial({color:0xd3bf9f}))))
    window.render=(pitch,night)=>{
      light.intensity=night?0:Math.PI
      windowGlow.value=night?1.5:0
      renderer.setSize(12*pitch,9*pitch)
      renderer.render(scene,camera)
      const c=renderer.domElement,g=document.createElement('canvas').getContext('2d')
      g.canvas.width=c.width;g.canvas.height=c.height;g.drawImage(c,0,0)
      const pixels=g.getImageData(0,0,c.width,c.height).data
      const red=(x,y)=>pixels[4*(Math.floor(x*pitch)+(c.height-1-Math.floor(y*pitch))*c.width)]
      const centres=Array.from({length:108},(_,i)=>red(i%12+.4,Math.floor(i/12)+.585))
      return {centres,image:c.toDataURL(),upper:red(.4,.68),lower:red(.4,.45),bar:red(.5,.585)}
    }
  `)
  for(const pitch of [32,6,1]){
    for(const night of [false,true]){
      const {image,centres,upper,lower,bar}=await page.evaluate(([p,n])=>window.render(p,n),[pitch,night])
      if(process.argv[2])await writeFile(process.argv[2]+'-'+pitch+'-'+(night?'night':'day')+'.png',Buffer.from(image.split(',')[1],'base64'))
      if(pitch===1){
        assert.ok(Math.min(...centres)>0)
        assert.ok(Math.max(...centres)-Math.min(...centres)<=1,'subpixel bays must converge')
      }else if(!night&&pitch===32){
        assert.ok(upper>lower&&bar>upper,'the glazing should reflect brighter sky above and retain its mullion')
      }else if(night){
        for(const [i,r] of centres.entries()){
          const idx=apartmentPane(0,i%12,Math.floor(i/12))
          assert.equal(r>0,occupied.has(idx),'occupancy mismatch at bay '+i)
        }
      }
    }
  }
  assert.deepEqual(errors,[])
})
