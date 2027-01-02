import * as T from 'three'
import {bodyOf,rimOf,rimPaint,tintOf} from './tuning.ts'
import {finishBodyShader} from './bodyFinish.ts'

// The player, nearby cars and showroom share the original materials. Only
// customized surfaces get a variant, bounded by the catalogue per material.
const originals=new WeakMap<T.Material,T.MeshStandardMaterial>()
// A driver's pane becomes transparent in the cockpit. Other cars cloned
// from it must go back to the exterior source before applying their own tint.
const cabins=new WeakMap<T.Material,{owner:T.Object3D;outside:T.MeshStandardMaterial}>()
export function registerPane(owner:T.Object3D,inside:T.Material,outside:T.MeshStandardMaterial){
  cabins.set(inside,{owner,outside})
}
export function exterior(owner:T.Object3D,material:T.MeshStandardMaterial){
  const pane=cabins.get(material)
  return pane&&pane.owner!==owner?pane.outside:material
}
const variants=new WeakMap<T.Material,Map<number,T.MeshStandardMaterial>>()
const bodyVariants=new WeakMap<T.Material,Map<number,T.MeshStandardMaterial>>()
export const untuned=<M extends T.Material>(material:M)=>(originals.get(material) as M|undefined)??material
export function bodyMaterial(base:T.MeshStandardMaterial,code:number){
  const body=bodyOf(code)
  if(!body)return base
  let options=bodyVariants.get(base)
  if(!options)bodyVariants.set(base,options=new Map())
  let copy=options.get(body)
  if(copy)return copy
  copy=base.clone()
  copy.defines={...base.defines}
  options.set(body,copy)
  originals.set(copy,base)
  // All hood, stripe and carbon styles share one shader program and differ by uniform.
  copy.customProgramCacheKey=()=>base.customProgramCacheKey()+'|body-2'
  copy.onBeforeCompile=(shader,renderer)=>{
    base.onBeforeCompile(shader,renderer)
    finishBodyShader(shader,body)
  }
  return copy
}
export function tunedMaterial(base:T.MeshStandardMaterial,wheel:boolean,code:number){
  const finish=wheel?rimOf(code):tintOf(code)
  if(!finish)return base
  const key=wheel?finish+4:finish
  let options=variants.get(base)
  if(!options)variants.set(base,options=new Map())
  let copy=options.get(key)
  if(copy)return copy
  copy=base.clone()
  // Three resets built-in material defines on clone. The original finish
  // reads the clearcoat fields and fails to compile without USE_CLEARCOAT.
  copy.defines={...base.defines}
  options.set(key,copy)
  originals.set(copy,base)
  // Preserve the original sky, occlusion and wheel shaders. Each family
  // shares one program across all shades, including instanced street cars.
  copy.customProgramCacheKey=()=>base.customProgramCacheKey()+(wheel?'|rim':'|film')
  copy.onBeforeCompile=(shader,renderer)=>{
    base.onBeforeCompile(shader,renderer)
    if(wheel){
      shader.uniforms.rimColour={value:new T.Color(rimPaint[finish])}
      // Procedural tyres have high roughness. The Nexia uses a textured
      // wheel and its own rubber mask, with the same roughness distinction.
      shader.uniforms.vipPolish={value:finish>=5?.8:.36}
      shader.fragmentShader='uniform float vipPolish;uniform vec3 rimColour;\n'+shader.fragmentShader.replace('#include <lights_physical_fragment>',`
        if(roughnessFactor<.77){
          diffuseColor.rgb=rimColour;
          metalnessFactor=vipPolish;
          roughnessFactor=mix(.35,.15,step(.6,vipPolish));
        }
        #include <lights_physical_fragment>
      `)
    }else{
      shader.uniforms.windowFilm={value:[1,.72,.44,.19][finish]}
      shader.fragmentShader='uniform float windowFilm;\n'+shader.fragmentShader.replace('#include <opaque_fragment>',`
        if(opacity>=.2){
          outgoingLight*=windowFilm;
          diffuseColor.a=mix(diffuseColor.a,1.,1.-windowFilm);
        }
        #include <opaque_fragment>
      `)
    }
  }
  return copy
}
