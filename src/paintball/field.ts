// The paintball field: where it stands in the city and its inflatable bunkers.
// Directions: u along the field towards the base of team 1, v across, h up.
// The rules treat the ground as flat; the picture follows the real one.

/** The abandoned «Будівельник» stadium: the middle and the turn of u from the east to the south. */
export const fieldCentre:[number,number]=[2257,252],fieldTurn=110*Math.PI/180
export const field={half:22,side:13}
const cos=Math.cos(fieldTurn),sin=Math.sin(fieldTurn)
export const fieldPoint=(u:number,v:number):[number,number]=>[fieldCentre[0]+u*cos-v*sin,fieldCentre[1]+u*sin+v*cos]
export function fieldLocal(x:number,z:number):[number,number]{
  const a=x-fieldCentre[0],b=z-fieldCentre[1]
  return [a*cos+b*sin,b*cos-a*sin]
}

/** A can with radius `a`, or a block of half sizes `a` along and `b` across. */
export type Bunker={u:number,v:number,a:number,b?:number,h:number}
const low=1.1,tall=1.9
// One half. The other is the same field turned round, so that both sides see equal cover.
const half:Bunker[]=[
  {u:0,v:4.2,a:.5,b:1.3,h:low},
  {u:-5.2,v:-2.4,a:.5,b:1.5,h:low},
  {u:-6.2,v:8.8,a:.5,b:1.4,h:low},
  {u:-12.4,v:5.2,a:.5,b:1.4,h:low},
  {u:-3.6,v:-9.6,a:.85,h:tall},
  {u:-10.2,v:1.4,a:.85,h:tall},
  {u:-11.6,v:-7.2,a:.6,b:1.5,h:tall},
]
export const bunkers:readonly Bunker[]=half.flatMap(b=>[b,{...b,u:-b.u||0,v:-b.v||0}])

/** The mat where a flag scores, and where a team starts: half sizes and the distance of its middle. */
export const base={u:19.4,a:1.6,b:4}
export const toward=(team:0|1)=>team?-1:1
/** Team `team` brings the flag to this mat: the one of the other side. */
export const onMat=(team:0|1,u:number,v:number)=>Math.abs(u-toward(team)*base.u)<base.a&&Math.abs(v)<base.b
export const spawn=(team:0|1,place:number):[number,number]=>[-toward(team)*(field.half-1.1),[0,-3.6,3.6,-7.2,7.2][place]*toward(team)]

/** Pushes a body of radius r out of the bunkers and back inside the net. */
export function pushOut(m:{u:number,v:number},r:number){
  for(const k of bunkers){
    const du=m.u-k.u,dv=m.v-k.v
    if(k.b===undefined){
      const d=Math.hypot(du,dv),least=k.a+r
      if(d>=least)continue
      const n=d||1
      m.u=k.u+(d?du/n:1)*least;m.v=k.v+(d?dv/n:0)*least
      continue
    }
    const x=Math.max(-k.a,Math.min(k.a,du)),y=Math.max(-k.b,Math.min(k.b,dv)),d=Math.hypot(du-x,dv-y)
    if(d>=r)continue
    if(d>1e-6){m.u=k.u+x+(du-x)/d*r;m.v=k.v+y+(dv-y)/d*r}
    // The middle is already inside: out by the nearer side.
    else if(k.a-Math.abs(du)<k.b-Math.abs(dv))m.u=k.u+Math.sign(du||1)*(k.a+r)
    else m.v=k.v+Math.sign(dv||1)*(k.b+r)
  }
  m.u=Math.max(-field.half+r,Math.min(field.half-r,m.u));m.v=Math.max(-field.side+r,Math.min(field.side-r,m.v))
}

export type Path={u:number,v:number,h:number,du:number,dv:number,dh:number}
/** When a straight move enters and leaves an upright can, as parts of the move. */
export function throughCan(p:Path,u:number,v:number,r:number):[number,number]|undefined{
  const x=p.u-u,y=p.v-v,a=p.du*p.du+p.dv*p.dv,b=x*p.du+y*p.dv,c=x*x+y*y-r*r
  if(a<1e-12)return c<0?[0,1]:undefined
  const d=b*b-a*c
  if(d<=0)return
  const root=Math.sqrt(d),from=(-b-root)/a,to=(-b+root)/a
  return to<0||from>1?undefined:[from,to]
}
function throughBlock(p:Path,k:Bunker,r:number):[number,number]|undefined{
  let from=-Infinity,to=Infinity
  for(const [at,move,size] of [[p.u-k.u,p.du,k.a+r],[p.v-k.v,p.dv,k.b!+r]]){
    if(Math.abs(move)<1e-9){if(Math.abs(at)>=size)return;continue}
    const a=(-size-at)/move,b=(size-at)/move
    from=Math.max(from,Math.min(a,b));to=Math.min(to,Math.max(a,b))
  }
  return from>=to||to<0||from>1?undefined:[from,to]
}
/** The first bunker on a straight move, the moment and whether its top is hit. */
export function firstBunker(p:Path,r:number){
  let best:{at:number,bunker:number,top:boolean}|undefined
  bunkers.forEach((k,bunker)=>{
    const span=k.b===undefined?throughCan(p,k.u,k.v,k.a+r):throughBlock(p,k,r)
    if(!span)return
    const from=Math.max(0,span[0]),to=Math.min(1,span[1])
    let at=from,top=false
    if(p.h+p.dh*from>=k.h){
      if(p.h+p.dh*to>=k.h)return
      at=(k.h-p.h)/p.dh;top=true
    }
    if(!best||at<best.at)best={at,bunker,top}
  })
  return best
}
/** Nothing stands between two points. */
export const clear=(a:{u:number,v:number,h:number},b:{u:number,v:number,h:number},r=.03)=>!firstBunker({...a,du:b.u-a.u,dv:b.v-a.v,dh:b.h-a.h},r)
