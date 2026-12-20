import {waterFilaments} from './waterFilaments.ts'
import * as T from 'three'
import {random} from './geography.ts'
import {time,waterWaves} from './surface.ts'
import {nightPower} from './lampGlow.ts'
import {splashRings} from './fountainWater.ts'
import {pulsing,upright,type Jet} from './sprayPlan.ts'

// Every basin owns a single cloud. The shared shader advances it on the
// scene clock so a distant spray requires no per-frame CPU position updates.
const spray=new T.PointsMaterial({size:.081,color:0xe6f6ff,opacity:.68,transparent:true,depthWrite:false})
spray.onBeforeCompile=shader=>{
  shader.uniforms.t=time
  shader.vertexShader='uniform float t; attribute vec4 launch; attribute float duration; attribute vec2 pulse;\n'+shader.vertexShader.replace('#include <begin_vertex>',`
    float flight=duration;
    float age=flight*fract(t/flight+launch.w);
    vec3 transformed=position+age*launch.xyz;
    // Free columns breathe with the pump; the landing time is unchanged.
    transformed.y=position.y+(1.+pulse.x*sin(1.3*t+pulse.y))*(age*launch.y-4.905*age*age);
  `)
  shader.fragmentShader=shader.fragmentShader.replace('#include <opaque_fragment>',`
    diffuseColor.a*=1.-smoothstep(.17,.5,length(gl_PointCoord-.5));
    #include <opaque_fragment>
  `)
}

// The Poliak ring is fine mist over a low cluster. Keep the larger
// droplets of the park outlets independent of this material and size.
const mist=spray.clone()
mist.size=.048
mist.opacity=.59
mist.onBeforeCompile=(shader,renderer)=>{
  spray.onBeforeCompile(shader,renderer)
  // Scattered mist vanishes when a subpixel point is rounded down.
  // Keep the minimum footprint confined to the two distant square plumes.
  shader.vertexShader=shader.vertexShader.replace('#include <logdepthbuf_vertex>',`
    gl_PointSize=max(gl_PointSize,1.42);
    #include <logdepthbuf_vertex>
  `)
}

// Arcs keep a continuous stream when `streams` is set. Every spray gets
// splash rings where its jets meet the water.
export function fountainSpray(x:number,y:number,z:number,jets:Jet[]=[upright(0,0,.31,1.65,2330)],yaw=0,fine=false,streams=fine){
  const rnd=random(Math.round(x*100))
  const start=[],velocity=[],durations=[],pulse=[]
  let radius=0
  for(const [k,j] of jets.entries()){
    const swell=j.surge??(pulsing(j)?.07:0)
    // Three computes bounds from launch positions alone. Include the
    // complete flight and spray width so the plume survives edge-on views.
    radius=Math.max(radius,Math.hypot(Math.abs(j.x)+Math.abs(j.dx),j.crest*(1+swell),Math.abs(j.z)+Math.abs(j.dz))+j.spread+.22)
    for(let i=0;i<j.count;i++){
      const angle=rnd()*2*Math.PI,spread=rnd()**2
      const vy=Math.sqrt(19.62*(j.crest-j.height))*(.91+.09*rnd()-.13*spread)
      const flight=(vy+Math.sqrt(vy*vy+19.62*(j.height-(j.floor??0))))/9.81
      durations.push(flight)
      const d=j.spread*spread
      start.push(j.x+.095*(rnd()-.5),j.height,j.z+.095*(rnd()-.5))
      velocity.push((j.dx+d*Math.cos(angle))/flight,vy,(j.dz+d*Math.sin(angle))/flight,rnd())
      pulse.push(swell,j.surge?Math.PI*k:2.39*k)
    }
  }
  const geometry=new T.BufferGeometry()
  geometry.setAttribute('duration',new T.Float32BufferAttribute(durations,1))
  geometry.setAttribute('position',new T.Float32BufferAttribute(start,3))
  geometry.setAttribute('launch',new T.Float32BufferAttribute(velocity,4))
  geometry.setAttribute('pulse',new T.Float32BufferAttribute(pulse,2))
  geometry.boundingSphere=new T.Sphere(new T.Vector3(),radius)
  const jet=new T.Points(geometry,fine?mist:spray)
  jet.position.set(x,y,z)
  jet.rotation.y=yaw
  if(streams)jet.add(waterFilaments(jets))
  jet.add(splashRings(jets))
  return jet
}

// Only horizontal water plates use this shader. Stone spheres share
// the glossy finish but must never inherit moving surface normals.
// Opaque, so the tiled floor seen through the water is painted in: the
// grid and caustics shift with the same waves that bend the reflection,
// and fade as Fresnel reflection takes over at grazing angles.
export const poolSurface=new T.MeshStandardMaterial({roughness:.21,metalness:.14})
poolSurface.onBeforeCompile=shader=>{
  shader.uniforms.waveClock=time
  shader.uniforms.poolNight=nightPower
  shader.uniforms.poolWave={value:waterWaves}
  shader.vertexShader='varying vec2 poolXZ;\n'+shader.vertexShader.replace('#include <begin_vertex>',`
    #include <begin_vertex>
    poolXZ=(instanceMatrix*vec4(transformed,1.)).xz;
  `)
  shader.fragmentShader='varying vec2 poolXZ; uniform sampler2D poolWave; uniform float waveClock,poolNight; float poolLight;\n'+shader.fragmentShader.replace('#include <normal_fragment_maps>',`
    #include <normal_fragment_maps>
    vec2 a=texture2D(poolWave,poolXZ/8.+vec2(.021,-.023)*waveClock).rg;
    vec2 b=texture2D(poolWave,poolXZ.yx/5.-vec2(.017,.015)*waveClock).rg;
    vec2 c=texture2D(poolWave,poolXZ/2.3+vec2(-.05,.043)*waveClock).rg;
    vec2 agitation=(a+b-1.)*.47+(c-.5)*.22;
    normal=normalize(normal+mat3(viewMatrix)*vec3(agitation.x,0.,agitation.y));
    vec2 floorXZ=poolXZ+agitation*.32;
    vec2 tile=abs(fract(floorXZ/.6)-.5);
    float grout=smoothstep(.455,.49,max(tile.x,tile.y));
    poolLight=pow(clamp(1.-3.2*abs(a.r-b.g+.5*(c.r-.5)),0.,1.),5.);
    float facing=clamp(dot(normal,normalize(vViewPosition)),0.,1.);
    float fresnel=.02+.98*pow(1.-facing,5.);
    vec3 bed=diffuseColor.rgb*(1.-.32*grout)+vec3(.42,.5,.45)*poolLight;
    diffuseColor.rgb=mix(bed*(.91+min(length(agitation)*1.6,.55)),diffuseColor.rgb*.55,fresnel);
  `).replace('#include <emissivemap_fragment>',`
    #include <emissivemap_fragment>
    // Underwater floods after dusk; the caustic web shows on the bed.
    totalEmissiveRadiance+=poolNight*vec3(.05,.22,.3)*(.45+1.4*poolLight);
  `)
}
