import {untilSpring} from './snowCover.ts'
import {damYards13Edging} from './damYards13Planting.ts'
import {damYards05Shrubs} from './damYards05Plan.ts'
import {damYards27Shrubs} from './damYards27Plan.ts'
import {damYards02Planting} from './damYards02Garden.ts'
import {drawFishBasin} from './sobornyiFish.ts'
import {sonechkoYard} from './sonechkoYard.ts'
import * as T from 'three'
import {gorobchikYard} from './gorobchikYard.ts'
import {leaves} from './foliage.ts'
import {undergrowth} from './canopy.ts'
import {annualPatch} from './flowerbeds.ts'
import {plantGeometry} from './petals.ts'
import {courtyardBeds,polyakBorder} from './polyakBorder.ts'
import {detailFrame,round} from './detailPlay.ts'
import {yardGames} from './yardGames.ts'
import {centreGarden} from './centreGarden.ts'
import {pivdennaTerrace} from './pivdennaTerrace.ts'
import {rememberedGames} from './places/scenery/pravdyYards.ts'
import {addDovzhenkoBasin} from './gagarinYardsFountain.ts'
import {size,type World,type Cell} from './geography.ts'
import type {Batch,Blocker} from './street.ts'

type Frame=ReturnType<typeof detailFrame>
type Reserve=(u:number,v:number,r:number)=>void
const iron=0x454641,steel=0x999c96,oxide=0x855137

function domino({block,ground,shadow}:Frame,reserve:Reserve,seed:number,lod:number){
  const wood=[0x87664a,0x607c6a,0x527382,0x925949][seed%4]
  const paint=seed%2?0x405f54:0x5b564e
  for(const side of [-1,1]){
    for(const v of [-.84,0,.84]){
      const u=side*.49,g=ground(u,v),h=v?.42:.71
      block([u,(h+g)/2-.045,v],.085,h-g+.09,.085,paint)
      if(!lod){
        block([u,g+.032,v],.17,.135,.17,0x87857c)
        block([u,h-.062,v],.073,.078,v?.34:.79,iron)
      }
    }
    for(const t of [-1,1])block([0,.441,side*.84+t*.085],1.51,.061,.159,wood)
    for(const u of [-.56,0,.56])reserve(u,side*.84,.207)
  }
  for(const u of [-.48,0,.48])reserve(u,0,.39)
  for(let j=-2;j<=2;j++)block([0,.748,j*.183],1.48,.078,.176,wood)
  for(const v of [-.426,.426])block([0,.674,v],1.44,.087,.045,paint)
  if(lod)return
  shadow(0,0,2.31,2.82)
  for(const u of [-.49,.49])for(let j=-2;j<=2;j++){
    block([u,.789,j*.183],.018,.008,.018,iron,0,round)
  }
  // The pieces are part of the scenery. Keep them in one shared instance batch.
  for(let i=0;i<7;i++){
    const turn=i>=4,x=turn?.114:(i-2)*.079,z=turn?(i-3)*.08:0
    block([x,.799,z],turn?.039:.075,.022,turn?.075:.039,0xe2d5b5)
    block([x,.811,z],turn?.033:.003,.002,turn?.003:.033,iron)
    for(const s of [-1,1]){
      const n=(i+(s>0?2:1))%4
      for(let k=0;k<n;k++){
        const a=.018*s+(k-(n-1)*.5)*.009,b=(k-(n-1)*.5)*.009
        block([x+(turn?b:a),.812,z+(turn?a:b)],.005,.003,.005,iron)
      }
    }
  }
}

function rack({block,rod,ground,shadow}:Frame,reserve:Reserve,seed:number,rug:boolean,lod:number){
  const color=[0x487477,0x805144,0x54724e,0x40688a][seed%4]
  const height=rug?1.58:2.28
  for(const u of rug?[-1.46,1.46]:[-1.42,0,1.42]){
    const top=rug?height:u>0?1.83:height,g=ground(u,0)
    const width=rug?.082:.103
    block([u,(top+g)/2-.036,0],width,top-g+.16,width,color,0,round)
    block([u,g+.029,0],.236,.19,.236,0x8e887b,0,round)
    reserve(u,0,.125)
    if(!lod){
      block([u,g+.18,0],width+.006,.136,width+.006,oxide,0,round)
      block([u,top+.044,0],width+.009,.026,width+.009,iron,0,round)
      shadow(u,0,.73)
      if(rug)for(const s of [-1,1])rod([u,.49,0],[u,ground(u,s*.32),s*.32],.041,color)
    }
  }
  for(const [l,r,h] of rug?[[-1.46,1.46,height]]:[[-1.42,0,height],[0,1.42,1.83]]){
    const d=rug?.079:.045
    rod([l,h,0],[r,h,0],d,color)
    if(lod)continue
    for(const side of [-1,1]){
      const a=side<0?l:r
      rod([a,h-.18,0],[a-side*.19,h,0],.031,color)
      const grip=(l+r)/2+side*(rug?.65:.32)
      rod([grip-.152,h,0],[grip+.152,h,0],d+.005,steel)
    }
  }
  if(!rug||seed%5!==0||lod===2)return
  const red=seed%2?0x873f38:0x516473
  block([0,1.035,0],1.65,1.18,.113,red)
  for(const u of [-.66,.66])reserve(u,0,.23)
  reserve(0,0,.43)
  if(lod)return
  for(const s of [-1,1]){
    for(const u of [-.72,.72])block([u,1.034,s*.059],.063,1.14,.009,0xd9b581)
    for(const y of [.54,1.48])block([0,y,s*.059],1.54,.047,.009,0xc69e6c)
    for(const u of [-.43,0,.43])for(const k of [-1,1]){
      rod([u,1.31,s*.064],[u+k*.193,1,s*.064],.033,0xd3b58a)
      rod([u,.69,s*.064],[u+k*.193,1,s*.064],.033,0xd3b58a)
    }
  }
  for(let i=-19;i<=19;i++)block([i*.041,.419,0],.019,.069,.027,0xddd1ac)
}

const foxtail=plantGeometry('foxtail',true)
const tuft=untilSpring(new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide}))
const up=new T.Vector3(0,1,0)
function plantedVerge(w:World,c:Cell,batch:Batch,lod:number){
  if(lod>1)return
  if(c.i===-8&&c.j===-10)for(const patch of damYards05Shrubs)undergrowth(batch,w,leaves,patch,!lod)
  if(c.i===15&&c.j===6)for(const patch of damYards27Shrubs)undergrowth(batch,w,leaves,patch,!lod)
  for(const patch of damYards02Planting(c.i,c.j)?.understorey??[])undergrowth(batch,w,leaves,patch,!lod)
  for(const {kind,p:[x,z],scale,angle} of [...polyakBorder(w,c),...courtyardBeds(w,c)]){
    if(kind==='shrub'){
      undergrowth(batch,w,leaves,[x,z,scale*10,6],!lod)
    }else if(kind==='flower'){
      annualPatch(batch,x,w.height(x,z),z,angle,scale,angle<1.5?0xf3b352:0xf5dfce,!lod)
      if(!lod)batch.shadow(x,w.height(x,z),z,1.37*scale,.95*scale,angle)
    }else if(!lod){
      for(let k=0;k<3;k++){
        const a=angle+k*2.4,u=x+Math.cos(a)*k*.17,v=z+Math.sin(a)*k*.17
        const s=scale*(4.1-.68*k)
        batch.stamp(foxtail,tuft,u,w.height(u,v)-.014,v,s,s*.86,s,new T.Quaternion().setFromAxisAngle(up,a),0xe4deb2)
      }
      batch.shadow(x,w.height(x,z),z,.96,.74,angle)
    }
  }
}

export function yardEquipment(w:World,c:Cell,batch:Batch,blocks:Blocker[],lod:number){
  plantedVerge(w,c,batch,lod)
  damYards13Edging(batch,c,w,lod)
  gorobchikYard(w,c,batch,blocks,lod)
  sonechkoYard(w,c,batch,blocks,lod)
  addDovzhenkoBasin(w,c,batch,blocks,lod)
  drawFishBasin(w,c,batch,blocks,lod)
  centreGarden(w,c,batch,blocks,lod)
  pivdennaTerrace(w,c,batch,blocks,lod)
  // A guessed piece stays plain: no loose pieces on the table, no bolts.
  const remembered=rememberedGames.filter(({p})=>Math.floor(p[0]/size)===c.i&&Math.floor(p[1]/size)===c.j)
    .map(game=>({...game,detail:Math.max(1,lod)}))
  for(const {p,kind,seed,angle,detail} of [...yardGames(w,c).map(game=>({...game,detail:lod})),...remembered]){
    const dx=Math.cos(angle),dz=Math.sin(angle)
    // Furniture and blockers share a transform at every detail level.
    const reserve:Reserve=(u,v,r)=>blocks.push([p[0]+u*dx-v*dz,p[1]+u*dz+v*dx,r])
    const frame=detailFrame(batch,p,angle,w.height)
    if(kind==='domino')domino(frame,reserve,seed,detail)
    else rack(frame,reserve,seed,kind==='rug',detail)
  }
}
