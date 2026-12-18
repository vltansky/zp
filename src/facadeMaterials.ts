import * as T from 'three'
import brickNormal from '../assets/masonry_brick_n.webp'
import brickRoughness from '../assets/masonry_brick_r.webp'
import plasterNormal from '../assets/masonry_plaster_n.webp'
import plasterRoughness from '../assets/masonry_plaster_r.webp'
import stoneRoughness from '../assets/masonry_stone_r.webp'

type MasonryKind = 'brick' | 'plaster' | 'stone'

const loader=new T.TextureLoader()
function repeat(src:string,placeholder?:string){
  const texture:T.Texture=loader.load(src)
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
  const scale=brick?.55:.24
  return new T.MeshStandardMaterial({map,normalMap,roughnessMap,vertexColors:true,
    roughness:brick?.86:.92,normalScale:new T.Vector2(scale,scale)})
}
