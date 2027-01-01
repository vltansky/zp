import * as T from 'three'
import {lightBody} from './bounceLight.ts'
import {overFlecks,scanCloth,type ClothMeans} from './scanCloth.ts'
import {eyesAt} from './scanFace.ts'
import {blink} from './portrait.ts'
import {ownSnow} from './snowCover.ts'
import {outfitOf} from './wardrobe.ts'

// Players wear the scanned people of the street. Sam stays underneath with his
// skeleton, which every pose and every thing in the hand goes by, and is drawn
// himself until the scans arrive. One draw and 9 thousand triangles replace 27
// draws and 130 thousand.
const scanUnit=1/8000
type ScanLook={female:boolean;rare:boolean;dyed:boolean;grey:boolean;trousers:boolean;hat:boolean}
type Scan={kind:number;geometry:T.BufferGeometry;material:T.MeshStandardMaterial;look:ScanLook}
const label='Player scan'
export const costumePiece='Costume piece'
let stock:Scan[]=[],self='Player'

// Filled by realPeople.ts once the season's file is in.
export function stockScans(scans:Omit<Scan,'kind'>[]){
  stock=scans.map((scan,kind)=>({...scan,kind,geometry:bare(scan.geometry)})).filter(({look})=>!look.female&&!look.rare)
}
// The crowd's buffers without its per-person ones. It lives as long as they do:
// disposing it would take them from the street.
function bare({attributes,index}:T.BufferGeometry){
  const g=new T.BufferGeometry()
  for(const key of ['position','normal','uv','skinIndex','skinWeight'])g.setAttribute(key,attributes[key])
  return g.setIndex(index)
}
/** The name the relay gave this player, so that they see what the others see. */
export function nameSelf(name:string){if(name)self=name}
export const ownName=()=>self
export const scansReady=()=>stock.length>0

/** FNV-1a: the same person for everybody who reads this name. */
export function seedOf(name:string){
  let h=0x811c9dc5
  for(let i=0;i<name.length;i++)h=Math.imul(h^name.charCodeAt(i),0x01000193)
  return h>>>0
}
const scanOf=(seed:number)=>stock[(Math.imul(seed^(seed>>>15),0x2c1b3c6d)>>>0)%stock.length]
/** Place of a player's body in the kinds of realPeople.ts, for a stand-in of the crowd. */
export const scanKind=(seed:number)=>scanOf(seed).kind
const dye=(c?:T.Color)=>new T.Vector4(c?.r??0,c?.g??0,c?.b??0,c?1:0)

function suit(scan:Scan,seed:number,skeleton:T.Skeleton){
  const {geometry,material,look}=scan,{shirt,hair,legs}=outfitOf(look,seed)
  const m=ownSnow(new T.MeshStandardMaterial({map:material.map,roughness:material.roughness,side:T.DoubleSide}))
  m.name=label
  const dyes={shirtDye:dye(shirt),hairDye:dye(hair),legsDye:dye(legs)}
  const living=new T.Vector3()
  const snowed=m.onBeforeCompile
  m.customProgramCacheKey=()=>'player-scan'
  m.onBeforeCompile=(s,r)=>{snowed.call(m,s,r);scanCloth(s,material.userData as ClothMeans,dyes,living)}
  lightBody(m)
  const mesh=new T.SkinnedMesh(geometry,m)
  mesh.name=label
  // Positions are stored as whole eighths of a millimetre.
  mesh.scale.setScalar(scanUnit)
  mesh.bind(skeleton,new T.Matrix4().makeScale(scanUnit,scanUnit,scanUnit))
  // Whoever poses the body leaves the gladness of it there.
  mesh.onBeforeRender=()=>{
    const t=performance.now()/1000
    living.set(blink(seed,t),eyesAt(seed,t),mesh.parent?.userData.glad??0)
  }
  mesh.castShadow=mesh.receiveShadow=true
  mesh.renderOrder=overFlecks
  // A dancer's legs leave the bounds of the standing body.
  mesh.boundingSphere=new T.Sphere(new T.Vector3(0,.95/scanUnit,0),1.7/scanUnit)
  return mesh
}

/** Takes the scan and the costume of this player off a clone of their body. */
export function undress(body:T.Object3D){
  body.getObjectByName(label)?.removeFromParent()
  body.traverse(o=>{
    if(o.userData.underScan){o.visible=true;delete o.userData.underScan}
    else if(o.name===costumePiece)o.visible=false
  })
}
/** Dresses Sam's body as the person of this name. Nothing before the scans are in. */
export function wearScan(body:T.Object3D,name:string){
  if(!stock.length)return
  const parts:T.SkinnedMesh[]=[]
  body.traverse(o=>{if(o instanceof T.SkinnedMesh&&o.visible)parts.push(o)})
  const seed=seedOf(name),mesh=suit(scanOf(seed),seed,parts[0].skeleton)
  for(const part of parts){part.visible=false;part.userData.underScan=true}
  body.add(mesh)
  return {mesh,remove(){
    mesh.removeFromParent()
    mesh.material.dispose()
    for(const part of parts){part.visible=true;delete part.userData.underScan}
  }}
}
let sample:T.SkinnedMesh|undefined
/** Something to link the shader with before the first player comes near. */
export function scanSample(body:T.Object3D){
  if(sample||!stock.length)return sample
  let skeleton:T.Skeleton|undefined
  body.traverse(o=>{if(o instanceof T.SkinnedMesh)skeleton??=o.skeleton})
  return sample=suit(stock[0],0,skeleton!)
}
