import type {Point} from '../types.ts'

// Запорізька дитяча залізниця: 750 mm gauge, opened 19 May 1972. The track
// follows OSM. What is measured and what is guessed: docs/places/children-railway.md.
export const gauge=.75
export const railTop=.3

const distance=(a:Point,b:Point)=>Math.hypot(a[0]-b[0],a[1]-b[1])
const shared:Point[]=[[5316.3,6526.7],[5285.8,6549.4],[5242.5,6581.6],[5207.4,6607.8],[5181.8,6626.8],[5157.2,6645.2],[5025.1,6743.5],[4952.8,6796.5],[4871,6864.9]]
/** The loop south of the junction, both arms as far as anyone can see them. */
const away:Point[]=[[4769.5,6956.2],[4746.6,6979.2],[4730.2,6999],[4716.8,7018.6],[4706.4,7036.4],[4694.9,7058.2],[4685.5,7083.8],[4676.1,7117],
  [4666.1,7169],[4645.9,7283.2],[4636.8,7334.9],[4629.6,7375.3],[4622,7402.9],[4611.4,7432.1],[4591.6,7466.5],[4554.9,7522.8],[4525.5,7583],[4512,7623.9],[4489,7707.4],[4478.2,7778.8]]
const home:Point[]=[[4854.4,6886.4],[4771.9,6958.7],[4748.9,6981.3],[4732.6,7001.6],[4719.8,7020.3],[4709.4,7038.4],[4698.2,7060],[4688.5,7084.6],[4679.5,7117.9],
  [4669,7169.1],[4648.6,7284.1],[4632.4,7375.1],[4628.2,7421.8],[4632.7,7458.8],[4644.5,7487.7],[4695.5,7585.3],[4717.8,7623.1],[4731.2,7649.6],[4746.8,7714.3],[4757.7,7793.1]]
const passing:Point[]=[[5285.8,6549.4],[5277,6559.9],[5269.8,6565.8],[5207.5,6612.9],[5200.3,6618.3],[5181.8,6626.8]]
/** Depot leads. Their last points are the depot gates. */
const yards:Point[][]=[
  [[5157.2,6645.2],[5146.4,6655.3],[5140.3,6662],[5124.5,6678.3],[5108.7,6695.1],[5082.5,6723.1]],
  [[5140.3,6662],[5127.4,6678],[5114.8,6694.3],[5086.7,6726.7]],
  [[5200.3,6618.3],[5173.1,6639.1],[5156.8,6653],[5141.3,6669.2],[5121,6695.1],[5103.9,6718.6]]]

export type Path={points:Point[];starts:number[];length:number}
function path(points:Point[]):Path{
  const starts=[0]
  for(let i=1;i<points.length;i++)starts.push(starts[i-1]+distance(points[i-1],points[i]))
  return {points,starts,length:starts.at(-1)!}
}
/** Point at `s` metres. Past either end the track runs straight on. */
export function along(p:Path,s:number):Point{
  let i=1
  while(i<p.points.length-1&&p.starts[i]<s)i++
  const [a,b]=[p.points[i-1],p.points[i]],t=(s-p.starts[i-1])/(p.starts[i]-p.starts[i-1])
  return [a[0]+(b[0]-a[0])*t,a[1]+(b[1]-a[1])*t]
}
export const outbound=path([...shared,...away])
export const inbound=path([...shared,...home])
/** Main track round the standing carriages by the passing loop. */
export const runRound=path([shared[0],...passing,...shared.slice(5,7)])
const spur=outbound.starts[1]
const westSwitch=outbound.starts[4]
/** How much farther a place west of the loop lies by the passing track. */
const detour=runRound.starts[6]-westSwitch

// The tunnel of 1990 is a heaped mound over the road junction, 80 m. Trains
// drive in at one portal and come out at the other; between them the city
// ground stays as it was and nothing is drawn.
export const mouths=[outbound.starts[6]-6,outbound.starts[7]+9] as const
export const moundLength=17
export const hidden=(s:number)=>s>mouths[0]+7.6&&s<mouths[1]-7.6

export const platform={from:64,to:138,inner:1.35,outer:7.4}
/** The gate on the street side, as the wall runs there. */
export const gate={p:[5292.8,6495.9] as Point,along:[.936,.352] as Point,width:5.4}
/** Кп4-456, the first engine of the line, on its plinth from 1974 to 2024. */
export const plinth={p:[5263.7,6521.4] as Point,yaw:Math.atan2(.6,.8)}

/** Everything that carries rails: [track, from, to]. */
export const laid:readonly (readonly [Path,number,number])[]=[
  [outbound,0,mouths[0]+10],[outbound,mouths[1]-10,outbound.starts[20]],[inbound,inbound.starts[8]+14,inbound.starts[20]],
  [runRound,spur,runRound.starts[6]],...yards.map(p=>{const t=path(p);return [t,0,t.length] as const})]

type Line=(a:Point,b:Point,radius:number,fence?:number)=>void
const here=(x:number,z:number)=>x>4440&&x<5340&&z>6470&&z<7800
export function railBarriers(line:Line){
  for(const [i,s] of mouths.entries()){
    const k=i?-1:1
    line(along(outbound,s+k*7),along(outbound,s+k*(moundLength-5)),4.6)
    const [a,b]=[along(outbound,s-k),along(outbound,s+k)],l=distance(a,b),n:Point=[-(b[1]-a[1])/l,(b[0]-a[0])/l],m=along(outbound,s+k*.5)
    for(const side of [-1,1])line([m[0]+n[0]*side*2.1,m[1]+n[1]*side*2.1],[m[0]+n[0]*side*5,m[1]+n[1]*side*5],.5)
  }
  for(const k of [-1,1]){
    const p:Point=[gate.p[0]+gate.along[0]*k*(gate.width/2+.4),gate.p[1]+gate.along[1]*k*(gate.width/2+.4)]
    line(p,p,.55)
  }
  const c=Math.cos(plinth.yaw)*4.6,s=-Math.sin(plinth.yaw)*4.6
  line([plinth.p[0]-c,plinth.p[1]-s],[plinth.p[0]+c,plinth.p[1]+s],1.35)
}
/** No tree may grow on the track, in the mounds or in the gateway. */
export function railClear(x:number,z:number){
  if(!here(x,z))return false
  if(Math.hypot(x-gate.p[0],z-gate.p[1])<5||Math.hypot(x-plinth.p[0],z-plinth.p[1])<7)return true
  for(const [track,from,to] of laid)for(let i=1;i<track.points.length;i++){
    if(track.starts[i]<from||track.starts[i-1]>to)continue
    const [a,b]=[track.points[i-1],track.points[i]],dx=b[0]-a[0],dz=b[1]-a[1]
    const t=Math.max(0,Math.min(1,((x-a[0])*dx+(z-a[1])*dz)/(dx*dx+dz*dz)))
    if(Math.hypot(x-a[0]-dx*t,z-a[1]-dz*t)<3.4)return true
  }
  return mouths.some((s,i)=>[4,12].some(d=>{const [p,q]=along(outbound,s+(i?-d:d));return Math.hypot(x-p,z-q)<8}))
}

// ---- Timetable ----
// Engine at one end, four carriages behind it. At the platform the engine
// runs round its train by the passing track, as on any line with one loop.
export const carriage=10.9,engine=10.9,cars=4
/** Middle of the carriages at the platform, metres from the buffer stop. */
export const stand=101
const speed=4.4,shunt=1.9,rate=.32
const front=stand+(cars*carriage+engine)/2,back=stand-(cars*carriage+engine)/2
// Four hundred metres outside the map the train is lost in the haze. The real
// loop is 9 km long; here it comes back after half a minute.
const far=outbound.starts[25],farHome=inbound.starts[25]
export type Phase='boarding'|'out'|'gone'|'home'|'arrived'|'draw'|'round'|'join'
const boarding=55,gone=25,arrived=14
export interface Consist{phase:Phase;clock:number;at:number;speed:number}
export const consist=():Consist=>({phase:'boarding',clock:30,at:front,speed:0})
/** Track and distance of the engine's middle and of each carriage. */
export function places({phase,at}:Consist){
  const step=(i:number)=>engine/2+carriage*(i+.5)
  const track=phase==='home'?inbound:outbound
  const cars4=Array.from({length:cars},(_,i)=>
    phase==='out'||phase==='gone'?[outbound,at-step(i)] as const:
    phase==='home'?[inbound,at+step(i)] as const:[outbound,front-step(i)] as const)
  return {engine:[phase==='round'?runRound:track,at] as const,carriages:cars4}
}
const spurEnd=spur-engine*.85,clearWest=westSwitch+engine*.8
const next:Record<Phase,[Phase,number|undefined]>={boarding:['out',undefined],out:['gone',undefined],gone:['home',farHome],
  home:['arrived',undefined],arrived:['draw',undefined],draw:['round',undefined],round:['join',clearWest],join:['boarding',undefined]}
const goal:Partial<Record<Phase,number>>={out:far,home:back,draw:spurEnd,round:clearWest+detour,join:front}
const wait:Partial<Record<Phase,number>>={boarding,gone,arrived}
/** Advances the train. `clear` is how far ahead of the engine is free. */
export function advance(c:Consist,dt:number,clear=Infinity){
  const end=goal[c.phase]
  c.clock+=dt
  if(end===undefined){
    c.speed=0
    if(c.clock<wait[c.phase]!)return
  }else{
    const left=Math.abs(end-c.at),top=c.phase==='out'||c.phase==='home'?speed:shunt
    const free=Math.max(0,Math.min(left+.06,clear-2.5))
    const want=Math.min(top,Math.sqrt(2*rate*free))
    c.speed=clear<3?Math.max(0,c.speed-2.2*dt):Math.max(Math.min(want,c.speed+rate*dt),want<c.speed?Math.max(want,c.speed-2.2*dt):0)
    c.at+=Math.sign(end-c.at)*Math.min(left,c.speed*dt)
    if(Math.abs(end-c.at)>.05)return
  }
  const [phase,at]=next[c.phase]
  c.phase=phase;c.clock=0;c.speed=0
  if(at!==undefined)c.at=at
}
/** Where the train may turn back unseen: past the junction, all of it farther than `reach` from the viewer. */
export function turnBack(x:number,z:number,reach:number){
  const least=inbound.starts[8]+70,most=farHome
  for(let at=least;at<most;at+=20)
    if([0,25,50].every(d=>{const [p,q]=along(inbound,at+d);return Math.hypot(p-x,q-z)>reach}))return at
  return most
}
/** -1 when the engine heads for the buffer stop. */
export const heading=({phase}:Consist)=>phase==='home'||phase==='arrived'||phase==='draw'||phase==='join'?-1:1

export const railRegions=[
  {id:'children-railway-tracks',points:laid.flatMap(([p,from,to])=>p.points.filter((_,i)=>p.starts[i]>=from-1&&p.starts[i]<=to+1)),margin:6},
  {id:'children-railway-sleepers',points:laid.flatMap(([p,from,to])=>p.points.filter((_,i)=>p.starts[i]>=from-1&&p.starts[i]<=to+1)),margin:4},
  {id:'children-railway-station',points:[along(outbound,platform.from),along(outbound,platform.to)],margin:12},
  {id:'children-railway-gate',points:[gate.p],margin:6},
  {id:'children-railway-engine',points:[plinth.p],margin:9},
  {id:'children-railway-portals',points:mouths.map(s=>along(outbound,s)),margin:22}] as const satisfies readonly {id:string;points:readonly Point[];margin:number}[]
