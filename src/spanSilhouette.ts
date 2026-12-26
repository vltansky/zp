import type {RiverBridge,XYZ} from './bridgePlan.ts'

// With the 6.5 cm street near plane, distant water can win the depth
// test from 710 m on. Allow both models in the transition. Street depth
// keeps the near portion solid while the horizon carries the opposite end.
export const crossingOverlap=710
export const skylineVisible=(range:number,radius:number)=>
  range+radius>crossingOverlap&&range-radius<3400

export const spanDetail=(distance:number)=>distance<1050?'full':distance<3400?'silhouette':'hidden'

// Both renderers use the same springings and crown. Steel follows a circular
// arc, concrete a parabola, each relative to the local sloping deck.
export function ribOffset(c:RiverBridge,s:number,u:number){
  const {span}=c.profile
  const foot=c.top(s)-(c.steel?19.6:19.1),depth=c.steel?3.04:3.32
  const d=2*u-1
  const sag=c.steel?(190-Math.sqrt(190**2-(d*span/2)**2))/(190-Math.sqrt(190**2-(span/2)**2)):d*d
  return -depth-(foot-depth)*sag
}

export type Beam={p:XYZ;q:XYZ;h:number;width:number;color:number}

// A single row of supports represents paired columns at this distance.
// Keep the openings under the ribs and between the road and rail decks.
export function spanSilhouette(c:RiverBridge,height:(x:number,z:number)=>number){
  const {first,count,span,half}=c.profile
  const beams:Beam[]=[]
  const frame=c.steel?0x8c4736:0xa59c8e
  const bays=c.steel?16:span===140?12:20
  const post=(s:number,low:number,high:number,size:number,color=frame)=>{
    if(high>low)beams.push({p:c.pos(s,0,low),q:c.pos(s,0,high),h:size,width:size,color})
  }
  for(const {start,end} of c.segments){
    beams.push({p:c.pos(start,0,-.7),q:c.pos(end,0,-.7),h:1.96,width:half*2,color:0x9c9282})
    if(!c.steel)beams.push({p:c.pos(start,0,6.97),q:c.pos(end,0,6.97),h:1.56,width:11.96,color:0xb5a995})
  }
  for(let k=0;k<=count;k++){
    const s=first+k*span,toe=(c.steel?19.6:19.1)-c.top(s)
    post(s,13-c.top(s),toe,c.steel?6:10,0x91887c)
    post(s,toe,c.steel?0:12.72,c.steel?1.4:4.7)
    if(!c.steel)post(s,11.82,12.82,6.1,0xc3baa7)
    if(k===count)break
    let p=c.pos(s,0,toe)
    for(let j=1;j<=bays;j++){
      const at=s+span*j/bays,y=ribOffset(c,at,j/bays)
      const q=c.pos(at,0,y)
      beams.push({p,q,h:c.steel?2.25:span>200?3.84:3.35,width:c.steel?11.24:9.68,color:frame})
      if(j<bays)post(at,y,-1,c.steel?1.08:1.48)
      p=q
    }
  }
  const step=span/bays
  for(let j=Math.ceil(-first/step);first+j*step<c.length;j++){
    const s=first+j*step
    if(j<0||j>count*bays){
      const [x,y,z]=c.pos(s,0)
      post(s,height(x,z)-y-1.8,-1,c.steel?.8:1.62)
    }
    if(!c.steel&&j%bays!==0)post(s,0,6.56,.92)
  }
  return beams
}
