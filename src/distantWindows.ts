import type {MeshStandardMaterial} from 'three'

export const occupied=new Set([2,4,6,9,11])
export const windowGlow={value:0}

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

const variants=new WeakMap<MeshStandardMaterial,MeshStandardMaterial>()
export function skyline(source:MeshStandardMaterial){
  const cached=variants.get(source)
  if(cached)return cached
  // The palette lives across page eviction. Borrow its maps and porch
  // lighting once per material, without allocating a texture per wall.
  const material=source.clone()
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
      vec2 span=max(fwidth(vGrid.xy),vec2(.00001));
      if(vGrid.z>0.){
        vec2 cell=floor(vGrid.xy);
        vec2 delta=abs(fract(vGrid.xy)-vec2(.5,.585));
        vec2 size=vec2(vGrid.z,.51);
        vec2 cover=clamp((.5*(size+span)-delta)/span,vec2(0.),min(size/span,vec2(1.)));
        // Above one bay per pixel converge to the area average to avoid shimmer.
        cover=mix(cover,size,smoothstep(vec2(.45),vec2(1.),span));
        float pane=cover.x*cover.y;
        // Same atlas sequence as opening(): 713 and 89 both reduce to 5.
        float idx=mod(floor(vGrid.w+.5)+5.*(cell.x+cell.y),12.);
        float lit=(${[...occupied].map(i=>'idx=='+i+'.').join('||')})?1.:0.;
        float fade=smoothstep(.45,1.,max(span.x,span.y));
        lit=mix(lit,5./12.,fade);
        vec3 glass=vec3(.072,.103,.125)+.024*mix(mod(idx,4.),1.5,fade);
        diffuseColor.rgb=mix(diffuseColor.rgb,glass,pane);
        roughnessFactor=mix(roughnessFactor,.32,pane);
        totalEmissiveRadiance+=vec3(.36,.133,.039)*pane*lit*windowGlow;
      }
    `)
  }
  return material
}
