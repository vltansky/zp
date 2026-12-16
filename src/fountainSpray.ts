import * as T from 'three'
import {random} from './geography.ts'
import {time} from './surface.ts'

// One shared clock drives a ballistic plume. Seed the drops once so all
// camera views and LOD changes see the same water without CPU uploads.
export function fountainSpray(x:number,y:number,z:number){
  const rnd=random(Math.round(x*100))
  const start=[],velocity=[]
  for(let i=0;i<2330;i++){
    const angle=rnd()*2*Math.PI,spread=rnd()**2
    const speed=.056+.49*spread
    start.push(.13*(rnd()-.5),.31,.13*(rnd()-.5))
    velocity.push(Math.cos(angle)*speed,4.5+.66*rnd()-.66*spread,Math.sin(angle)*speed,rnd())
  }
  const geometry=new T.BufferGeometry()
  geometry.setAttribute('position',new T.Float32BufferAttribute(start,3))
  geometry.setAttribute('launch',new T.Float32BufferAttribute(velocity,4))
  geometry.boundingSphere=new T.Sphere(new T.Vector3(0,.85,0),1.25)
  const material=new T.PointsMaterial({size:.064,color:0xe6f6ff,opacity:.48,transparent:true,depthWrite:false})
  material.onBeforeCompile=shader=>{
    shader.uniforms.t=time
    shader.vertexShader='uniform float t; attribute vec4 launch;\n'+shader.vertexShader.replace('#include <begin_vertex>',`
      float flight=(launch.y+sqrt(launch.y*launch.y+5.9))/9.81;
      float age=flight*fract(t/flight+launch.w);
      vec3 transformed=position+age*launch.xyz;
      transformed.y-=4.905*age*age;
    `)
    shader.fragmentShader=shader.fragmentShader.replace('#include <opaque_fragment>',`
      diffuseColor.a*=1.-smoothstep(.17,.5,length(gl_PointCoord-.5));
      #include <opaque_fragment>
    `)
  }
  const jet=new T.Points(geometry,material)
  jet.position.set(x,y,z)
  return jet
}
