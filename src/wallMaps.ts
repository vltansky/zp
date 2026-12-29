import type {WallCache} from './wallCache.ts'
import {skyLighting} from './skyLighting.ts'
import {bounceShader} from './bounceLight.ts'
import {bondShader} from './bondShader.ts'
import * as T from 'three'
import type {Facades} from './wallShade.ts'

export function wallMaps(atlas:Facades,cache?:WallCache){
  const packed=atlas.pack(cache)
  if(!packed)return
  const {data,weather,width,height,coordinates}=packed
  // Three reads occlusion only from red. Green tracks the state of the
  // surface independently, so dirt remains visible in direct sunlight.
  // The worker transfers this independent RG copy. Cached planar channels
  // stay local so a transfer never detaches data used by the next page.
  const pixels=new Uint8Array(2*data.length)
  for(let i=0;i<data.length;i++){
    pixels[2*i]=data[i]
    pixels[2*i+1]=weather[i]
  }
  return {texture:wallTexture(pixels,width,height),coordinates}
}

export function wallTexture(pixels:Uint8Array,width:number,height:number){
  const texture=new T.DataTexture(pixels,width,height,T.RGFormat)
  texture.channel=1
  texture.minFilter=texture.magFilter=T.LinearFilter
  texture.needsUpdate=true
  return texture
}
export type {WallCache}
export type WallMaps=ReturnType<typeof wallMaps>

export function shaded(source:T.MeshStandardMaterial,texture:T.DataTexture,joints=false){
  const material=source.clone()
  // Three does not copy shader callbacks when cloning a material. The
  // custom limewash and weathered paint shader must survive paging.
  // Share one program across bonded and unbonded walls via a uniform toggle.
  material.customProgramCacheKey=()=>source.customProgramCacheKey()+'-rain'
  material.onBeforeCompile=(s,renderer)=>{
    source.onBeforeCompile(s,renderer)
    bondShader(s)
    s.uniforms.wallBondEnabled={value:joints?1:0}
    s.vertexShader='uniform float wallBondEnabled;\n'+s.vertexShader.replace(
      'vBond=bond;','vBond=wallBondEnabled>.5?bond:vec4(0.);')
    s.fragmentShader='uniform float wallBondEnabled;\n'+s.fragmentShader.replace(
      'wallBond(diffuseColor.rgb,roughnessFactor,normal,length(vViewPosition));',
      'if(wallBondEnabled>.5)wallBond(diffuseColor.rgb,roughnessFactor,normal,length(vViewPosition));')
    skyLighting(s)
    bounceShader(s)
    s.fragmentShader=s.fragmentShader.replace('#include <roughnessmap_fragment>',`
      #include <roughnessmap_fragment>
      float stain=1.-texture2D(aoMap,vAoMapUv).g;
      if(stain>.004){
        float soilMod=1.045;
        if(dot(vViewPosition,vViewPosition)<36100.){
          float flow=texture2D(map,vMapUv*vec2(6.3,.44)).g;
          float pore=texture2D(map,vMapUv*1.56).r;
          float nearSoil=1.-smoothstep(140.,190.,length(vViewPosition));
          soilMod=mix(1.045,1.24-.39*flow+.22*(.5-pore),nearSoil);
        }
        // At full strength the runoff read as soot beside the 2016 panoramas.
        float soil=.72*clamp(stain*soilMod,0.,1.);
        diffuseColor.rgb*=mix(vec3(1.),vec3(.24,.28,.34),soil);
        roughnessFactor=mix(roughnessFactor,.95,soil*.67);
      }
    `)
  }
  material.aoMap=texture
  material.userData.wallShade=true
  if(!source.normalMap)material.onBeforeRender=()=>{
    // The terrain can stream before the asynchronous masonry maps finish.
    if(!source.normalMap)return
    material.normalMap=source.normalMap
    material.roughnessMap=source.roughnessMap
    material.needsUpdate=true
    material.onBeforeRender=()=>{}
  }
  return material
}
