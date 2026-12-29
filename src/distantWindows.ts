import type {MeshStandardMaterial} from 'three'

export const occupied=new Set([2,4,6,9,11])
export const windowGlow={value:0}

// Match the shader below. A linear step of 713 per bay and 89 per
// floor advances both by five modulo twelve, lighting whole diagonals.
// Mix the two coordinates before selecting one of the twelve atlas cells.
export function apartmentPane(seed:number,bay:number,floor:number){
  const point=bay+257*floor+65537*(seed%12)
  const mixed=Math.imul(point,0x9e3779b1)
  return ((mixed^(mixed>>>16))>>>0)%12
}

type Grid=[first:number,bays:number,bottom:number,top:number,width:number,seed:number]
export class DistantWindows{
  private grids:Grid[]=[]
  wall(first:number,bays:number,levels:number,rise:number,base:number,width:number,seed:number){
    this.grids.push([first,bays,base/rise,levels+.66/rise,width,seed%12])
  }
  pack(count:number){
    const data=new Float32Array(count*4)
    // Face.panel writes bottom left first. Leave the foundation and all
    // other quads in this batch at zero width to suppress their windows.
    for(const [first,n,a,b,w,s] of this.grids){
      data.set([0,a,w,s,n,a,w,s,n,b,w,s,0,b,w,s],first*4)
    }
    return data
  }
}

// Paint a bay by storey grid from vGrid after the lighting normal is known.
// The overhead map shares it with the street's distant facades.
export const windowGrid=`
vec2 span=max(fwidth(vGrid.xy),vec2(.00001));
if(vGrid.z>0.){
  vec2 cell=floor(vGrid.xy);
  vec2 delta=abs(fract(vGrid.xy)-vec2(.5,.585));
  vec2 size=vec2(vGrid.z,.51);
  vec2 cover=clamp((.5*(size+span)-delta)/span,vec2(0.),min(size/span,vec2(1.)));
  // Above one bay per pixel converge to the area average to avoid shimmer.
  cover=mix(cover,size,smoothstep(vec2(.45),vec2(1.),span));
  float pane=cover.x*cover.y;
  // Keep lit rooms aligned with apartmentPane across page changes.
  uint point=uint(cell.x)+257u*uint(cell.y)+65537u*uint(vGrid.w+.5);
  uint hash=point*0x9e3779b1u;
  hash^=hash>>16u;
  float idx=float(hash%12u);
  float lit=(${[...occupied].map(i=>'idx=='+i+'.').join('||')})?1.:0.;
  float fade=smoothstep(.45,1.,max(span.x,span.y));
  lit=mix(lit,5./12.,fade);
  // A darker reveal, brighter sill and centre mullion use the same
  // pixel footprint as the opening. Let their average replace the
  // small detail before it shimmers in motion.
  vec2 offset=fract(vGrid.xy)-vec2(.5,.585);
  float detail=1.-smoothstep(.13,.51,max(span.x,span.y));
  float bar=clamp((.013+.5*span.x-delta.x)/span.x,0.,min(1.,.026/span.x));
  float sill=1.-smoothstep(-.243-.5*span.y,-.202+.5*span.y,offset.y);
  float frame=mix(.09,max(bar,sill),detail);
  float sky=clamp(.5+offset.y*1.96,0.,1.);
  float tone=mix(float((hash>>8u)&255u)/255.,.5,fade);
  vec3 glass=mix(vec3(.041,.061,.072),vec3(.135,.199,.26),mix(.5,sky,detail));
  glass*=(.64+.72*tone)*(1.-.51*detail*smoothstep(.73,1.,sky));
  // The same mix as in the street (src/windowDressing.ts): dark rooms, drawn
  // curtains, blinds at any height. Blend to its mean as the bays merge.
  uint roomBits=(hash^(hash>>13u))*0x85ebca6bu;
  roomBits^=roomBits>>15u;
  vec3 habit=vec3((uvec3(roomBits)>>uvec3(3u,11u,19u))&uvec3(255u))/255.;
  float aside=abs(offset.x)/max(.05,vGrid.z);
  float cloth=habit.x<.36?0.:habit.x>.86?1.:smoothstep(-.06,.06,aside-.56+habit.x*.38);
  cloth=max(cloth,step(.82,habit.y)*smoothstep(-.05,.05,offset.y+habit.z*.4-.2));
  vec3 linen=mix(vec3(.34,.31,.26),vec3(.28,.31,.33),habit.z);
  if(habit.y<.1)linen=mix(vec3(.24,.1,.07),vec3(.13,.18,.14),step(.5,habit.z));
  glass=mix(glass*mix(1.,mix(.35,1.3,habit.y*habit.y),detail),linen*(1.-.5*smoothstep(.75,1.,sky)),mix(.3,cloth*.85,detail)*.8);
  glass=mix(glass,vec3(.105,.125,.135),fade);
  glass=mix(glass,vec3(.46,.421,.36),frame);
  // Facade joints and dirt follow stacks of openings. Use the bay index
  // without the floor so adjacent rows share the same repair history.
  uint stack=(uint(cell.x)+uint(vGrid.w+.5)*31u)*0x85ebca6bu;
  float age=float((stack^(stack>>13u))&255u)/255.;
  float lintel=smoothstep(.16,.26,offset.y);
  float jamb=smoothstep(.29,.5,aside);
  float under=1.-smoothstep(.24,.43,-offset.y);
  float drip=under*step(offset.y,-.22)*(1.-smoothstep(.34,.63,aside));
  float strip=1.-smoothstep(.26,.51,delta.x);
  diffuseColor.rgb*=1.+detail*(strip*(age-.5)*.32-drip*(.24+.24*age));
  glass*=1.-detail*(.31*jamb+.29*lintel);
  diffuseColor.rgb=mix(diffuseColor.rgb,glass,pane);
  roughnessFactor=mix(roughnessFactor,.32+.42*frame,pane);
  vec3 glow=mix(vec3(.25,.078,.018),vec3(.54,.23,.083),tone);
  // Energy savers beside tungsten, and rooms with only a lamp on. The average
  // of a far block keeps its warm tone.
  float kind=float((hash>>16u)&255u)/255.;
  vec3 bulb=(kind<.17?vec3(.62,1.2,4.6):kind<.36?vec3(.85,1.1,2.4):vec3(1.))*(.35+1.1*tone*tone);
  glow*=mix(bulb,vec3(1.),fade);
  totalEmissiveRadiance+=glow*pane*(1.-frame)*lit*windowGlow;
}
`

const variants=new WeakMap<MeshStandardMaterial,MeshStandardMaterial>()
export function skyline(source:MeshStandardMaterial){
  const cached=variants.get(source)
  if(cached)return cached
  // The palette lives across page eviction. Borrow its maps and porch
  // lighting once per material, without allocating a texture per wall.
  const material=source.clone()
  // Skyline facades render past 300 m where metre-scale normal relief is sub-pixel.
  // Dropping normalMap also removes tangent-frame derivatives from the fragment shader.
  material.normalMap=null
  variants.set(source,material)
  material.customProgramCacheKey=()=>source.customProgramCacheKey()+'-skyline'
  material.onBeforeCompile=(s,r)=>{
    source.onBeforeCompile(s,r)
    s.uniforms.windowGlow=windowGlow
    s.vertexShader='attribute vec4 windows; varying vec4 vGrid;\n'+s.vertexShader.replace(
      '#include <begin_vertex>','#include <begin_vertex>\n vGrid=windows;')
    s.fragmentShader='varying vec4 vGrid; uniform float windowGlow;\n'+s.fragmentShader.replace(
      '#include <normal_fragment_maps>',`
      #include <normal_fragment_maps>
      ${windowGrid}`)
  }
  return material
}
