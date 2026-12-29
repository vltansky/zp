import {curbSteps,stallSize,type CurbStall} from './curbPlan.ts'
import {hash} from './bazaarPlan.ts'
import {detailFrame,dome,round} from './detailPlay.ts'
import {frame,type MapDetail} from './mapDetail.ts'
import {kioskHash} from './kioskTypes.ts'
import type {Batch,Blocker} from './streetBatch.ts'
import {distance,isRail,nearest,type Cell,type World} from './geography.ts'

const cloths=[0xb9c4c9,0x8fa9b8,0xc9b48a,0xa8443c,0x5f7f5a,0xd8d2c0]
const crate=0xb08a58,steel=0x767b7c,card=0xb8946a
type Frame=ReturnType<typeof detailFrame>

// A heap of round goods: three rows on the counter, a few on top.
function heap({block}:Frame,u:number,y:number,v:number,color:number,size:number,h:(k:number)=>number,lod:number){
  if(lod){block([u,y+size*.5,v],size*3.4,size*1.3,size*3,color,0,dome);return}
  for(let i=0;i<3;i++)for(let j=0;j<3;j++){
    const tone=color+(h(i*3+j)>.5?0x080602:0)
    block([u+(i-1)*size*.96,y+size*.46,v+(j-1)*size*.92],size,size*.94,size,tone,0,dome)
  }
  for(let i=0;i<3;i++)block([u+(i-1)*size*.8+size*.2,y+size*1.18,v+(h(i+20)-.5)*size],size,size*.94,size,color,0,dome)
}

function stall(batch:Batch,w:World,s:CurbStall,lod:number){
  const f=detailFrame(batch,[s.x,s.z],s.angle,w.ground),{block,rod,shadow}=f
  const h=(k:number)=>hash(s.seed+k*7919),{width:a,depth:d}=stallSize
  shadow(0,0,a+.35,d+.45)
  if(s.goods==='melons'){
    // A pile straight on a tarpaulin, the way they come off the truck.
    block([0,.012,0],a+.1,.02,d+.25,0x48607c)
    const n=lod?4:9
    for(let i=0;i<n;i++){
      const size=.25+h(i)*.09,top=i>=n*.67
      block([(i%(lod?4:3)-1)*.36+(h(i+9)-.5)*.1,top?.36:.14,(Math.floor(i/3)%2-.5)*.3],size*1.12,size,size,h(i+30)<.5?0x2f5a2a:0x44733a,h(i)*3,dome)
    }
    block([a*.44,.3,.1],.02,.22,.3,0xe9dfc2)
    return
  }
  if(s.goods==='flowers'){
    // Buckets on the pavement, bunches held together by paper.
    for(let i=0;i<4;i++){
      const u=(i-1.5)*.36,v=i%2?.1:-.08,color=[0xd23a4c,0xf4efe4,0xf0c230,0xdd7fae,0xef7a38,0x9a6cc0][Math.floor(h(i)*6)]
      block([u,.15,v],.24,.3,.24,[0x3a4f6d,0x5a6a5c,0xd9d6cc][i%3],0,round)
      block([u,.4,v],.24,.26,.24,0x49693a,0,dome)
      block([u,.52,v],.34,.22,.34,color,0,dome)
      if(!lod)for(let k=0;k<5;k++)block([u+Math.cos(k*1.26)*.12,.55+h(k+i*7)*.07,v+Math.sin(k*1.26)*.12],.1,.09,.1,color+(k%2?0x060606:0),0,dome)
    }
    return
  }
  const low=s.goods==='seeds',top=low?.47:.72,cloth=cloths[Math.floor(h(1)*cloths.length)]
  if(h(2)<.4||low){
    // Upturned crates instead of legs.
    for(const side of [-1,1])for(let k=0;k<(low?1:2);k++)block([side*a*.27,.17+k*.34,0],a*.43,.31,d*.82,k?crate:crate-0x0a0a08)
  }else for(const u of [-1,1])for(const v of [-1,1])rod([u*(a/2-.08),0,v*(d/2-.05)],[u*(a/2-.24),top,v*(d/2-.05)],.026,steel)
  block([0,top+.012,0],a,.026,d,cloth)
  if(h(3)<.6)block([0,top-.1,d/2+.005],a,.22,.012,cloth-0x080808)
  const y=top+.026
  if(s.goods==='vegetables'||s.goods==='fruit'){
    const kinds=s.goods==='fruit'?[[0xe58a2f,.07],[0x8e1f35,.055],[0xc9cf5a,.085],[0xc8322b,.085],[0x4a2a55,.06]]:
      [[0xc22a1e,.08],[0x3f6b2c,.075],[0xb98b56,.085],[0xd8772a,.07],[0x4b2348,.09],[0xc7b06d,.08]]
    for(let i=0;i<4;i++){
      const [color,size]=kinds[Math.floor(h(i+5)*kinds.length)],u=(i-1.5)*a*.235
      if(h(i+15)<.45)block([u,y+.03,0],a*.21,.07,d*.62,h(i+2)<.5?crate:0xd9dcdc)
      heap(f,u,y+(h(i+15)<.45?.05:0),-.02,color,size,k=>h(k+i*31),lod)
      if(!lod)block([u,y+.12,d/2-.05],.11,.08,.008,0xefe6cc,(h(i+40)-.5)*.3)
    }
  }else if(s.goods==='dairy'){
    // Home milk in reused plastic bottles, jars of cream and curds.
    for(let i=0;i<(lod?4:9);i++)block([-a*.36+i*(lod?.18:.09),y+.14,-.12+(i%2)*.1],.082,.28,.082,0xf3f1e7,0,round)
    for(let i=0;i<4;i++){
      block([a*.18+i*.13,y+.07,.12],.1,.14,.1,i%2?0xf4ecd2:0xe9d9a8,0,round)
      if(!lod)block([a*.18+i*.13,y+.15,.12],.104,.02,.104,0xb9b3a0,0,round)
    }
    block([-a*.2,y+.05,.16],.34,.1,.22,0xf2efe2)
  }else if(s.goods==='seeds'){
    // Sunflower seeds by the glass.
    for(const u of [-.32,.2]){
      block([u,y+.09,0],.36,.18,.36,0xd8d2bf,0,round)
      block([u,y+.17,0],.32,.09,.32,0x2c2926,0,dome)
      if(!lod)block([u+.05,y+.25,.02],.07,.1,.07,0xc4d2d2,0,round)
    }
    block([.56,y+.05,.05],.2,.1,.2,0xe5dfce)
  }else for(let i=0;i<(lod?4:9);i++){
    // Socks, brushes, soap: small bright packs in rows.
    block([-a*.4+(i%5)*a*.2,y+.03+h(i)*.03,i<5?-.12:.12],.2,.06+h(i)*.07,.17,[0xc9403a,0x3f66a0,0xe7e3d6,0x3f7f56,0xe0a838,0x2d2f33][Math.floor(h(i+3)*6)],(h(i+6)-.5)*.4)
  }
  // Stock waiting beside the seller.
  if(!lod&&h(4)<.7)block([a*.3,.16,-d/2-.2],.44,.31,.3,h(6)<.5?crate:card,(h(7)-.5)*.5)
}

export function* drawCurbTrade(batch:Batch,w:World,c:Cell,lod:number,blocks:Blocker[]){
  if(lod>1)return
  for(const s of (yield* curbSteps(w,c)).stalls){
    // Lamps, signs and planted trees exist only once the page is drawn.
    s.taken=blocks.some(([x,z,r])=>Math.hypot(x-s.x,z-s.z)<r+.62)
    if(s.taken)continue
    const start=blocks.length
    batch.beginProp?.('stall',s.x,w.height(s.x,s.z),s.z)
    stall(batch,w,s,lod)
    const at=frame({p:[[s.x,s.z]],angle:s.angle} as MapDetail)
    for(const side of [-1,1])blocks.push([...at(side*.42,0),.36,.12])
    batch.endProp?.(blocks,start)
  }
}

// Bags and flattened boxes that did not fit into a yard container.
export function binOverflow(batch:Batch,w:World,c:Cell,r:MapDetail,lod:number,blocks:Blocker[]){
  const h=(k:number)=>kioskHash(r.id+'/'+k)
  if(lod>1||h(0)>.75)return
  const side=h(1)<.5?-1:1,at=frame(r),[x,z]=at(side*1.02,.06)
  if(w.wall(x,z,.5)||w.wet(x,z)||blocks.some(([a,b,q])=>Math.hypot(x-a,z-b)<q+.36))return
  // Bags lie beside a path, never across it.
  if(c.edges.some(e=>!isRail(e.r)&&distance([x,z],nearest(x,z,e.a,e.b))<e.r.w/2))return
  const {block,shadow}=detailFrame(batch,r.p[0],r.angle??0,w.height),n=2+Math.floor(h(2)*3)
  shadow(side*1.02,.06,1.1,1)
  for(let i=0;i<n;i++){
    const size=.38+h(i+3)*.16
    block([side*(.95+(i%2)*.32),size*.36,(i-1)*.27],size,size*.8,size*.92,[0x1c1d20,0x2f4a7c,0x23262a,0xd8d6cd][Math.floor(h(i+9)*4)],h(i)*3,dome)
    if(!lod)block([side*(.95+(i%2)*.32),size*.78,(i-1)*.27],.07,.1,.07,0x2a2c30,0,round)
  }
  if(h(6)<.7)block([side*.72,.36,.5],.52,.62,.05,card,side*.2)
  if(!lod&&h(7)<.6)block([side*1.3,.11,.42],.42,.22,.32,card-0x0a0a0a,h(8))
  blocks.push([x,z,.36,.1])
}
