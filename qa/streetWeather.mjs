import assert from 'node:assert/strict'
import {withBrowser} from './harness.mjs'
import {mount} from './mount.mjs'

await withBrowser(async browser=>{
  const {page,errors}=await mount(browser,`
    import * as T from 'three'
    import {fogLight,puddleMotion} from './src/streetWeather.ts'
    import {glassMotion,beginGlass,glassCar,trafficGlass} from './src/trafficGlass.ts'
    import {cockpits,buildDash,dashParts} from './src/cabinDash.ts'
    const r=new T.WebGLRenderer()
    r.setSize(6,1)
    const scene=new T.Scene(),cam=new T.OrthographicCamera(-1,1,1,-1,0,2)
    const test=new T.ShaderMaterial({
      uniforms:trafficGlass,
      vertexShader:'void main(){gl_Position=vec4(position.xy,0.,1.);}',
      fragmentShader:'uniform mat4 eyeWorld;'+glassMotion+fogLight+puddleMotion+
      'void main(){'+
      'vec3 axis=vec3(0.,0.,1.);float x=gl_FragCoord.x;'+
      'float v=x<3.?lightPath(vec3(0.,0.,-2.),axis,x<1.?1.:x<2.?4.:22.,axis)*.1:'+
      'x<4.?length(wheelWake(vec3(1.08,0.,-2.12))):'+
      'x<5.?length(wheelWake(vec3(1.08,3.,-2.12))):'+
      'lightPath(vec3(6.,0.,-2.),axis,22.,axis);gl_FragColor=vec4(v,0.,0.,1.);}'
    })
    scene.add(new T.Mesh(new T.PlaneGeometry(2,2),test))
    window.check=()=>{
      beginGlass(true,.5)
      glassCar(5,0,0,0,0,1,new T.Color(),false,12)
      r.render(scene,cam)
      const gl=r.getContext(),bytes=new Uint8Array(24)
      gl.readPixels(0,0,6,1,gl.RGBA,gl.UNSIGNED_BYTE,bytes)
      const mirrors=cockpits.map(c=>{
        const parts=dashParts({},c),{group}=buildDash(c,parts)
        const glass=group.children.filter(o=>o.material===parts.mirror)
        parts.dispose()
        return glass.map(o=>o.geometry.attributes.position.count)
      })
      return {pixels:Array.from(bytes.filter((_,i)=>i%4===0)),mirrors}
    }
  `,{css:false})
  const {pixels,mirrors}=await page.evaluate(()=>window.check())
  console.log({pixels,mirrors})
  const [blocked,partial,full,wake,bridge,outside]=pixels
  assert.equal(blocked,0)
  assert.ok(full>partial&&partial>0)
  assert.ok(wake>0)
  assert.equal(bridge,0)
  assert.equal(outside,0)
  // Rectangular pairs, and two round lenses on the ZAZ-965.
  assert.deepEqual(mirrors,[[18],[18],[18],[18],[18],[150],[18]])
  assert.deepEqual(errors,[])
})
