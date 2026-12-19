import {detailFrame,round} from './detailPlay.ts'
import {disposal} from './detailProps.ts'
import {yardPlan} from './yardPlan.ts'
import type {World,Cell} from './geography.ts'
import type {Batch,Blocker} from './street.ts'

const cloth=[0xc8d9e2,0xad7867,0xe2d9bd,0x70899b,0xd4b3ab,0x8fa599]
export function yardLife(w:World,c:Cell,batch:Batch,blocks:Blocker[],lod:number){
  for(const {kind,x,z,angle,seed} of yardPlan(w,c)){
    const {block,rod,ground,shadow}=detailFrame(batch,[x,z],angle,w.height)
    const dx=Math.cos(angle),dz=Math.sin(angle)
    // Reserve only solid parts even on distant pages. The centre of an
    // empty clothesline stays walkable when the detailed cloth unloads.
    const obstacle=(u:number,v:number,r:number)=>blocks.push([x+u*dx-v*dz,z+u*dz+v*dx,r])
    if(kind==='bins'){
      const color=seed%2?0x42675f:0x666b62
      for(const side of [-1,1]){
        const u=side*.72
        disposal(detailFrame(batch,[x+u*dx,z+u*dz],angle,w.height),lod,seed+side)
        obstacle(u,0,.62)
        obstacle(side*1.49,-.36,.21)
        block([u,ground(u,0)-.052,0],1.43,.176,1.47,0x787874)
        block([side*1.49,.56,-.22],.055,1.22,1.13,color)
      }
      block([0,.56,-.78],3.04,1.22,.07,color)
      for(const u of [-1.34,-.68,0,.68,1.34])obstacle(u,-.78,.22)
      if(!lod){
        for(let i=-11;i<=11;i++)block([i*.13,.6,-.735],.025,1.13,.034,0x818883)
        for(const side of [-1,1]){
          for(const v of [-.79,.36])block([side*1.49,.56,v],.079,1.36,.079,0x424b48)
          block([side*1.49,1.18,-.22],.078,.05,1.19,0x8c928b)
        }
        block([0,1.18,-.78],3.07,.05,.088,0x8c928b)
        shadow(0,0,4.15,2.36)
      }
      continue
    }
    if(kind==='rack'){
      rack(detailFrame(batch,[x,z],angle,w.height),obstacle,lod,seed)
      continue
    }
    const paint=seed%2?0x45756e:0x586873
    for(const u of [-2,2]){
      const y=ground(u,0)
      obstacle(u,0,.12)
      block([u,y+.985,0],.086,2.04,.086,paint,0,round)
      block([u,y+1.98,0],.067,.067,1.44,paint)
      if(!lod){
        block([u,y+.05,0],.21,.19,.21,0x857c72,0,round)
        block([u,y+.22,0],.09,.16,.09,0x754f39,0,round)
        for(const side of [-1,1])rod([u,y+1.58,0],[u,y+1.97,side*.43],.039,paint)
        shadow(u,0,.86)
      }
    }
    if(lod===2)continue
    for(let row=-1;row<=1;row++){
      const v=row*.61
      const y=(u:number)=>1.99+ground(-2,0)*(2-u)/4+ground(2,0)*(2+u)/4-(.13+row*.024)*(1-u*u/4)
      for(let i=-4;i<4;i++)rod([i/2,y(i/2),v],[i/2+.5,y(i/2+.5),v],.013,0x787866)
      if(seed%5===0||row===0)continue
      for(let i=0;i<4;i++){
        const k=seed+i*13+row*7
        if(k%4===0)continue
        const u=(i-1.5)*.86,h=.52+k%6*.09,width=.55+k%3*.09
        const n=lod?1:8
        for(let j=0;j<n;j++){
          const a=u+((j+.5)/n-.5)*width,b=v+.019*Math.sin(j*2+k),t=y(a)
          block([a,t-h/2,b],width/n+.005,h,.038,cloth[k%cloth.length])
          if(!lod)block([a,t-h+.055,b],width/n+.005,.033,.041,0xe4dfce)
        }
        if(!lod)for(const s of [-1,1]){
          const a=u+s*width*.41
          block([a,y(a)+.01,v],.025,.096,.065,0xbc9059)
        }
      }
    }
  }
}

// Welded pipe carpet rack (docs/places/yard-racks.md): two posts, an
// overhanging top bar and a lower bar. Only the posts block walking.
const racks:[number,number][]=[[0x3f6b52,0x3f6b52],[0x4a6f8c,0x4a6f8c],[0x3f6b52,0xb89a3c],[0x6b6f68,0x6b6f68]]
const rugs=[[0x7a2e2a,0x2f3e5c,0x94463a],[0x5b2a3e,0x8a6a3a,0x6e3a4c],[0x3c4a3a,0x9a3a2e,0x56634f]]
function rack({block,rod,ground,shadow}:ReturnType<typeof detailFrame>,obstacle:(u:number,v:number,r:number)=>void,lod:number,seed:number){
  // Racks only take entrances with seed%4===0 (yardPlan), so vary by the
  // higher digits or every rack would share one paint and one rug.
  const k=Math.floor(seed/4),[post,bar]=racks[k%racks.length]
  const top=(u:number)=>2.04+ground(-1.3,0)*(1.3-u)/2.6+ground(1.3,0)*(1.3+u)/2.6
  for(const u of [-1.3,1.3]){
    const y=ground(u,0)
    obstacle(u,0,.1)
    block([u,y+1.02,0],.058,2.08,.058,post,0,round)
    if(!lod){
      block([u,y+.04,0],.1,.08,.1,0x6e4a33,0,round)
      block([u,y+1.86,0],.062,.14,.062,0x7a5234,0,round)
    }
  }
  rod([-1.42,top(-1.42),0],[1.42,top(1.42),0],.054,bar)
  if(lod===2)return
  rod([-1.3,top(-1.3)-.9,0],[1.3,top(1.3)-.9,0],.046,bar)
  if(!lod)shadow(0,0,3,.5)
  // About one rack in three carries a rug folded over the top bar.
  if(k%3)return
  const [field,border,motif]=rugs[Math.floor(k/3)%rugs.length]
  const u0=-.2+k%5*.08,width=1.3+k%7%3*.15,drop=.95+k%11%4*.08,h=top(u0)
  for(const side of [-1,1]){
    const v=side*.045
    block([u0,h-drop/2,v],width,drop,.018,field)
    if(lod)continue
    block([u0,h-drop+.05,v+side*.003],width+.005,.1,.02,border)
    block([u0,h-.05,v+side*.003],width+.005,.07,.02,border)
    for(const d of [-1,1])block([u0+d*(width/2-.05),h-drop/2,v+side*.003],.1,drop,.02,border)
    block([u0,h-drop/2,v+side*.006],width*.62,drop*.6,.02,motif)
  }
  if(!lod)block([u0,h+.02,0],width,.04,.11,field)
}
