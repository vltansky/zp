// The bots of «Прапорець». They send the same input as a person and obey the same
// gun. They see nothing through a bunker, react late and miss a little.
import {base,bunkers,clear,field,firstBunker,toward} from './field.ts'
import {aimAt,body,clamp,gun,muzzleHeight,turnTo,type Input,type Man,type Match} from './rules.ts'

/** Reaction in steps, aim error in radians, the most turn in a step. */
const skill={react:[24,45],miss:[4*Math.PI/180,8*Math.PI/180],turn:3.5/60,sight:17}
const every=7

type Point=[number,number]
const open=(a:Point,b:Point)=>!firstBunker({u:a[0],v:a[1],h:.5,du:b[0]-a[0],dv:b[1]-a[1],dh:0},body.r)
const far=(a:Point,b:Point)=>Math.hypot(a[0]-b[0],a[1]-b[1])
/** Corners of every bunker and the way between each two of them, found once. */
function buildWays(){
  const corners:Point[]=[]
  for(const k of bunkers){
    const a=k.a+body.r+.14,b=(k.b??k.a)+body.r+.14
    for(const [x,y] of [[a,b],[a,-b],[-a,b],[-a,-b]]){
      const p:Point=[k.u+x,k.v+y]
      if(Math.abs(p[0])<field.half-body.r&&Math.abs(p[1])<field.side-body.r)corners.push(p)
    }
  }
  const n=corners.length,far2=corners.map((a,i)=>corners.map((b,j)=>i===j?0:open(a,b)?far(a,b):Infinity))
  const next=corners.map((_,i)=>corners.map((_,j)=>far2[i][j]<Infinity?j:-1))
  for(let k=0;k<n;k++)for(let i=0;i<n;i++)for(let j=0;j<n;j++){
    const d=far2[i][k]+far2[k][j]
    if(d<far2[i][j]-1e-9){far2[i][j]=d;next[i][j]=next[i][k]}
  }
  return {corners,far:far2,next}
}
let ways:ReturnType<typeof buildWays>|undefined
/** The point to walk to now on the way from a to b. */
export function wayTo(a:Point,b:Point):Point{
  if(open(a,b))return b
  const {corners,far:d}=ways??=buildWays()
  const ends=corners.map(c=>open(c,b)?far(c,b):Infinity)
  let best=Infinity,at:Point=b
  corners.forEach((c,i)=>{
    const first=far(a,c)
    if(first<.25||first>=best||!open(a,c))return
    for(let j=0;j<corners.length;j++){
      const all=first+d[i][j]+ends[j]
      if(all<best){best=all;at=c}
    }
  })
  return at
}

const seen=(m:Man,t:Man)=>clear({u:m.u,v:m.v,h:muzzleHeight},{u:t.u,v:t.v,h:1.5})
const fighting=(m:Man)=>m.state==='in'||m.state==='safe'

/** Places behind a bunker, as team `team` sees it. */
const behind=(team:0|1)=>bunkers.map(k=>[k.u-toward(team)*(k.a+.75),k.v] as Point)
const covers=[behind(0),behind(1)]
function pickGoal(match:Match,i:number):Point{
  const {men,flag}=match,m=men[i],way=toward(m.team),r=match.random
  const near=(u:number,v:number):Point=>{
    // A random one of the three covers nearest to the wished point.
    const list=[...covers[m.team]].sort((a,b)=>far(a,[u,v])-far(b,[u,v]))
    return list[Math.floor(r()*3)]
  }
  if(flag.holder===i)return [way*(base.u+.4),clamp(m.v,-base.b+1,base.b-1)]
  const holder=men[flag.holder]
  if(holder?.team===m.team)// Ahead of the carrier, one on each side.
    return near(holder.u+way*6,holder.v+(m.place%2?4:-4))
  if(holder){
    // The carrier wants our mat.
    if(m.place===3)return near(-way*(base.u-5),0)
    return m.place%2?[holder.u,holder.v]:near((holder.u-way*base.u)/2,holder.v/2)
  }
  const nearest=men.reduce((n,x,j)=>x.team===m.team&&!x.person&&fighting(x)&&x.place!==3&&far([x.u,x.v],[flag.u,flag.v])<far([men[n].u,men[n].v],[flag.u,flag.v])?j:n,i)
  if(nearest===i&&(m.place===0||match.round>360))return [flag.u,flag.v]
  if(m.place===3)return near(-way*9,r()*12-6)
  return near(flag.u-way*(2+r()*4),(m.place%2?1:-1)*(3+r()*6))
}

/** A ball that will pass close: the side to step to. */
function danger(match:Match,m:Man){
  for(const b of match.balls){
    if(b.team===m.team)continue
    const du=m.u-b.u,dv=m.v-b.v,d=Math.hypot(du,dv)
    if(d>11||d<2)continue
    const s=Math.hypot(b.du,b.dv),ahead=(du*b.du+dv*b.dv)/s,side=(du*b.dv-dv*b.du)/s
    if(ahead>0&&Math.abs(side)<.75)return {u:b.dv/s*(side<0?-1:1),v:-b.du/s*(side<0?-1:1)}
  }
}

export function bot(match:Match,i:number):Input{
  const m=match.men[i],k=m.mind,r=match.random
  const input:Input={u:0,v:0,yaw:m.yaw,pitch:m.pitch,fire:false,refill:false}
  if(!fighting(m)){k.target=-1;k.goal=undefined;return input}
  const holds=match.flag.holder===i
  if((match.tick+i)%every===0){
    // Who to shoot at: the carrier before others, the nearer before the farther.
    let best=-1,least=Infinity
    match.men.forEach((t,j)=>{
      if(t.team===m.team||t.state!=='in')return
      const d=far([m.u,m.v],[t.u,t.v]),cost=d*(match.flag.holder===j?.5:1)*(k.target===j?.75:1)
      if(d>skill.sight||cost>=least||!seen(m,t))return
      // At most two bots on one person.
      if(t.person&&match.men.filter((x,n)=>n!==i&&!x.person&&x.team===m.team&&x.mind.target===j).length>1)return
      least=cost;best=j
    })
    if(best!==k.target){
      k.target=best;k.burst=0
      k.react=Math.round(skill.react[0]+r()*(skill.react[1]-skill.react[0]))
    }
    if(!k.goal||match.tick>=k.think||holds||match.flag.holder<0&&m.place===0){
      k.goal=pickGoal(match,i);k.think=match.tick+70+Math.floor(r()*80)
    }
    const ball=!k.dodge&&!holds&&r()<.5?danger(match,m):undefined
    if(ball){k.dodge=18;k.dodgeU=ball.u;k.dodgeV=ball.v}
    const at=wayTo([m.u,m.v],k.goal),d=far(at,[m.u,m.v])
    k.stepU=d>.3?(at[0]-m.u)/d:0;k.stepV=d>.3?(at[1]-m.v)/d:0
    // Arrived: lean out from behind the cover and back.
    if(d<=.3){k.stepV=Math.floor(match.tick/50+i)%2?.5:-.5;if(Math.abs(m.v-k.goal[1])>1.3)k.stepV=Math.sign(k.goal[1]-m.v)*.5}
  }
  if(k.dodge>0)k.dodge--
  input.u=k.dodge?k.dodgeU:k.stepU;input.v=k.dodge?k.dodgeV:k.stepV
  if(k.react>0)k.react--
  if(k.rest>0)k.rest--
  const t=match.men[k.target]
  let yaw=Math.atan2(k.stepV,k.stepU),pitch=0,ready=false
  if(t?.state==='in'&&!k.react){
    if(!k.burst&&!k.rest){
      // A new burst has its own mistake.
      const angle=r()*Math.PI*2,miss=skill.miss[0]+r()*(skill.miss[1]-skill.miss[0])
      k.missYaw=Math.cos(angle)*miss;k.missPitch=Math.sin(angle)*miss*.6
      k.burst=2+Math.floor(r()*3)
    }
    const time=far([m.u,m.v],[t.u,t.v])/gun.speed
    const aim=aimAt(m,t.u+t.vu*time,t.v+t.vv*time,1.35)
    yaw=aim[0]+k.missYaw;pitch=aim[1]+k.missPitch
    ready=k.burst>0
  }else if(Math.hypot(k.stepU,k.stepV)<.6)yaw=m.team?Math.PI:0
  const off=turnTo(m.yaw,yaw)
  input.yaw=m.yaw+clamp(off,-skill.turn,skill.turn);input.pitch=m.pitch+clamp(pitch-m.pitch,-skill.turn,skill.turn)
  if(ready&&Math.abs(off)<.05&&!m.cool&&!m.refill&&m.ammo){
    input.fire=true
    if(!--k.burst)k.rest=45+Math.floor(r()*60)
  }
  input.refill=k.target<0&&m.ammo<5
  return input
}
