import assert from 'node:assert/strict'
import {writeFile} from 'node:fs/promises'
import {withBrowser} from './harness.mjs'
import {mount} from './mount.mjs'

// Probe all displays without exterior reflections. The last mip used by
// windowLight covers sixteen source texels, even on a narrow end pane.
await withBrowser(async browser=>{
  const source=`
    import * as T from 'three'
    import {shopAtlas} from './src/shopAtlas.ts'
    import {device} from './src/deviceProfile.ts'
    import {displayColumns,displayScale,shopProjection} from './src/shopGlass.ts'
    import {interiors} from './src/retail.ts'
    const renderer=new T.WebGLRenderer()
    renderer.capabilities.maxTextureSize=Math.min(renderer.capabilities.maxTextureSize,device.textureSize)
    renderer.setSize(displayColumns*320,640)
    const scene=new T.Scene()
    const material=new T.ShaderMaterial({
      uniforms:{shopRooms:{value:shopAtlas()},probe:{value:false}},
      vertexShader:'varying vec2 point;void main(){point=uv;gl_Position=vec4(position.xy,0.,1.);}',
      fragmentShader:shopProjection+\`
        uniform bool probe;
        varying vec2 point;
        void main(){
          vec2 grid=point*vec2(displayColumns,4.);
          float index=floor(grid.x)+(3.-floor(grid.y))*displayColumns;
          vec2 pane=fract(grid);
          vec3 eye=vec3((.73-pane.x)*5.,(.56-pane.y)*2.5,2.);
          // Scan both edges straight on, then aim at the centre of
          // each return wall in the next row of the probe.
          if(probe)eye=pane.y>.5?vec3(0.,0.,1.):vec3(pane.x>.5?-1.25:1.25,0.,1.17);
          vec2 code=vec2(2.+50.+256.*25.,index)+pane;
          gl_FragColor=vec4(throughShop(code,eye,vec3(0.,0.,1.),probe?4.:0.),1.);
          #include <colorspace_fragment>
        }\`
    })
    scene.add(new T.Mesh(new T.PlaneGeometry(2,2),material))
    window.draw=probe=>{
      if(probe){
        // Mobile releases each source canvas on upload. Give the marker
        // pass its own texture so it follows the same lifecycle.
        material.uniforms.shopRooms.value.dispose()
        const atlas=shopAtlas()
        material.uniforms.shopRooms.value=atlas
        // Handhelds upload raw pixels. Paint the same markers at the texture's native scale.
        const canvas=atlas.isDataTexture?document.createElement('canvas'):atlas.image
        canvas.width=atlas.image.width
        canvas.height=atlas.image.height
        const g=canvas.getContext('2d')
        g.scale(displayScale,displayScale)
        g.clearRect(0,0,g.canvas.width,g.canvas.height)
        interiors.forEach((_,i)=>{
          g.fillStyle=i%2?'red':'blue'
          g.fillRect(i%displayColumns*512,Math.floor(i/displayColumns)*256,512,256)
          g.fillStyle='lime'
          g.fillRect(i%displayColumns*512+210,Math.floor(i/displayColumns)*256,80,256)
        })
        if(atlas.isDataTexture)atlas.image.data.set(g.getImageData(0,0,canvas.width,canvas.height).data)
        atlas.needsUpdate=true
        material.uniforms.probe.value=true
      }
      renderer.render(scene,new T.Camera())
      const c=renderer.domElement
      if(!probe)return c.toDataURL()
      const g=document.createElement('canvas').getContext('2d')
      g.canvas.width=c.width;g.canvas.height=c.height
      g.drawImage(c,0,0)
      return interiors.map((kind,i)=>{
        const x=i%displayColumns*320,y=Math.floor(i/displayColumns)*160
        const at=(dx,dy)=>[...g.getImageData(x+dx,y+dy,1,1).data]
        return {kind,edges:[at(0,60),at(319,60)],sides:[at(80,100),at(240,100)],door:at(160,60)}
      })
    }
  `
  for(const query of ['mobile=0','mobile=1','mobile=1&graphics=low']){
    const {page,errors}=await mount(browser,source,{query:'qa&'+query,hasTouch:query!=='mobile=0'})
    const image=await page.evaluate(()=>window.draw(false))
    if(query==='mobile=0'&&process.argv[2])await writeFile(process.argv[2],Buffer.from(image.split(',')[1],'base64'))
    const displays=await page.evaluate(()=>window.draw(true))
    assert.deepEqual(errors,[])
    for(const [i,{kind,edges,sides,door}] of displays.entries()){
      assert.ok(door[1]>110,kind+' missing rear door')
      for(const rgb of sides)assert.ok(rgb[1]<3&&rgb[i%2?0:2]>70,kind+' door repeated on side wall')
      for(const rgb of edges){
        assert.ok(rgb[i%2?0:2]>110&&rgb[i%2?2:0]<3,`${kind} outside its atlas cell: ${rgb}`)
      }
    }
    console.log(query,displays.length,'shop interiors checked at both edges')
    await page.close()
  }
})
