import assert from 'node:assert/strict'
import {withBrowser} from './harness.mjs'
import {mount} from './mount.mjs'
import {waterOverlapEnd} from '../src/riverWater.ts'

// Adjacent white and black strips measure surviving contrast independently
// of the sky colour. Keep the two strips at identical world distances.
await withBrowser(async browser=>{
  const {page,errors}=await mount(browser,`
    import * as T from 'three'
    import {riverWater} from './src/riverWater.ts'
    const renderer=new T.WebGLRenderer()
    const target=new T.WebGLRenderTarget(2,1)
    const uniforms={daylight:{value:1},cloud:{value:0},distanceMetres:{value:0}}
    const material=new T.ShaderMaterial({
      uniforms,
      vertexShader:'void main(){gl_Position=vec4(position.xy,0.,1.);}',
      fragmentShader:riverWater+\`
      uniform float daylight,cloud,distanceMetres;
      void main(){
        vec3 strip=vec3(step(1.,gl_FragCoord.x));
        gl_FragColor=vec4(aerialVeil(strip,vec3(.5),daylight,cloud,distanceMetres),1.);
      }\`
    })
    const scene=new T.Scene(),camera=new T.Camera()
    scene.add(new T.Mesh(new T.PlaneGeometry(2,2),material))
    renderer.setRenderTarget(target)
    window.read=(metres,day,cloud)=>{
      uniforms.daylight.value=day
      uniforms.cloud.value=cloud
      uniforms.distanceMetres.value=metres
      renderer.render(scene,camera)
      const row=new Uint8Array(8)
      renderer.readRenderTargetPixels(target,0,0,2,1,row)
      return [row[0],row[1],row[2],row[4]-row[0]]
    }
  `)
  const distances=[0,waterOverlapEnd,waterOverlapEnd+1,500,1000,1700,2500,3500,4390]
  const [clear,cloud,night]=await page.evaluate(list=>[[1,0],[1,1],[0,0]].map(([day,wet])=>
    list.map(d=>window.read(d,day,wet))),distances)
  assert.deepEqual(errors,[])
  for(const rows of [clear,cloud,night]){
    for(const [i,[red,green,blue,contrast]] of rows.entries()){
      const d=distances[i]
      if(rows===night||d<=waterOverlapEnd){
        const opacity=1-Math.exp(-.000235*d)
        for(const [c,tint] of [.86,.84,.8].entries())assert.ok(Math.abs(rows[i][c]-255*.5*opacity*tint)<1)
      }
      if(i)assert.ok(contrast<=rows[i-1][3]+1)
      if(d>=1700&&rows!==night)assert.ok(blue>green&&green>red)
    }
    rows[1].forEach((c,i)=>assert.ok(Math.abs(c-rows[2][i])<=1))
  }
  const transmittance=rows=>rows.at(-1)[3]/rows[0][3]
  assert.ok(transmittance(cloud)<transmittance(clear)&&transmittance(cloud)>.18)
  assert.ok(transmittance(clear)>.27&&transmittance(clear)<.34)
  console.log('Contrast at 4390 m',{clear:transmittance(clear),overcast:transmittance(cloud)})
})
