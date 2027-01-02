import {onMetalurhivBed} from './places/terrain/metalurhivCut.ts'
import {poplarGrove} from './khortytsia/molodniaga.ts'
import * as T from 'three'
import {owners} from './damageParts.ts'
import {up,type Batch,type Blocker} from './streetBatch.ts'
import {random,limed,type Cell,type World} from './geography.ts'
import {crownPlanes,Species} from './treeSurvey.ts'
import {encodeSpecies,shootLeaves,unifiedBackedCard,unifiedCanopyCard,unifiedLeaves} from './foliage.ts'
import {encodeShoots} from './shootCode.ts'
import {wood} from './canopy.ts'
import {limbBark} from './limbBark.ts'
import {rootSoil} from './rootSoil.ts'
import {spruceTips} from './squareSpruce.ts'
import {columnSprays,crownSprays,crownWood,crownStem,overheadColumn,overheadSprays} from './crownGeometry.ts'
import {flaredTrunk,lime,limeBand,limeColor} from './rootFlare.ts'

function birchTexture(){
  const canvas=document.createElement('canvas')
  canvas.width=64;canvas.height=128
  const g=canvas.getContext('2d')!,rand=random(33279)
  g.fillStyle='#dbd5c5';g.fillRect(0,0,64,128)
  for(let i=0;i<42;i++){
    const width=2+rand()*18,height=1+rand()*2
    g.fillStyle=i%4===0?'#59524b':'#9a9184'
    g.fillRect(rand()*64,rand()*128,width,height)
  }
  const map=new T.CanvasTexture(canvas)
  map.colorSpace=T.SRGBColorSpace
  return new T.MeshLambertMaterial({map})
}
const birchBark=birchTexture()

type Tree={
  x:number;y:number;z:number;h:number;a:number;clearance:number;column:number
  diameter?:number;scenery:boolean;species:number;tint:T.Color;width:number;spread:number
  stem?:{dx:number;dz:number;circumference:number}
}

export function stampTree(batch:Batch,w:World,blocks:Blocker[],lod:number,tree:Tree){
  const {x,y,z,h,a,column,diameter,scenery,species,tint,spread}=tree
  if(onMetalurhivBed(w,x,z))return
  let {width,clearance}=tree
  const shore=diameter&&!column&&!scenery&&species!==Species.fir&&species!==Species.poplar&&h>5&&w.near(x,z).areas.some(p=>p.woodedShore)
  // Lean from the root towards open water. The base remains the collision
  // anchor in the near mesh and in the coarser silhouette.
  let dx=0,dz=0
  if(tree.stem){
    dx=tree.stem.dx;dz=tree.stem.dz
  }else if(shore){
    dx=Number(w.wet(x+23,z))-Number(w.wet(x-23,z))
    dz=Number(w.wet(x,z+23))-Number(w.wet(x,z-23))
    const lean=(.09+.25*Math.sin(a*5)**2)/Math.max(1,Math.hypot(dx,dz))
    dx*=lean;dz*=lean
    if(dx||dz){
      width=Math.max(width,h*(.91+.28*Math.sin(a*6)**2))
      clearance=Math.max(clearance,Math.min(3.4,h*.26))
    }
  }
  const near=lod===0,narrow=species===Species.poplar,crown=h-clearance
  const solid=near&&!scenery&&(h>4||diameter&&h===4)
  const trunk=h*.35+clearance*.79
  const birch=species===Species.birch,girth=tree.stem?tree.stem.circumference/Math.PI:(birch?.021:.03)*h
  const young=lod<2&&!scenery&&h>=4&&h<=5.5&&girth<=.17&&!column
  const start=blocks.length
  if(solid||young)batch.beginProp?.('tree',x,y,z)
  if(solid){
    const q=new T.Quaternion().setFromAxisAngle(up,a)
    if(dx||dz)q.premultiply(new T.Quaternion().setFromUnitVectors(up,new T.Vector3(dx,1,dz).normalize()))
    // Poplars and slim white birches keep one straight stem in the crown.
    batch.stamp(column||species===4||narrow||birch?flaredTrunk:crownStem,birch?birchBark:wood,x+dx*trunk*.44,y+trunk*.44,z+dz*trunk*.44,girth,trunk*Math.sqrt(1+dx*dx+dz*dz),girth,
      q,birch?0xffffff:0xf2ead8)
    if(!dx&&!dz&&!birch&&!column&&species!==4&&limed(w,x,z))batch.stamp(limeBand(trunk),lime,x,y+trunk*.44,z,.03*h,trunk,.03*h,q,limeColor)
    blocks.push([x,z,tree.stem?girth*.5:h*.014])
    rootSoil(batch,w.height,x,z,tree.stem?girth:h*.03,a)
    batch.shadow(x,y,z,h*.19)
  }else if(dx||dz){
    const q=new T.Quaternion().setFromUnitVectors(up,new T.Vector3(dx,1,dz).normalize())
    batch.stamp(flaredTrunk,wood,x+dx*trunk*.44,y+trunk*.44,z+dz*trunk*.44,girth,trunk*Math.sqrt(1+dx*dx+dz*dz),girth,q,0xc8b399)
  }else{
    // Subpixel stems in distant pages share the existing street furniture batch.
    batch.block(x,y+trunk*.44,z,h*.021,trunk,h*.021,birch?0xb0a58f:0x48382a,a)
  }
  const cx=x+dx*trunk*.86,cz=z+dz*trunk*.86
  const detailed=near&&h>=4
  const card=detailed?unifiedBackedCard:unifiedCanopyCard
  const planes=crownPlanes(species,near)
  for(let i=0;i<planes.length;i++){
    const q=new T.Quaternion().setFromAxisAngle(up,a+planes[i])
    // The measured leader fixes the top. Stagger secondary broadleaf tips
    // without moving the fork or changing the envelope of conifers.
    const span=i===0||species===4||narrow||column?crown:crown*(1-(1-spread)*(i===1?.4:.85))
    // The baked poplar occupies just 16% of its map. Width here is
    // already the measured column diameter, including in distant tiles.
    const diameter=i?width*spread:width
    if(i===2&&detailed&&species===Species.fir){
      spruceTips(batch,x,y+clearance,z,span,diameter,q)
    }else if(i===2&&detailed){
      batch.stamp(crownWood,limbBark,cx,y+clearance+span*.48,cz,diameter,span,diameter*encodeShoots(species,clearance),q,0xd6c8b2)
      batch.stamp(narrow||column?columnSprays:crownSprays,shootLeaves,cx,y+clearance+span*.48,cz,diameter,span,
        diameter*encodeShoots(species,clearance),q,tint)
    }else{
      batch.stamp(card,unifiedLeaves,cx,y+clearance+span*.48,cz,narrow?diameter/.16:diameter,span,encodeSpecies(species),q,tint)
    }
  }
  // Upright cards vanish edge-on under the map camera.
  if(batch.overhead&&h>=2)batch.stamp(narrow||column?overheadColumn:overheadSprays,shootLeaves,
    cx,y+clearance+crown*.48,cz,width,crown,width,new T.Quaternion().setFromAxisAngle(up,a+.7),tint)
  if(lod<2)batch.shadow(x,y,z,width*.96)
  if(young||solid)batch.endProp?.(blocks,start)
}

// Replace the survey peaks in the same pass that owns their drawn trunks
// and near collisions, so a streaming transition cannot double the grove.
export function stampGrove(batch:Batch,w:World,c:Cell,blocks:Blocker[],lod:number){
  const grove=poplarGrove(c.i,c.j)
  // The atlas has only a columnar poplar. Use its spreading broadleaf
  // counterpart for Populus alba, with pale foliage and high branching.
  if(grove)for(const t of grove.trees){
    stampTree(batch,w,blocks,lod,{...t,y:w.height(t.x,t.z),clearance:5.6,column:0,
      species:Species.elm,scenery:false,tint:new T.Color(.89,.97,.91),spread:.92})
  }
  return grove
}

// The rendered trunk may have been displaced from the surveyed crown.
export function nearTrunk(blocks:Blocker[],x:number,z:number){
  return blocks.some(b=>{
    const kind=owners.get(b)?.kind
    return Math.hypot(x-b[0],z-b[1])<b[2]+1.2&&(kind==='tree'||kind==='branch')
  })
}
