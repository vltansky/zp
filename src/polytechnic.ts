import {znuWall} from './znuWall.ts'
import type {Face,Vertex} from './masonry.ts'
import {campusStairs} from './entrances.ts'
import {steps} from './facades.ts'
import {strip} from './fittings.ts'

const stone=0xdcd5c4, trim=0xf2ead4, frame=0x373739

function light(f:Face,x:number,y:number,w:number,h:number,arched:boolean,near:boolean){
  f.panel(x,y,w+.15,h+.08,.056,frame)
  f.pane(x,y+.06,w-.08,h-.1,.07,2,0xb4c6d3)
  if(arched){
    const point=(i:number,r:number):Vertex=>[x-r*Math.cos(i*Math.PI/12),y+h+r*Math.sin(i*Math.PI/12),.08]
    for(let i=0;i<12;i++){
      const a=point(i,w/2),b=point(i+1,w/2)
      f.poly([x,y+h,.08],b,a,[x,y+h,.08],0x8295a2)
      f.poly(b,point(i+1,w/2+.11),point(i,w/2+.11),a,frame)
    }
  }
  if(!near)return
  for(const k of [-1,0,1])f.box(x+k*w/4,y,.077,h+(arched&&k===0?w/2:0),.12,.06,frame)
  for(let i=1;i<=Math.round(h);i++)f.box(x,y+i*h/Math.round(h),w,.085,.13,.07,frame)
  f.box(x,y-.12,w+.3,.14,.25,.26,trim)
}

// The survey already includes the projecting bay. Keep the piers inside
// its wall tolerance and retain the pediment at every viewing distance.
function portico(f:Face,y:number,top:number,near:boolean){
  const w=f.length,c=w/2,bay=w/5.5
  f.panel(c,y-.25,w,4.45,.03,0xe0c4a3)
  for(let i=-2;i<=2;i++){
    const x=c+i*bay,side=Math.abs(i)===2
    light(f,x,y+5.1,side?1.52:2.1,2.91,false,near)
    if(side){
      light(f,x,y+9.9,1.52,2.9,false,near)
      light(f,x,y+14,1.52,1.29,false,near)
      light(f,x,y+.36,1.5,2.64,true,near)
    }else{
      light(f,x,y+10,2.08,4.29,true,near)
      f.box(x,y+.02,2.44,3.44,.145,.15,trim)
      f.panel(x,y+.07,1.94,3.03,.16,0x504437)
      for(const s of [-1,1]){
        f.pane(x+s*.466,y+.31,.8,2.52,.18,12)
        if(near)f.box(x+s*.15,y+1.14,.059,.44,.24,.07,trim)
      }
    }
  }
  for(const k of [-2.63,-1.5,-.5,.5,1.5,2.63]){
    const x=c+k*bay,width=Math.abs(k)>2?1.11:1.86
    f.box(x,y-.29,width,16.81,.27,.31,stone)
    f.box(x,y-.34,width+.08,.67,.29,.34,0x777773)
    f.box(x,y+15.94,width+.27,.46,.43,.48,trim)
  }
  f.box(c,top-2.3,w,2.32,.5,.56,stone)
  for(const h of [-2.28,-.38,0])f.box(c,top+h,w+.45,.19,.69,.75,trim)
  if(near){
    f.text('ЗАПОРІЗЬКА ПОЛІТЕХНІКА',c,top-1.96,1.22,.53,0x60594f)
    for(let i=1;i<68;i++)f.box(w*i/68,top-.59,.19,.19,.61,.16,trim)
  }
  const apex=top+4.1
  f.poly([0,top,.52],[w,top,.52],[c,apex,.52],[c,apex,.52],stone)
  for(const x of [0,w]){
    strip(f,x,top+.15,c,apex,.67,.38,trim)
    strip(f,x,top+.35,c,apex+.2,.68,.12,frame)
    if(near)strip(f,x*.85+c*.15,top+.36,c,apex-.48,.66,.16,trim)
  }
}

export function campusHall(id:number,edge:number,f:Face,y:number,top:number,rise:number,near:boolean){
  const plan=campusStairs.get(id)
  if(!plan)return false
  const front=edge===plan.edge
  if(front)steps(f,id,y,0x88847e)
  if(id===60905887){
    znuWall(f,y,rise,front,near,plan)
    return true
  }
  if(id===242350182){
    if(front)portico(f,y,top,near)
    return front
  }
  const w=f.length,n=Math.floor(w/3.22)
  const vertical=id===60905920,banded=id===60905952
  const floors=Math.round((top-y-.66)/rise)
  const center=w/2
  for(let i=0;i<n;i++){
    const x=w*(i+.5)/n
    if(vertical)f.panel(x,y+.5,1.89,top-y-.61,.025,0x905642)
    for(let j=0;j<floors;j++){
      if(front&&!j&&Math.abs(x-center)<5.6)continue
      const sill=y+j*rise+1.06,width=vertical?1.42:2.14
      f.pane(x,sill,width,1.59,.068,(i+3*j)%12)
      if(!near)continue
      f.box(x,sill-.08,width+.16,.09,.18,.19,trim)
      f.box(x,sill,.068,1.59,.11,.06,trim)
      if(!vertical)for(const k of [-1,1])f.box(x+k*width/2,sill,.08,1.59,.12,.14,trim)
    }
  }
  if(banded)for(let j=1;j<floors;j++)f.box(center,y+j*rise-.17,w,.69,.096,.13,0xb9c1bf)
  if(front){
    const span=Math.min(11,w-.1),base=y+plan.rise
    f.box(center,y-.34,span,3.49,.14,.17,0xe5e0d6)
    for(const k of [-1,1]){
      f.pane(center+k*.58,base+.05,1.06,2.48-plan.rise*.5,.17,12)
      f.pane(center+k*3.41,y+.76,2.23,1.75,.17,3)
    }
    f.box(center,y+2.97+plan.rise*.5,span+.14,.23,1.63,1.71,0x79746c,true)
  }
  return true
}
