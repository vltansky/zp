import * as T from 'three'
import {trackTexture} from './uploadOnce.ts'
import brickNormal from '../assets/masonry_brick_n.webp'
import brickRoughness from '../assets/masonry_brick_r.webp'
import plasterNormal from '../assets/masonry_plaster_n.webp'
import plasterRoughness from '../assets/masonry_plaster_r.webp'
import stoneRoughness from '../assets/masonry_stone_r.webp'

type MasonryKind = 'brick' | 'plaster' | 'stone'

const loader=new T.TextureLoader()
function repeat(src:string,placeholder?:string){
  const texture:T.Texture=trackTexture(loader.load(src))
  // Clones must have the final shader variant on the first frame. Until
  // decode finishes, a neutral texel prevents black highlights and relief.
  if(placeholder){
    const canvas=document.createElement('canvas')
    canvas.width=canvas.height=1
    const ctx=canvas.getContext('2d')!
    ctx.fillStyle=placeholder
    ctx.fillRect(0,0,1,1)
    texture.image=canvas
    texture.needsUpdate=true
  }
  texture.wrapS=texture.wrapT=T.RepeatWrapping
  texture.anisotropy=8
  return texture
}

// Baked by qa/facadeBake.mjs. The palette owns one shared relief for
// plaster and stone. Keep loading lazy so the geometry worker never
// creates images or textures when importing the masonry generator.
let grain:T.Texture|undefined
export function masonryMaterial(src:string,kind:MasonryKind){
  const map=repeat(src)
  map.colorSpace=T.SRGBColorSpace
  const brick=kind==='brick'
  const flat='rgb(128,128,255)'
  const normalMap=brick?repeat(brickNormal,flat):(grain??=repeat(plasterNormal,flat))
  const roughnessMap=repeat(brick?brickRoughness:kind==='stone'?stoneRoughness:plasterRoughness,'#fff')
  const scale=brick?.72:.34
  const material=new T.MeshStandardMaterial({map,normalMap,roughnessMap,vertexColors:true,
    roughness:brick?.84:.89,normalScale:new T.Vector2(scale,scale)})
  // Macro world-space patina breaks tiling on every brick, plaster and stone facade
  // without adding texture samplers or per-building program variants.
  material.customProgramCacheKey=()=>'masonry-patina'
  material.onBeforeCompile=s=>{
    s.vertexShader='varying vec3 vWallWorld;\n'+s.vertexShader.replace('#include <begin_vertex>',`
      #include <begin_vertex>
      vec4 wallWorldPos=vec4(transformed,1.);
      #ifdef USE_INSTANCING
        wallWorldPos=instanceMatrix*wallWorldPos;
      #endif
      vWallWorld=(modelMatrix*wallWorldPos).xyz;`)
    s.fragmentShader='varying vec3 vWallWorld;\n'+s.fragmentShader.replace('#include <color_fragment>',`
      #include <color_fragment>
      vec2 wMacro=vWallWorld.xz*.075+vec2(vWallWorld.y*.062);
      float patinaA=sin(wMacro.x*1.7+cos(wMacro.y*1.3+vWallWorld.y*.29));
      float patinaB=sin(wMacro.x*4.3-wMacro.y*3.1+sin(vWallWorld.y*.85));
      float macroVar=patinaA*.55+patinaB*.45;
      diffuseColor.rgb*=vec3(1.+.045*macroVar,1.+.038*macroVar,1.+.028*macroVar);
      // Subtle splash/soot gradient near street level and richer mineral variation.
      float plinthGrime=1.-smoothstep(0.,2.6,fract(vWallWorld.y*.035)*28.5);
      diffuseColor.rgb*=1.-.055*plinthGrime*(.5+.5*patinaB);`)
      .replace('#include <roughnessmap_fragment>',`
      #include <roughnessmap_fragment>
      float roughBreak=sin(vWallWorld.x*.23+vWallWorld.z*.19+vWallWorld.y*.41)*cos(vWallWorld.x*.11-vWallWorld.z*.29);
      roughnessFactor=clamp(roughnessFactor+.09*roughBreak-.04,0.36,0.98);`)
  }
  return material
}
