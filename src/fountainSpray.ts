import {winter} from './season.ts'
import {poolMirror} from './poolMirror.ts'
import {waterFilaments} from './waterFilaments.ts'
import * as T from 'three'
import {random} from './geography.ts'
import {time,waterWaves} from './surface.ts'
import {rainfall} from './wetness.ts'
import {nightPower} from './lampGlow.ts'
import {splashRings} from './fountainWater.ts'
import {pulsing,upright,type Jet} from './sprayPlan.ts'

// Every basin owns a single cloud. The shared shader advances it on the
// scene clock so a distant spray requires no per-frame CPU position updates.
const spray=new T.PointsMaterial({size:.049,color:0xe6f6ff,opacity:.58,transparent:true,depthWrite:false})
spray.customProgramCacheKey=()=>'fountain-spray'
spray.onBeforeCompile=shader=>{
  shader.uniforms.sprayNight=nightPower
  shader.uniforms.t=time
  shader.uniforms.rainfall=rainfall
  shader.vertexShader='uniform float t,sprayNight; varying vec3 sprayTint; attribute vec4 launch; attribute float duration; attribute vec2 pulse; varying vec3 drop;\n'+shader.vertexShader.replace('#include <begin_vertex>',`
    float flight=duration;
    float age=flight*fract(t/flight+launch.w);
    vec3 transformed=position+age*launch.xyz;
    float surge=4.905*pulse.x*sin(1.3*t+pulse.y);
    // Free columns breathe with the pump; the landing time is unchanged.
    transformed.y+=age*(surge*(flight-age)-4.905*age);
  `).replace('#include <logdepthbuf_vertex>',`
    // Light from the basin reaches the foot of a jet more than its crest.
    // Use the moving height so falling droplets regain the colour at impact.
    float lift=smoothstep(.15,3.8,transformed.y);
    sprayTint=mix(vec3(1.),mix(vec3(.24,.74,1.42),vec3(.16,.23,.34),lift),sprayNight);
    // Project the instantaneous velocity so falling drops elongate
    // along their flight, while drops at the apex stay round.
    vec3 v=mat3(modelViewMatrix)*vec3(launch.x,launch.y-9.81*age+surge*(flight-2.*age),launch.z);
    vec2 motion=v.xy+mvPosition.xy*v.z/max(.1,-mvPosition.z);
    float speed=length(motion);
    float stretch=smoothstep(1.,8.,speed)*smoothstep(1.,4.,gl_PointSize);
    drop=vec3(speed>.001?motion/speed:vec2(0.,1.),stretch);
    float diameter=mix(.48,1.15,fract(launch.w*79.));
    gl_PointSize=clamp(gl_PointSize*diameter*(1.+.82*stretch),1.,14.);
    #include <logdepthbuf_vertex>
  `)
  shader.fragmentShader='uniform float rainfall; varying vec3 sprayTint; varying vec3 drop;\n'+shader.fragmentShader.replace('#include <opaque_fragment>',`
    vec2 q=(gl_PointCoord-.5)*vec2(1.,-1.);
    float side=dot(q,vec2(-drop.y,drop.x));
    float r=length(vec2(side*(1.+2.25*drop.z),dot(q,drop.xy)));
    diffuseColor.a*=1.-smoothstep(.18,.48,r);
    diffuseColor.rgb*=sprayTint*(.81+.53*(1.-smoothstep(.03,.21,abs(side+.07))));
    // Without the sun the drops only carry the grey of the cloud.
    diffuseColor*=mix(vec4(1.),vec4(.62,.6,.58,.72),min(1.,rainfall));
    #include <opaque_fragment>
  `)
}

// The Poliak ring is fine mist over a low cluster. Keep the larger
// droplets of the park outlets independent of this material and size.
const mist=spray.clone()
mist.size=.048
mist.opacity=.59
mist.customProgramCacheKey=()=>spray.customProgramCacheKey()+'|mist'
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
    const arc=streams&&!pulsing(j)
    const swell=j.surge??(pulsing(j)?.07:0)
    // Keep the core of an arc against its filament. The more widely
    // scattered drops lose height as the stream breaks up.
    const nozzle=arc?.032:.095
    // Three computes bounds from launch positions alone. Include the
    // complete flight and spray width so the plume survives edge-on views.
    radius=Math.max(radius,Math.hypot(Math.abs(j.x)+Math.abs(j.dx),j.crest*(1+swell),Math.abs(j.z)+Math.abs(j.dz))+j.spread+.22)
    for(let i=0;i<j.count;i++){
      const angle=rnd()*2*Math.PI,spread=rnd()**2
      const loss=arc?.012*rnd()+.085*spread:.09*rnd()+.13*spread
      const vy=Math.sqrt(19.62*(j.crest-j.height))*(1.-loss)
      const flight=(vy+Math.sqrt(vy*vy+19.62*(j.height-(j.floor??0))))/9.81
      durations.push(flight)
      const d=j.spread*spread
      start.push(j.x+nozzle*(rnd()-.5),j.height,j.z+nozzle*(rnd()-.5))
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
  if(streams||jets.some(j=>pulsing(j)&&j.crest-j.height>=.8))jet.add(waterFilaments(jets,streams))
  jet.add(splashRings(jets))
  // No fountain runs in the frost.
  if(winter)jet.visible=false
  return jet
}

// Only horizontal water plates use this shader. Stone spheres share
// the glossy finish but must never inherit moving surface normals.
// Opaque, so the tiled floor seen through the water is painted in: the
// grid and caustics shift with the same waves that bend the reflection,
// and fade as Fresnel reflection takes over at grazing angles.
// Drained winter basins use the ordinary snow program. A no-op hook with
// its own key compiles a second copy of the same shader on the avenue.
export const poolSurface=new T.MeshStandardMaterial({roughness:winter?.9:.115,metalness:0})
if(!winter)poolSurface.customProgramCacheKey=()=>'pool-surface'
if(!winter)poolSurface.onBeforeCompile=shader=>{
  Object.assign(shader.uniforms,poolMirror)
  shader.uniforms.waveClock=time
  shader.uniforms.poolNight=nightPower
  shader.uniforms.poolWave={value:waterWaves}
  const coordinates='varying vec3 poolPoint; varying vec4 poolClip;\n'
  shader.vertexShader=coordinates+shader.vertexShader.replace('#include <project_vertex>',`
    #include <project_vertex>
    poolPoint=(modelMatrix*instanceMatrix*vec4(transformed,1.)).xyz;
    poolClip=gl_Position;
  `)
  shader.fragmentShader=coordinates+`
    uniform sampler2D poolWave,basinImage;
    uniform vec4 basinPlane;
    uniform float waveClock,poolNight;
    float poolLight;
  `+shader.fragmentShader.replace('#include <normal_fragment_maps>',`
    vec2 poolXZ=poolPoint.xz;
    #include <normal_fragment_maps>
    vec2 a=texture2D(poolWave,poolXZ/8.+vec2(.021,-.023)*waveClock).rg;
    vec2 b=texture2D(poolWave,poolXZ.yx/5.-vec2(.017,.015)*waveClock).rg;
    vec2 c=texture2D(poolWave,poolXZ/2.3+vec2(-.05,.043)*waveClock).rg;
    vec2 agitation=(a+b-1.)*.41+(c-.5)*.17;
    normal=normalize(normal+mat3(viewMatrix)*vec3(agitation.x,0.,agitation.y));
    // Refract the eye ray through a shallow layer. The tiles stay
    // anchored in world space as the viewer walks around the rim.
    vec3 viewRay=normalize(vViewPosition);
    vec3 through=refract(-viewRay,normal,.75)*mat3(viewMatrix);
    vec2 floorXZ=poolXZ+.32*through.xz/max(.45,-through.y);
    vec2 tile=abs(fract(floorXZ/.6)-.5);
    float detail=1.-smoothstep(.035,.22,max(length(dFdx(poolXZ)),length(dFdy(poolXZ))));
    float grout=mix(.10,smoothstep(.455,.49,max(tile.x,tile.y)),detail);
    // Compare the area of a patch before and after refraction.
    // Compression focuses sunlight. Limit the gain at folds and fade
    // the pattern out once a pixel covers several wavelets.
    // Measure across 5 cm in the pool, independent of screen resolution.
    // Screen derivatives here would light whole 2x2 pixel blocks together.
    vec2 lens=floorXZ/5.4+vec2(.012,-.019)*waveClock+.019*(c.yx-.5);
    vec2 stepX=vec2(.05/5.4,0.);
    vec2 center=texture2D(poolWave,lens).rg;
    vec2 dx=texture2D(poolWave,lens+stepX).rg-center;
    vec2 dz=texture2D(poolWave,lens+stepX.yx).rg-center;
    float area=abs(determinant(mat2(1.)+2.25*mat2(dx,dz)));
    poolLight=detail*(1.-smoothstep(.19,.96,area));
    float facing=clamp(dot(normal,viewRay),0.,1.);
    float fresnel=.02+.98*pow(1.-facing,5.);
    vec3 bed=diffuseColor.rgb*vec3(.58,.72,.80)*(1.-.18*grout);
    diffuseColor.rgb=(bed+vec3(.075,.14,.125)*poolLight)*(1.-.7*fresnel);
  `).replace('#include <opaque_fragment>',`
    // Distort the local mirror in screen space. Empty texels retain
    // the standard material's sky and the refracted bed below it.
    float range=distance(poolPoint.xz,basinPlane.xz);
    if(range<basinPlane.w&&abs(poolPoint.y-basinPlane.y)<.025){
      vec2 uv=poolClip.xy/poolClip.w*.5+.5;
      vec2 tilt=(mat3(viewMatrix)*vec3(agitation.x,0.,agitation.y)).xy;
      uv+=tilt*.095+vec2(0.,dot(agitation,(viewRay*mat3(viewMatrix)).xz)*.16);
      vec4 mirror=texture2D(basinImage,uv);
      float fade=1.-smoothstep(20.,32.,distance(cameraPosition,basinPlane.xyz)-basinPlane.w);
      float weight=fade*(.28+.65*fresnel);
      outgoingLight=outgoingLight*(1.-weight*mirror.a)+mirror.rgb*weight;
    }
    #include <opaque_fragment>
  `).replace('#include <emissivemap_fragment>',`
    #include <emissivemap_fragment>
    // Underwater floods after dusk; the caustic web shows on the bed.
    totalEmissiveRadiance+=poolNight*vec3(.05,.22,.3)*(.45+1.4*poolLight);
  `)
}
