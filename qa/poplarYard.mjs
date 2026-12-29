import assert from 'node:assert/strict'
import {withBrowser} from './harness.mjs'
import {mount} from './mount.mjs'

// Exercise the real yard mask, flash and packed burn uniforms without loading
// the city. The unlit plane reads the same cell as the ground shader.
const scene=`
import * as T from 'three'
import {poplarFluff} from './src/poplarFluff.ts'
import {yardPages,ashes,ashOrigin,ashShader,yardPile} from './src/yardFluff.ts'
import {size} from './src/grid.ts'
import {terrainStep} from './src/lawnField.ts'
import {damp,rainfall} from './src/wetness.ts'
import {device} from './src/deviceProfile.ts'

const c={i:0,j:0,edges:[],details:[]},world={cells:new Map([[0,c]]),height:()=>0}
yardPages.set(c,{cover:new Uint8Array(((size+2)*2)**2).fill(240),quiet:new Uint8Array((size/terrainStep+1)**2).fill(255)})
const p={x:0,z:21.55,y:0,vertical:0,yaw:0,pitch:-Math.PI/4}
for(let x=6;x<size-6;x++){
  if(yardPile(world,x,20)&&yardPile(world,x+1,20)&&yardPile(world,x+.5,20)){p.x=x;break}
}
const eye=new T.Vector3(p.x,1.55,p.z),f=poplarFluff(world),sun=new T.Vector3(0,1,0)
const r=new T.WebGLRenderer({canvas:document.querySelector('canvas')})
r.setSize(128,128)
const camera=new T.PerspectiveCamera(60,1,.01,100)
camera.position.copy(eye);camera.lookAt(p.x,0,20)
const scene=new T.Scene();scene.add(f.group)
const frame=dt=>{f.frame(eye,p,[],dt,true,1,sun,128);r.render(scene,camera)}
const check=new T.ShaderMaterial({
  uniforms:{ashes,ashOrigin,hit:{value:new T.Vector2(p.x,20)}},
  vertexShader:'void main(){gl_Position=vec4(position,1.);}',
  fragmentShader:ashShader+'uniform vec2 hit; void main(){gl_FragColor=vec4(ashAt(ivec2(hit-ashOrigin.xy)),0.,0.,1.);}'
})
const plane=new T.Mesh(new T.PlaneGeometry(2,2),check)
plane.position.set(p.x,0,20)
frame(0)
const lit=f.ignite(p)
frame(.25)
const [ground,air,fire]=f.group.children
const count=fire.geometry.drawRange.count
r.render(plane,camera)
const gl=r.getContext(),pixel=new Uint8Array(4)
gl.readPixels(64,64,1,1,gl.RGBA,gl.UNSIGNED_BYTE,pixel)
for(let i=0;i<20;i++)frame(.05)
const burnt=[...ashes.value].map(n=>n.toString(16)).join('').replace(/0/g,'').length
damp.value=rainfall.value=1
frame(.1)
window.result={mobile:device.mobile,lit,count,burnt,red:pixel[0],wet:ground.material.opacity,
  air:air.visible,fire:fire.visible,err:gl.getError()}
`

await withBrowser(async browser=>{
  for(const mobile of [false,true]){
    const {page,errors}=await mount(browser,scene,{hasTouch:mobile,isMobile:mobile,
      query:'qa&season=summer'+(mobile?'&touch=1':''),viewport:{width:360,height:640}})
    const state=await page.evaluate(()=>window.result)
    assert.deepEqual(errors,[])
    assert.equal(state.mobile,mobile)
    assert.ok(state.lit&&state.count>0&&state.burnt>1)
    assert.equal(state.red,255)
    assert.ok(state.wet>0&&state.wet<1&&!state.air&&!state.fire)
    assert.equal(state.err,0)
    await page.close()
  }
})
