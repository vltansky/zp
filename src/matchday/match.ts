import type {Matrix4} from 'three'
import type {ScoreInfo} from '../arenaPlan.ts'
import {random} from './stadium.ts'

// The Ukrainian Super Cup of 4 July 2010 at Slavutych Arena: Shakhtar 7–1
// Tavriya, referee Andriy Shandor. Line-ups, goals and substitutions are the
// real ones; the play between them is scripted. Each half is planned once,
// as a list of ball flights and of short tasks for the players; everything
// else is a function of the clock, so the match can be sought to any minute.
// Coordinates: u across the pitch to the east, v along it to the south, in
// metres from the centre spot. Goals at v = ±52.5.

export const secondsPerMinute=390/45
/** The second half runs on briefly after Rac's goal in the 90th minute. */
const halfMinutes=[45,45.75],halves=halfMinutes.map(m=>m*secondsPerMinute),pause=40
const starts={half:halves[0],second:halves[0]+pause,full:halves[0]+pause+halves[1]}
export const loopLength=starts.full+pause
const kickoffAt=1,R=.11,line=52.5,tunnel:Vec=[-41,-2]

type Vec=[number,number]
type Member={number:number;name:string}
type Role={base:Vec;line:0|1|2|3;players:Member[];sub?:number;fullback?:boolean;wide?:boolean}
// Own frame of a team: x to its right, y towards the goal it attacks.
const m=(number:number,name:string):Member=>({number,name})
const teams:{name:string;board:string;roles:Role[]}[]=[
  {name:'Шахтар',board:'ШАХТАР',roles:[
    {base:[0,-47],line:0,players:[m(30,'Пятов')]},
    {base:[19,-30],line:1,fullback:true,players:[m(33,'Срна')]},
    {base:[7,-36],line:1,players:[m(36,'Чижов')]},
    {base:[-7,-36],line:1,players:[m(44,'Ракицький')]},
    {base:[-19,-30],line:1,fullback:true,players:[m(26,'Резван Рац')]},
    {base:[6,-19],line:2,players:[m(3,'Гюбшман'),m(15,'Степаненко')],sub:58},
    {base:[-6,-18],line:2,players:[m(7,'Фернандінью')]},
    {base:[21,-5],line:3,wide:true,players:[m(20,'Дуглас Коста')]},
    {base:[0,-8],line:2,players:[m(8,'Жадсон'),m(29,'Алекс Тейшейра')],sub:68},
    {base:[-21,-5],line:3,wide:true,players:[m(10,'Вілліан')]},
    {base:[0,-1.5],line:3,players:[m(21,'Олександр Гладкий'),m(9,'Луїс Адріану')],sub:70},
  ]},
  {name:'Таврія',board:'ТАВРІЯ',roles:[
    {base:[0,-47],line:0,players:[m(1,'Старцев')]},
    {base:[19,-31],line:1,fullback:true,players:[m(30,'Гуменюк')]},
    {base:[7,-37],line:1,players:[m(11,'Монахов')]},
    {base:[-7,-37],line:1,players:[m(38,'Курілов')]},
    {base:[-19,-31],line:1,fullback:true,players:[m(3,'Кашевський')]},
    {base:[21,-15],line:2,wide:true,players:[m(8,'Корнєв')]},
    {base:[6,-17],line:2,players:[m(19,'Галюза'),m(18,'Матяж')],sub:46},
    {base:[-6,-17],line:2,players:[m(22,'Любенович')]},
    {base:[-21,-15],line:2,wide:true,players:[m(27,'Голайдо')]},
    {base:[5,-3],line:3,players:[m(9,'Ковпак'),m(10,'Ідахор')],sub:61},
    {base:[-5,-3],line:3,players:[m(28,'Максим Фещук'),m(20,'Гігіадзе')],sub:71},
  ]},
]
/** Every number on a back tonight, in the order of the number sheet. */
export const shirtNumbers=[...new Set(teams.flatMap(t=>t.roles.flatMap(r=>r.players.map(p=>p.number))))].sort((a,b)=>a-b)
export const teamNames=teams.map(t=>t.name),boardNames=teams.map(t=>t.board)
const referee='Андрій Шандор'
export type Goal={minute:number;team:0|1;role:number;name:string;score:[number,number]}
const goals:Goal[]=([[2,0,10],[32,1,10],[35,0,8],[51,0,10],[67,0,9],[78,0,10],[85,0,10],[90,0,4]] as const).map(([minute,team,role],i,all)=>{
  const upTo=all.slice(0,i+1)
  return {minute,team,role,name:'',score:[upTo.filter(g=>g[1]===0).length,upTo.filter(g=>g[1]===1).length] as [number,number]}
})
for(const g of goals)g.name=memberAt(g.team*11+g.role,g.minute).name
function memberAt(p:number,minute:number){
  const role=teams[p<11?0:1].roles[p%11]
  return role.sub!==undefined&&minute>=role.sub?role.players[1]:role.players[0]
}

const clamp=(x:number,a:number,b:number)=>Math.max(a,Math.min(b,x))
const smooth=(x:number)=>{x=clamp(x,0,1);return x*x*(3-2*x)}
const mix=(a:Vec,b:Vec,w:number):Vec=>[a[0]+(b[0]-a[0])*w,a[1]+(b[1]-a[1])*w]
const dist=(a:Vec,b:Vec)=>Math.hypot(b[0]-a[0],b[1]-a[1])
const unit=(a:Vec,b:Vec):Vec=>{const d=dist(a,b)||1;return [(b[0]-a[0])/d,(b[1]-a[1])/d]}
const inside=(p:Vec):Vec=>[clamp(p[0],-33,33),clamp(p[1],-50.5,50.5)]
const teamOf=(p:number)=>p<11?0:1
/** +1 when the team attacks the south goal. Shakhtar does in the first half. */
const way=(team:number,half:number)=>(team===0)===(half===0)?1:-1
const toArena=(team:number,half:number,[x,y]:Vec):Vec=>{const d=way(team,half);return [-d*x,d*y]}
const toOwn=toArena

// Where a player stands when nothing is asked of him: his line of the
// formation moved with the ball, wider and higher in possession, compact and
// pressing the ball without it. `poss` is his team's share of the ball.
function anchor(p:number,half:number,ball:Vec,poss:number,s:number):Vec{
  if(p===22){
    // The referee runs the diagonal, clear of the ball.
    const w:Vec=[clamp(ball[0]*.35-ball[1]*.3,-24,24)+1.2*Math.sin(s*.31),clamp(ball[1]*.78,-36,36)+1.5*Math.sin(s*.23)]
    const d=dist(w,ball)
    return d<9?mix(ball,w,9/Math.max(d,.1)):w
  }
  const team=teamOf(p),role=teams[team].roles[p%11],[bx,by]=toOwn(team,half,ball)
  let [x,y]=role.base
  const seed=p*1.7
  if(role.line===0){
    x=clamp(bx*.16,-3,3);y=-51+9*smooth((by+10)/50)
  }else{
    const k=[0,.5,.6,.55][role.line],push=[0,9,9,8][role.line],drop=[0,2,4,5][role.line]
    y+=k*by+poss*push-(1-poss)*drop
    if(role.fullback)y+=9*poss*smooth((by-5)/25)
    x=x*(.84+.28*poss)+.32*bx
    if(role.wide)x*=1-.28*poss*smooth((by-22)/16)
    y=clamp(y,-49,[0,22,38,44][role.line])
    x+=1.3*Math.sin(s*.37+seed);y+=1.7*Math.sin(s*.29+seed*1.9)
    if(poss<1){
      const dx=bx-x,dy=by-1.6-y,d=Math.hypot(dx,dy),pull=(1-poss)*.72*Math.exp(-d*d/(2*9*9))
      x+=dx*pull;y+=dy*pull
    }
    x=clamp(x,-32.5,32.5)
  }
  return toArena(team,half,[x,y])
}
/** The line-up for a kick-off by `kicker`: everyone in his own half, the
 * other side outside the centre circle. */
function kickoffSpot(p:number,half:number,kicker:number):Vec{
  if(p===22)return [-6,4]
  const team=teamOf(p),role=teams[team].roles[p%11]
  let [x,y]=role.base
  y=Math.min(y,-1.4)
  if(team===kicker&&p%11===10)[x,y]=[.35,-.45]
  else if(team===kicker&&p%11===(team?9:8))[x,y]=[team?2.6:-2.4,-.9]
  else if(team!==kicker){const d=Math.hypot(x,y);if(d<9.8){x*=9.8/d;y*=9.8/d}}
  return toArena(team,half,[x,y])
}

type Kind='rest'|'dribble'|'ground'|'loft'|'shot'|'net'|'hold'
type Seg={t0:number;t1:number;kind:Kind;a:Vec;b:Vec;h0:number;h1:number;apex:number}
type Pose='kick'|'pass'|'slide'|'trip'|'celebrate'|'dive'|'clap'
type Task={start:number;full:number;hold:number;end:number;p:Vec;carry?:Seg;face?:Vec;pose?:Pose;from?:number;to?:number;roll?:number}
type Event={t:number;kind:'goal'|'save'|'miss';team:number}
/** `scored`: when each goal of the half crosses the line, in seconds of the half. */
type Half={segs:Seg[];tasks:Task[][];poss:{t:number;team:number}[];restarts:{from:number;kick:number;team:number}[];events:Event[];scored:Map<Goal,number>}

function ballOn(seg:Seg,t:number):[number,number,number]{
  const span=seg.t1-seg.t0,k=span>0?clamp((t-seg.t0)/span,0,1):1
  let s=k,h=R
  if(seg.kind==='rest')s=0
  else if(seg.kind==='ground')s=(2*k-.7*k*k)/1.3
  else if(seg.kind==='net'){s=1-(1-k)*(1-k);h=Math.max(R,seg.h0*(1-k)*(1-k)+R)}
  if(seg.kind==='loft'||seg.kind==='shot'||seg.kind==='hold')h=seg.h0+(seg.h1-seg.h0)*k+4*seg.apex*k*(1-k)
  let [u,v]=mix(seg.a,seg.b,s)
  if(seg.kind==='dribble'){
    // Touched ahead every half second or so, then caught up with.
    const d=unit(seg.a,seg.b),touches=Math.max(1,Math.round(span/.55)),ahead=.35*(.5-.5*Math.cos(k*touches*Math.PI*2))
    u+=d[0]*ahead;v+=d[1]*ahead
  }
  return [u,h,v]
}

function plan(half:0|1):Half{
  const r=random(2010+half*7)
  const segs:Seg[]=[],tasks:Task[][]=Array.from({length:23},()=>[]),poss:Half['poss']=[],restarts:Half['restarts']=[],events:Event[]=[]
  const scored=new Map<Goal,number>()
  const first=half?45:0,length=halves[half],at=(minute:number)=>(minute-first)*secondsPerMinute
  let t=0,ball:Vec=[0,0],carrier=-1,team=-1
  // Substitutes leave by the benches on the west touchline.
  const away:{p:number;from:number;to:number}[]=[]
  teams.forEach((tm,k)=>tm.roles.forEach((role,i)=>{
    if(role.sub===undefined||role.sub<first||role.sub>=first+halfMinutes[half])return
    const p=k*11+i,ts=at(role.sub)
    tasks[p].push({start:ts-8,full:ts-1.5,hold:ts+1,end:ts+7,p:[-33.4,k?2:-2]})
    away.push({p,from:ts-10,to:ts+7})
  }))
  const busy=(p:number,time:number)=>away.some(a=>a.p===p&&time>a.from&&time<a.to)
  const own=(p:Vec)=>toOwn(team,half,p)
  const spot=(p:number,b:Vec,holder:number,time:number)=>anchor(p,half,b,teamOf(p)===holder?1:0,time)
  const push=(seg:Omit<Seg,'t0'>)=>{const s={t0:t,...seg};segs.push(s);return s}
  const take=(p:number,x:Task)=>{tasks[p].push(x)}
  const own2=(team:number)=>{if(team!==poss.at(-1)?.team)poss.push({t,team})}
  const passTime=(a:Vec,b:Vec,loft:boolean)=>loft?dist(a,b)/17+.35:dist(a,b)/13+.2

  function kick(p:number,dir:Vec){
    const foot:Vec=[ball[0]-dir[0]*.42,ball[1]-dir[1]*.42]
    take(p,{start:t-.3,full:t,hold:t+.12,end:t+1.3,p:foot,face:dir,pose:'kick',from:t-.22,to:t+.2})
  }
  function pass(to:number,point:Vec,loft=false,lift=R){
    const dir=unit(ball,point),span=passTime(ball,point,loft)
    push({t1:t+span,kind:loft?'loft':'ground',a:ball,b:point,h0:lift,h1:R,apex:loft?1+dist(ball,point)*.11:0})
    if(carrier>=0)kick(carrier,dir)
    take(to,{start:t,full:t+span,hold:t+span+.05,end:t+span+1,p:[point[0]-dir[0]*.4,point[1]-dir[1]*.4],face:[-dir[0],-dir[1]]})
    t+=span;ball=point;carrier=to
    if(teamOf(to)!==team){team=teamOf(to);own2(team)}
  }
  function dribble(span:number,to:Vec){
    const seg=push({t1:t+span,kind:'dribble',a:ball,b:to,h0:R,h1:R,apex:0})
    take(carrier,{start:t,full:t+Math.min(.35,span*.5),hold:t+span,end:t+span+.4,p:to,carry:seg})
    t+=span;ball=to
  }
  function ahead(span:number):Vec{
    const [x,y]=own(ball),step=span*(3.4+r()*2.4),side=(r()-.5)*.9-x/60
    return inside(toArena(team,half,[x+step*side,Math.min(44,y+step*Math.sqrt(1-side*side))]))
  }
  /** A teammate to pass to, nearer the goal the larger `bias`. */
  function choose(bias:number,skip=-1):{to:number;point:Vec}{
    const options:{p:number;at:Vec;w:number}[]=[],[,by]=own(ball)
    for(let i=1;i<11;i++){
      const p=team*11+i
      if(p===carrier||p===skip||busy(p,t))continue
      const a=spot(p,ball,team,t),d=dist(a,ball),[,ay]=own(a)
      if(d<6)continue
      options.push({p,at:a,w:Math.exp(-(((d-17)/13)**2))*Math.exp(bias*(ay-by)/14)*(.4+r())})
    }
    if(r()<.04||!options.length)options.push({p:team*11,at:spot(team*11,ball,team,t),w:1})
    let x=r()*options.reduce((s,o)=>s+o.w,0),pick=options[0]
    for(const o of options)if((x-=o.w)<=0){pick=o;break}
    const [ax,ay]=own(pick.at)
    return {to:pick.p,point:inside(toArena(team,half,[ax+(r()-.5)*4,ay+(bias>0?1+r()*4:r()*2-1)]))}
  }
  /** The pass is cut out by the opponent nearest its line. */
  function lose(toward=-1){
    const {point}=choose(.6),cut=mix(ball,point,.45+.35*r()),other=toward>=0?toward:1-team
    let best=-1,near=Infinity
    for(let i=1;i<11;i++){
      const p=other*11+i,d=dist(spot(p,cut,team,t),cut)
      if(!busy(p,t)&&d<near){near=d;best=p}
    }
    pass(best,mix(cut,spot(best,cut,team,t),.35))
  }
  function keeperBall(keeper:number,from:Vec,lift:number){
    carrier=keeper;team=teamOf(keeper);own2(team)
    const {to,point}=choose(.8)
    pass(to,point,dist(from,point)>24||lift>.5,lift)
  }
  function shoot(outcome:Event['kind'],arrive?:number,target?:Vec,height=.3+r()*1.6){
    const d=way(team,half),goal=d*line,[x]=own(ball)
    const aim:Vec=target??(outcome==='miss'?[(r()<.5?-1:1)*(4.1+r()*2.4),goal+d*2.6]:[(x>0?1:-1)*-d*(.8+r()*2.1),goal-(outcome==='save'?d*.8:0)])
    if(outcome==='miss'&&r()<.3){aim[0]=(r()-.5)*5;height=2.7+r()*.9}
    const span=arrive!==undefined?Math.max(.35,arrive-t):dist(ball,aim)/24+.08
    kick(carrier,unit(ball,aim))
    push({t1:t+span,kind:'shot',a:ball,b:aim,h0:R,h1:height,apex:.15+dist(ball,aim)*.012})
    const shooter=team,keeper=(1-team)*11,eye=spot(keeper,ball,team,t)
    const lateral=aim[0]-eye[0],side=Math.sign(lateral)||1
    if(outcome==='save'){
      const dive=Math.abs(lateral)>1
      take(keeper,{start:t,full:t+span,hold:t+span+1.6,end:t+span+2.6,p:dive?[aim[0]-side*.9,aim[1]]:aim,face:[0,-d],
        ...(dive?{pose:'dive' as const,from:t+span*.3,to:t+span+1.5,roll:side}:{})})
    }else if(outcome==='goal'&&Math.abs(lateral)>.8){
      // Beaten: a late dive that falls short of the ball.
      take(keeper,{start:t+span*.25,full:t+span,hold:t+span+1.2,end:t+span+2.4,p:[eye[0]+side*Math.min(Math.abs(lateral),2.2)*.5,aim[1]-d*.6],
        face:[0,-d],pose:'dive',from:t+span*.45,to:t+span+1.4,roll:side*.85})
    }
    t+=span;ball=aim
    events.push({t,kind:outcome,team:shooter})
    if(outcome==='save'){
      push({t1:t+1.1,kind:'hold',a:ball,b:ball,h0:height,h1:.5,apex:0})
      t+=1.1
      push({t1:t+1.2,kind:'hold',a:ball,b:ball,h0:.5,h1:1.05,apex:0})
      t+=1.2
      keeperBall(keeper,ball,1.05)
    }else if(outcome==='miss'){
      const out:Vec=[aim[0]+(aim[0]-eye[0])*.15,aim[1]+d*4]
      push({t1:t+.9,kind:'net',a:ball,b:[out[0],clamp(out[1],-57,57)],h0:height,h1:R,apex:0})
      t+=.9
      push({t1:t+1.6,kind:'rest',a:[out[0],clamp(out[1],-57,57)],b:out,h0:R,h1:R,apex:0})
      t+=1.6
      // A goal kick from the edge of the six-yard box.
      ball=[(r()-.5)*9,goal-d*5.5]
      push({t1:t+3,kind:'rest',a:ball,b:ball,h0:R,h1:R,apex:0})
      take(keeper,{start:t-1,full:t+2.6,hold:t+3,end:t+3.5,p:[ball[0],ball[1]+d*.5],face:[0,-d]})
      t+=3
      keeperBall(keeper,ball,R)
    }
  }
  function possession(limit:number){
    const n=3+Math.floor(r()*5)
    for(let i=0;i<n&&t<limit;i++){
      if(r()<.6){const span=.5+r()*1.5;dribble(span,ahead(span))}
      if(own(ball)[1]>18&&r()<.45){shoot(r()<.5?'save':'miss');return}
      if(r()<.13){lose();return}
      const {to,point}=choose(.9),far=dist(ball,point)
      pass(to,point,far>30||far>18&&r()<.15)
    }
    if(t<limit)lose()
  }
  function kickoff(kicker:number,time:number,from:number){
    restarts.push({from,kick:time,team:kicker})
    push({t1:time,kind:'rest',a:[0,0],b:[0,0],h0:R,h1:R,apex:0})
    t=time;ball=[0,0];team=kicker;own2(kicker)
    const taker=kicker*11+10,mate=kicker*11+(kicker?7:6)
    take(taker,{start:time-6,full:time-.4,hold:time,end:time+.6,p:kickoffSpot(taker,half,kicker)})
    carrier=taker
    pass(mate,toArena(kicker,half,[kicker?4:-4,-10]))
  }
  function score(g:Goal,when:number){
    const scorer=g.team*11+g.role,d=way(g.team,half),goal=d*line
    if(team!==g.team){lose(g.team)}
    if(carrier===scorer){const {to,point}=choose(.5,scorer);pass(to,point)}
    // Where the scorer meets the last pass, in his own frame.
    const [sx,sy]=g.team===1?[(r()-.5)*8,line-11]:g.role===8?[(r()-.5)*8,line-19]:g.role===9?[-(8+r()*4),line-14]:
      g.role===4?[-(6+r()*4),line-17]:[(r()-.5)*10,line-(10+r()*5)]
    const meet=toArena(g.team,half,[sx,sy]),target:Vec=[(sx>0?1:-1)*-d*(.7+r()*2.1),goal],height=.25+r()*1.75
    const strike=dist(meet,target)/24+.08,touch=.55
    const left=()=>when-t-strike-touch-passTime(ball,meet,dist(ball,meet)>30)
    while(left()>4.5){
      if(r()<.55){const span=.4+r()*1;dribble(span,ahead(span))}
      if(left()<4.5)break
      const {to,point}=choose(1.6,scorer)
      pass(to,point,dist(ball,point)>30)
    }
    if(left()>2.2){
      // Keep the ball: a short pass square.
      const {to,point}=choose(.2,scorer)
      if(passTime(ball,point,false)<left()-.8)pass(to,point)
    }
    const spare=left()
    if(spare>.15){
      const room=Math.max(0,dist(ball,meet)-9),go=Math.min(room,spare*4.2)
      dribble(spare,go>.5?mix(ball,meet,go/dist(ball,meet)):ball)
    }
    // The scorer starts his run before the ball is played.
    const [mx,my]=toOwn(g.team,half,meet)
    take(scorer,{start:t-4.5,full:t,hold:t+.1,end:t+1,p:toArena(g.team,half,[mx*.9,my-3])})
    pass(scorer,meet,dist(ball,meet)>30)
    const step=when-t-strike
    if(step>.15)dribble(step,mix(ball,target,1.2/dist(ball,target)))
    shoot('goal',Math.max(when,t+.3),target,height)
    // Into the net, and the celebration by the nearest corner of the fans' side.
    const tg=t,rest:Vec=[ball[0],goal+d*1.5]
    scored.set(g,tg)
    push({t1:t+.45,kind:'net',a:ball,b:rest,h0:height,h1:R,apex:0})
    t+=.45
    push({t1:tg+7,kind:'rest',a:rest,b:rest,h0:R,h1:R,apex:0})
    t=tg+7
    const north=goal<0,wing=Math.sign(ball[0])||1
    const party:Vec=north?[wing*24,-48.5]:[wing*31,d*38]
    take(scorer,{start:tg+.05,full:tg+3.4,hold:tg+7.5,end:tg+10,p:party,pose:'celebrate',from:tg+.05,to:tg+7.5})
    const mates=Array.from({length:10},(_,i)=>g.team*11+1+i).filter(p=>p!==scorer&&!busy(p,tg))
      .map(p=>({p,d:dist(spot(p,ball,g.team,tg),party)})).sort((a,b)=>a.d-b.d).slice(0,5)
    mates.forEach(({p},i)=>{
      const a=i*1.3+r()*.5,ring:Vec=[party[0]+Math.cos(a)*1.3,party[1]+Math.sin(a)*1.3]
      take(p,{start:tg+.5+i*.3,full:tg+4.2+i*.3,hold:tg+7.6,end:tg+10.5,p:ring,face:unit(ring,party),pose:'celebrate',from:tg+3.2,to:tg+7.5})
    })
    kickoff(1-g.team,tg+14,tg)
  }

  kickoff(half,kickoffAt,-1e9)
  for(const g of goals.filter(g=>g.minute>=first&&g.minute<first+halfMinutes[half])){
    const when=at(g.minute)
    while(when-t>24)possession(when-16)
    score(g,when)
  }
  while(t<length-5)possession(length-3)
  push({t1:1e9,kind:'rest',a:ball,b:ball,h0:R,h1:R,apex:0})
  for(const list of tasks)list.sort((a,b)=>a.start-b.start)
  return {segs,tasks,poss,restarts,events,scored}
}

function last<X>(list:X[],key:(x:X)=>number,t:number){
  let lo=0,hi=list.length-1,found=-1
  while(lo<=hi){const mid=(lo+hi)>>1;if(key(list[mid])<=t){found=mid;lo=mid+1}else hi=mid-1}
  return found
}

type Phase='first'|'halftime'|'second'|'fulltime'
export type Figure={u:number;v:number;visible:boolean;number:number;kit:number;pose?:Pose;poseAt:number;roll:number;face?:Vec
  /** Holds something in front of the chest and points it this far up, in radians. */
  hold?:number;/** On bent knees. */crouch?:boolean}
export type MatchState={phase:Phase;minute:number;half:0|1;clock:string;score:[number,number];lastGoal?:Goal;
  ball:[number,number,number];
  /** Drawn larger for somebody who has to play it. */
  ballSize?:number;figures:Figure[];
  /** Where the hands that hold and the head of a figure are this frame, for what it carries and wears. */
  gear?:(i:number,hands:Matrix4,head:Matrix4)=>void;mood:{home:number;away:number;roarHome:number;roarAway:number;north:number;south:number}}

export function createMatch(){
  const halvesPlan=[plan(0),plan(1)]
  const figures:Figure[]=Array.from({length:23},()=>({u:0,v:0,visible:true,number:0,kit:0,poseAt:0,roll:0}))
  const blank:Figure={u:0,v:0,visible:true,number:0,kit:0,poseAt:0,roll:0}
  const ballAt=(h:Half,s:number)=>ballOn(h.segs[Math.max(0,last(h.segs,g=>g.t0,s))],s)
  function share(h:Half,team:number,s:number){
    const i=last(h.poss,c=>c.t,s)
    if(i<0)return 0
    const now=h.poss[i].team===team?1:0,before=i?h.poss[i-1].team===team?1:0:now
    return before+(now-before)*smooth((s-h.poss[i].t)/1.5)
  }
  /** Weight of the kick-off line-up, and who kicks off. */
  function restart(h:Half,s:number):[number,number]{
    const i=last(h.restarts,x=>x.from,s)
    if(i<0)return [0,0]
    const x=h.restarts[i],up=x.from<0?1:smooth((s-x.from-2.5)/5.5)
    return [up*(1-smooth((s-x.kick)/2)),x.team]
  }
  function target(k:Task,s:number):Vec{
    if(!k.carry)return k.p
    const seg=k.carry,span=seg.t1-seg.t0,w=span>0?clamp((s-seg.t0)/span,0,1):1,d=unit(seg.a,seg.b),c=mix(seg.a,seg.b,w)
    return [c[0]-d[0]*.55,c[1]-d[1]*.55]
  }
  const weight=(k:Task,s:number)=>s<k.full?smooth((s-k.start)/Math.max(.01,k.full-k.start)):s<k.hold?1:1-smooth((s-k.hold)/Math.max(.01,k.end-k.hold))
  function person(h:Half,half:0|1,p:number,s:number,ball:Vec,f:Figure){
    const [kw,kicker]=restart(h,s)
    let at=anchor(p,half,ball,p===22?0:share(h,teamOf(p),s),s)
    if(kw>0)at=mix(at,kickoffSpot(p,half,kicker),kw)
    f.pose=undefined;f.face=undefined;f.roll=0;f.poseAt=0
    const list=h.tasks[p],top=last(list,k=>k.start,s),live:Task[]=[]
    for(let i=top;i>=0&&i>top-5;i--)if(s<list[i].end)live.unshift(list[i])
    for(const k of live){
      const w=weight(k,s)
      at=mix(at,target(k,s),w)
      if(k.face&&w>.5)f.face=k.face
      if(k.pose&&s>=k.from!&&s<k.to!){
        f.pose=k.pose;f.poseAt=(s-k.from!)/(k.to!-k.from!)
        if(k.pose==='dive')f.roll=k.roll!*smooth((s-k.from!)/.3)*(1-smooth((s-k.to!+.6)/.6))
      }
    }
    f.u=at[0];f.v=at[1]
  }
  function dress(f:Figure,p:number,minute:number){
    f.visible=true
    if(p===22){f.kit=4;f.number=-1;return}
    const team=teamOf(p)
    f.kit=team*2+(p%11===0?1:0)
    f.number=shirtNumbers.indexOf(memberAt(p,minute).number)
  }
  function inHalf(half:0|1,s:number,minute:number){
    const h=halvesPlan[half],b=ballAt(h,s),ground:Vec=[b[0],b[2]]
    figures.forEach((f,p)=>{person(h,half,p,s,ground,f);dress(f,p,minute)})
    return b
  }
  // Half time and full time: off to the tunnel and back, or to the fans.
  function walkOff(half:0|1,s:number,minute:number,party:boolean){
    const h=halvesPlan[half],end=halves[half]
    figures.forEach((f,p)=>{
      person(h,half,p,end,[ballAt(h,end)[0],ballAt(h,end)[2]],blank)
      const from:Vec=[blank.u,blank.v],delay=(p%11)*.3,team=p===22?2:teamOf(p)
      // Back to the next kick-off: the second half's, or the first one's again.
      const back=half?0:1
      person(halvesPlan[back],back,p,0,[0,0],blank)
      const home:Vec=[blank.u,blank.v]
      dress(f,p,minute);f.pose=undefined;f.face=undefined;f.roll=0;f.poseAt=0
      let at:Vec
      if(party&&team===0){
        const fans:Vec=[(p-5)*2.6,-44+Math.abs(p-5)*.25]
        at=mix(from,fans,smooth((s-delay)/9))
        if(s>2&&s<15)f.pose='celebrate'
        else if(s>=15&&s<25){f.pose='clap';f.face=[0,-1]}
        if(s>27)at=mix(fans,home,smooth((s-27-delay)/11))
      }else{
        at=mix(from,tunnel,smooth((s-delay)/16))
        if(s>17+delay*.5&&s<26+delay*.3)f.visible=false
        if(s>=26+delay*.3)at=mix(tunnel,home,smooth((s-26-delay*.3)/12))
      }
      f.u=at[0];f.v=at[1]
    })
  }
  function mood(half:0|1,s:number,ball:[number,number,number]){
    const h=halvesPlan[half],o={home:0,away:0,roarHome:0,roarAway:0,north:.3,south:.2}
    const add=(team:number,x:number)=>{if(team===0)o.home+=x;else o.away+=x}
    for(const e of h.events){
      const dt=s-e.t
      if(dt<-3||dt>16)continue
      if(dt<0)add(e.team,.6*(1+dt/3))
      else if(e.kind==='goal'){
        add(e.team,1.6*Math.exp(-dt/7));add(1-e.team,-.9*Math.exp(-dt/4))
        if(e.team===0)o.roarHome+=.14*Math.exp(-dt/6);else o.roarAway+=.14*Math.exp(-dt/6)
        const burn=dt<10?1:1-(dt-10)/6
        if(e.team===0)o.north=Math.max(o.north,burn);else o.south=Math.max(o.south,burn)
      }else{add(e.team,-.7*Math.exp(-dt/1.5));add(1-e.team,.3*Math.exp(-dt/2))}
    }
    // Anticipation: the side with the ball near the other goal.
    const i=last(h.poss,c=>c.t,s)
    if(i>=0){const team=h.poss[i].team,y=toOwn(team,half,[ball[0],ball[2]])[1];add(team,.45*smooth((y-17)/20))}
    return o
  }
  const pad=(n:number)=>String(Math.max(0,n)).padStart(2,'0')+'\''
  /** `T` in seconds of the loop, from the first kick-off to the end of the party. */
  function state(T:number):MatchState{
    T=((T%loopLength)+loopLength)%loopLength
    let phase:Phase,minute:number,half:0|1,ball:[number,number,number],clock:string
    let md:MatchState['mood']
    if(T<starts.half){
      phase='first';half=0;minute=T/secondsPerMinute;ball=inHalf(0,T,minute);clock=pad(Math.floor(minute));md=mood(0,T,ball)
    }else if(T<starts.second){
      phase='halftime';half=0;minute=45;walkOff(0,T-starts.half,45.5,false);ball=[0,R,0];clock='ПЕРЕРВА'
      md={home:-.15,away:-.15,roarHome:0,roarAway:0,north:.3,south:.2}
    }else if(T<starts.full){
      const s=T-starts.second
      phase='second';half=1;minute=45+s/secondsPerMinute;ball=inHalf(1,s,minute);clock=pad(Math.min(90,Math.floor(minute)));md=mood(1,s,ball)
    }else{
      const s=T-starts.full
      phase='fulltime';half=1;minute=45+halfMinutes[1];walkOff(1,s,minute,true);ball=[0,R,0];clock='90\''
      const party=1-smooth((s-22)/6)
      md={home:1.2*party,away:-.5*party,roarHome:.12*party,roarAway:0,north:.3+.7*party,south:.2}
    }
    const lastGoal=goals.filter(g=>goalReached(g,T)).at(-1)
    return {phase,minute,half,clock,score:lastGoal?[...lastGoal.score]:[0,0],lastGoal,ball,figures,mood:md}
  }
  // A goal counts once the ball has crossed the line.
  function goalReached(g:Goal,T:number){
    const half=g.minute<45?0:1,s=half?T-starts.second:T
    if(T>=(half?starts.full:starts.half))return true
    return s>=(halvesPlan[half].scored.get(g)??Infinity)
  }
  /** Loop time for a match minute: 0–45 the first half, 45–90.75 the second, beyond it the party. */
  function at(minute:number){
    if(minute<45)return Math.max(0,minute)*secondsPerMinute
    if(minute<45+halfMinutes[1])return starts.second+(minute-45)*secondsPerMinute
    return Math.min(loopLength-.01,starts.full+(minute-45-halfMinutes[1])*secondsPerMinute)
  }
  return {state,at,goals}
}
/** The south stand's score screen: a sign of the stadium, in Ukrainian. */
export const boardInfo=(s:MatchState):ScoreInfo=>({homeName:boardNames[0],awayName:boardNames[1],clock:s.clock,
  subtitle:s.phase==='fulltime'?'КІНЕЦЬ МАТЧУ':'СУПЕРКУБОК УКРАЇНИ 2010'})
