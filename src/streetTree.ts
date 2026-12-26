import * as T from 'three'
import {up,type Batch,type Blocker} from './streetBatch.ts'
import {random,limed,type World} from './geography.ts'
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
}

export function stampTree(batch:Batch,w:World,blocks:Blocker[],lod:number,tree:Tree){
  const {x,y,z,h,a,clearance,column,diameter,scenery,species,tint,width,spread}=tree
  const near=lod===0,narrow=species===Species.poplar,crown=h-clearance
  const solid=near&&!scenery&&(h>4||diameter&&h===4)
  const trunk=h*.35+clearance*.79
  const birch=species===Species.birch,girth=(birch?.021:.03)*h
  if(solid){
    const q=new T.Quaternion().setFromAxisAngle(up,a)
    // Poplars and slim white birches keep one straight stem in the crown.
    batch.stamp(column||species===4||narrow||birch?flaredTrunk:crownStem,birch?birchBark:wood,x,y+trunk*.44,z,girth,trunk,girth,
      q,birch?0xffffff:0xf2ead8)
    if(!birch&&!column&&species!==4&&limed(w,x,z))batch.stamp(limeBand(trunk),lime,x,y+trunk*.44,z,.03*h,trunk,.03*h,q,limeColor)
    blocks.push([x,z,h*.014])
    rootSoil(batch,w.height,x,z,h*.03,a)
    batch.shadow(x,y,z,h*.19)
  }else{
    // Subpixel stems in distant pages share the existing street furniture batch.
    batch.block(x,y+trunk*.44,z,h*.021,trunk,h*.021,birch?0xb0a58f:0x48382a,a)
  }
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
      batch.stamp(crownWood,limbBark,x,y+clearance+span*.48,z,diameter,span,diameter*encodeShoots(species,clearance),q,0xd6c8b2)
      batch.stamp(narrow||column?columnSprays:crownSprays,shootLeaves,x,y+clearance+span*.48,z,diameter,span,
        diameter*encodeShoots(species,clearance),q,tint)
    }else{
      batch.stamp(card,unifiedLeaves,x,y+clearance+span*.48,z,narrow?diameter/.16:diameter,span,encodeSpecies(species),q,tint)
    }
  }
  // Upright cards vanish edge-on under the map camera.
  if(batch.overhead&&h>=2)batch.stamp(narrow||column?overheadColumn:overheadSprays,shootLeaves,
    x,y+clearance+crown*.48,z,width,crown,width,new T.Quaternion().setFromAxisAngle(up,a+.7),tint)
  if(lod<2)batch.shadow(x,y,z,width*.96)
}
