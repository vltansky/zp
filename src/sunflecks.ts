import {winterShade} from './winterShade.ts'
import {winter} from './season.ts'
import * as T from 'three'
import {device} from './deviceProfile.ts'
import {leaves} from './foliage.ts'

// Sunflecks: spots of sunlight that slip through a tree crown and land in its
// shade. The real shadow map cannot show them: several layers of leaf cards
// overlap and the soft shadow filter fills the few gaps that remain. Each near
// crown instead gets one flat decal under its shadow. The decal adds light only
// where the sun shadow is dark (inverted shadow test), so it stays inside real
// tree shade and never brightens open, sunlit ground. Walls and cars are not
// covered. Moving the sun or the clock only changes uniforms.
const leafSet=new Set<T.Material>(leaves)
export const fleckLight={sun:{value:new T.Vector3(0,1,0)},strength:{value:0},clock:{value:0}}
const shade=winter?winterShade(fleckLight.sun,fleckLight.strength,leaves[2].map):undefined
const disc=new T.PlaneGeometry(2,2).rotateX(-Math.PI/2)
// Add colour only. The frame's alpha carries the water and asphalt flags
// that optics.ts reads, so the decal must leave it untouched. It is drawn with
// the solid things, after the ground and before the people: a flat spot drawn
// over them lights their shoes as if they were paving.
const material=new T.MeshLambertMaterial({transparent:false,blending:T.CustomBlending,
  blendSrc:T.OneFactor,blendDst:T.OneFactor,blendSrcAlpha:T.ZeroFactor,blendDstAlpha:T.OneFactor,depthWrite:false,fog:false,polygonOffset:true,polygonOffsetFactor:-3,polygonOffsetUnits:-3})
material.customProgramCacheKey=()=>'sunflecks'
material.userData.fleck=fleckLight
// Without a sun shadow map (lowest quality) the inverted test would light
// open ground, and at night there is nothing to add: skip the draws.
export function setFlecks(strength:number){
  fleckLight.strength.value=device.mobile?0:strength
  material.visible=!device.mobile&&strength>0
}
// Far projections only read from above. Suppress their page draws at street level.
export function aerialShade(height:number){
  if(shade)shade.visible=material.visible&&height>7
}
material.onBeforeCompile=s=>{
  Object.assign(s.uniforms,{fleckSun:fleckLight.sun,fleckStrength:fleckLight.strength,fleckClock:fleckLight.clock})
  const head='uniform vec3 fleckSun;\nvarying vec3 fleckWorld;\nvarying vec2 fleckRim;\n'
  s.vertexShader=head+s.vertexShader
    .replace('#include <project_vertex>',`
      vec3 fleckBase=(modelMatrix*vec4(instanceMatrix[3].xyz,1.)).xyz;
      // x: footprint radius, y: crown height; the spare entries carry the
      // ground slope, so the decal follows the terrain as a tilted plane.
      float fleckR=instanceMatrix[0].x,fleckH=instanceMatrix[1].y;
      vec2 slope=vec2(instanceMatrix[0].y,instanceMatrix[2].y);
      vec3 sunDir=normalize(fleckSun);
      float lift=max(sunDir.y,.22);
      vec2 az=normalize(sunDir.xz+vec2(1e-4)),side=vec2(-az.y,az.x);
      vec2 local=position.xz*fleckR;
      // The crown's shadow lands away from the sun and stretches along it.
      vec2 shape=az*dot(local,az)/lift+side*dot(local,side);
      vec2 at=fleckBase.xz-az*fleckH*length(sunDir.xz)/lift+shape;
      fleckWorld=vec3(at.x,fleckBase.y+dot(slope,at-fleckBase.xz),at.y);
      fleckRim=position.xz;
      vec4 mvPosition=viewMatrix*vec4(fleckWorld,1.);
      gl_Position=projectionMatrix*mvPosition;`)
    .replace('#include <worldpos_vertex>','vec4 worldPosition=vec4(fleckWorld,1.);')
  s.fragmentShader=head+`uniform float fleckStrength,fleckClock;
    vec2 fleckHash(vec2 p){
      p=vec2(dot(p,vec2(127.1,311.7)),dot(p,vec2(269.5,183.3)));
      return fract(sin(p)*43758.5453);
    }
    // One layer of sun images through leaf gaps: soft, ragged patches of mixed
    // size and brightness. Most cells stay empty, so spots never form a grid.
    float fleckLayer(vec2 q,float size,float fill){
      vec2 cell=floor(q),f=fract(q);
      float v=0.;
      for(int j=-1;j<=1;j++)for(int i=-1;i<=1;i++){
        vec2 o=vec2(float(i),float(j)),h=fleckHash(cell+o);
        if(h.x>fill)continue;
        vec2 r=o+.5+.4*sin(6.283*h+fleckClock*vec2(.31,.23))-f;
        float rad=size*(.35+.9*h.y);
        float b=.3+.7*fract(h.x*13.7+h.y*5.1);
        v=max(v,b*(1.-smoothstep(0.,rad,length(r))));
      }
      return v;
    }
    // Stretched along the sun's bearing, gathered in loose patches where the
    // crown is thin, and drifting slightly in the wind.
    float flecks(vec2 p){
      vec3 sunDir=normalize(fleckSun);
      vec2 az=normalize(sunDir.xz+vec2(1e-4)),side=vec2(-az.y,az.x);
      vec2 q=vec2(dot(p,az)*max(sunDir.y,.3),dot(p,side));
      q+=.08*vec2(sin(fleckClock*.9+p.x*.31),cos(fleckClock*.7+p.y*.27));
      // Leaves cut into every gap, so no spot keeps a clean round edge. Without
      // the bend the spots read as a pattern of polka dots on the road.
      vec2 bend=vec2(sin(q.y*9.1+q.x*3.7)+.6*sin(q.x*17.3-q.y*5.9),cos(q.x*8.3-q.y*4.3)+.6*cos(q.y*15.7+q.x*6.1));
      q+=.055*bend;
      float spots=max(.75*fleckLayer(q*2.3,.5,.5),.7*fleckLayer(q*4.7+17.,.46,.62));
      vec2 g=floor(p*.28),t=fract(p*.28);t=t*t*(3.-2.*t);
      float patchy=mix(mix(fleckHash(g).x,fleckHash(g+vec2(1.,0.)).x,t.x),mix(fleckHash(g+vec2(0.,1.)).x,fleckHash(g+1.).x,t.x),t.y);
      return spots*smoothstep(.3,.8,patchy);
    }
  `+s.fragmentShader
    .replace('#include <color_fragment>',`#include <color_fragment>
      float rim=1.-smoothstep(.62,1.,length(fleckRim));
      diffuseColor.rgb=vec3(.22,.19,.14)*flecks(fleckWorld.xz)*rim*fleckStrength;`)
    // Light only what the sun shadow hides: the inverted shadow test.
    .replace('#include <lights_fragment_begin>',T.ShaderChunk.lights_fragment_begin.replace('? getShadow( directionalShadowMap','? 1.0 - getShadow( directionalShadowMap'))
    .replace('#include <opaque_fragment>','outgoingLight=reflectedLight.directDiffuse;\n#include <opaque_fragment>')
}

type Stamp=[T.Matrix4,T.Color]
// One decal per crown, taken from the leaf cards a page already stamps.
// Low shrubs and hedges cast no flecks: their gaps are too close to the ground.
export function sunflecks(bins:Map<T.Material,Map<T.BufferGeometry,Stamp[]>>,ground:(x:number,z:number)=>number,lod=0){
  if(device.mobile||lod>0)return
  const crowns=new Map<string,[number,number,number,number,number]>()
  const col=new T.Vector3()
  for(const [m,types] of bins){
    if(!leafSet.has(m))continue
    for(const stamps of types.values())for(const [matrix] of stamps){
      const e=matrix.elements,x=e[12],y=e[13],z=e[14]
      const r=col.set(e[0],e[1],e[2]).length()*.5,span=col.set(e[4],e[5],e[6]).length()
      const gy=ground(x,z)
      if((winter?y-gy<1.9:y-span*.5-gy<1.6)||r<.8)continue
      const key=Math.round(x/2.5)+','+Math.round(z/2.5)
      const prev=crowns.get(key)
      const radius=winter?Math.min(r,(y-gy)*.85):r
      if(!prev||prev[3]<radius)crowns.set(key,[x,gy,z,radius,y-gy])
    }
  }
  if(!crowns.size)return
  const mesh=new T.InstancedMesh(disc,shade??material,crowns.size)
  const matrix=new T.Matrix4()
  let i=0,minX=Infinity,maxX=-Infinity,minY=Infinity,maxY=-Infinity,minZ=Infinity,maxZ=-Infinity
  for(const [x,gy,z,r,h] of crowns.values()){
    // Fit the ground plane across the reach of the crown's shadow.
    const d=Math.max(2,r+h*.8),grade=(a:number,b:number)=>Math.max(-.7,Math.min(.7,(a-b)/(2*d)))
    matrix.makeScale(r*1.3,h,r*1.3).setPosition(x,gy+.06,z)
    matrix.elements[1]=grade(ground(x+d,z),ground(x-d,z))
    matrix.elements[9]=grade(ground(x,z+d),ground(x,z-d))
    mesh.setMatrixAt(i++,matrix)
    // Include generous sun-projection margin so low-sun flecks never cull early.
    const reach=r*1.3+h*2.5
    if(x-reach<minX)minX=x-reach;if(x+reach>maxX)maxX=x+reach
    if(gy-4<minY)minY=gy-4;if(gy+4>maxY)maxY=gy+4
    if(z-reach<minZ)minZ=z-reach;if(z+reach>maxZ)maxZ=z+reach
  }
  const cx=(minX+maxX)*.5,cy=(minY+maxY)*.5,cz=(minZ+maxZ)*.5
  mesh.boundingSphere=new T.Sphere(new T.Vector3(cx,cy,cz),Math.hypot(maxX-cx,maxY-cy,maxZ-cz))
  if(shade){mesh.name='winter-shade';return mesh}
  mesh.receiveShadow=true
  mesh.castShadow=false
  mesh.renderOrder=.5
  mesh.name='sunflecks'
  // Cull distant pages (>128 m away) where dappled sidewalk spots collapse
  // below a pixel. Offset cancels out so modelMatrix stays identity.
  const range=new T.LOD()
  range.name='sunflecks'
  range.position.set(cx,cy,cz)
  mesh.position.set(-cx,-cy,-cz)
  range.addLevel(mesh,0)
  range.addLevel(new T.Object3D(),140,.08)
  return range
}
