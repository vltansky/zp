import {Face,type Vertex} from '../masonry.ts'
import {downspout} from '../downspout.ts'
import {steps} from '../facades.ts'
import {osnovaId,osnovaPlanter,osnovaStair,osnovaStoreys,osnovaRise,osnovaBrick} from './osnovaPlan.ts'
import type {FacadeRenderer} from './types.ts'

const plinth=0x595c55, wood=0x737d6e, teal=0x236b82
const storeys=osnovaStoreys,rise=osnovaRise,brick=osnovaBrick
function classroom(f:Face,x:number,y:number,w:number,h:number,seed:number,lod:number){
  f.pane(x,y,w,h,.052,seed%12,0xa3b8a6)
  if(lod===2)return
  const rail=.053
  f.box(x,y-.064,w+.14,.084,.14,.16,0x959887)
  f.box(x,y+h,w+.11,.075,.06,.1,wood)
  for(const k of [-1,1]){
    f.box(x+k*(w-rail)/2,y,rail,h,.085,.11,wood)
    f.box(x+k*w*.17,y,rail,h,.084,.052,wood)
  }
  f.box(x,y+h*.72,w,.065,.083,.071,wood)
  if(lod===0)f.panel(x,y+h+.08,w+.24,.12,.011,0xafa18e,f.batches.brick,2.8,.89)
}
function entrance(f:Face,y:number,lod:number){
  const x=f.length*osnovaStair.center, h=y+osnovaStair.rise
  steps(f,osnovaId,y,0x737a78)
  const {offset,depth,width,length}=osnovaPlanter
  for(const sign of [-1,1]){
    const at=x+sign*offset
    f.box(at,h-.26,width,.77,depth+length*.5,length,0x42595b,true)
    f.box(at,h+.49,width+.09,.26,depth+length*.5+.04,length+.08,0xaa9578,true)
    f.box(at,h+.742,width-.08,.041,depth+length*.5,length-.08,0x544235)
    if(lod===0)for(let i=-4;i<=4;i++)f.box(at+i*.106,h+.498,.068,.24,depth+length*.5+.048,.024,0xc0a782)
  }
  f.box(x,h,3.34,2.68,.083,.105,0x3c5a5b)
  f.pane(x,h+.25,2.62,2.31,.104,13,0x9bbec0)
  for(const d of [-1.39,0,1.39])f.box(x+d,h,.075,2.67,.136,.083,0x788584)
  f.box(x,h+2.03,2.85,.075,.14,.076,0x788584)
  f.box(x,h+2.81,2.62,.51,.12,.123,0xd7dcce)
  if(lod<2)f.text('ОСНОВА',x,h+3.04,.27,.128,0x275870)

  // The two-sided barrel keeps the blue silhouette in the skyline. Its
  // closer seams follow the painted ribs rather than stacking a second roof.
  const span=2.57,front=2.44,n=lod===2?6:12
  const arc=(u:number)=>h+3.29+.53*(1-(u/span)**2)
  for(let i=0;i<n;i++){
    const a=-span+2*span*i/n,b=-span+2*span*(i+1)/n,dy=arc(a),ey=arc(b)
    const p:Vertex=[x+a,dy,.035],q:Vertex=[x+b,ey,.035],r:Vertex=[x+b,ey,front],s:Vertex=[x+a,dy,front]
    const tone=i%2===0?0x268cae:0x318fa8
    f.poly(p,q,r,s,tone);f.poly(s,r,q,p,tone,.82)
    f.poly([x+a,dy-.055,front],[x+b,ey-.055,front],r,s,teal)
    if(lod===0&&i>0&&i%3===0)f.box(x+a,dy-.045,.036,.043,front,front,0x326679)
  }
  for(const s of [-1,1]){
    const a=x+s*2.2
    f.box(a,h+2.75,.17,.64,.19,.23,teal)
    const base:Vertex=[a,h+2.78,.14],tip:Vertex=[a,h+3.39,1.49]
    const end:Vertex=[a,h+3.34,1.49],foot:Vertex=[a,h+2.71,.14]
    f.poly(base,tip,end,foot,teal);f.poly(foot,end,tip,base,teal)
  }
}

export const osnovaFacade:FacadeRenderer=(b,building,ring,bottom,top,elevation,lod)=>{
  const y=building.p.reduce((sum,p)=>sum+elevation(...p),0)/building.p.length
  for(const [i,a] of ring.entries()){
    const next=ring[(i+1)%ring.length],edge=ring===building.p?i:building.p.indexOf(next)
    const f=new Face(a,next,b),w=f.length,main=edge===osnovaStair.edge,courtyard=edge>=1&&edge<=3
    f.panel(w/2,bottom,w,y+.39-bottom,.007,plinth,b.stucco,3.1,.72)
    f.panel(w/2,y+.39,w,top-y-.39,0,brick,b.brick,courtyard?3.55:3.45,.82)
    f.box(w/2,top-.12,w+.13,.12,.13,.20,0x8b8475)
    for(let j=0;j<storeys;j++){
      const count=Math.max(2,Math.round(w/3.25)),bay=w/count
      if(courtyard&&j>0)f.panel(w/2,y+rise*j-.05,w,.12,.011,0x998e7c,b.brick,3.55,.76)
      for(let k=0;k<count;k++){
        const x=(k+.5)*bay
        if(main&&j===0&&Math.abs(x-w/2)<3.13)continue
        classroom(f,x,y+.97+j*rise,Math.min(1.94,bay-.66),1.76,edge+2*j+k,lod)
      }
    }
    if(main)entrance(f,y,lod)
    if(courtyard&&lod<2)downspout(f,edge===3?w-.52:.39,top-.05,elevation,'zinc',lod===0)
  }
}
