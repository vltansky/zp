import type {Point} from './types.ts'
import {pools,type Waterway} from './waterway.ts'

// Axes of the three open reaches, from the dam outwards. They were traced
// through the middle of the mapped water (data/city.json) with the shoals,
// piers and pylon of waterway.ts cut out, then checked by qa/boatRoutes.spec.ts.
// These are game lanes, not a survey of the real fairway.
const axes={
 // New Dnipro, from below the dam past the city to the southern map edge.
 east:[
  [-2331,-1497],[-2395,-1329],[-2347,-1159],[-2286,-990],[-2231,-818],[-2182,-645],[-2191,-474],[-2135,-303],
  [-2076,-133],[-2014,36],[-1949,204],[-1883,371],[-1809,535],[-1753,706],[-1673,863],[-1551,996],[-1427,1126],
  [-1300,1253],[-1167,1375],[-1030,1492],[-890,1605],[-749,1717],[-610,1831],[-475,1950],[-343,2073],[-217,2201],
  [-96,2334],[18,2473],[125,2618],[224,2768],[319,2921],[470,2999],[647,3031],[825,3059],[1004,3085],[1181,3116],
  [1355,3159],[1526,3216],[1691,3288],[1849,3374],[2000,3473],[2143,3582],[2279,3700],[2411,3822],[2540,3947],
  [2668,4074],[2794,4203],[2918,4333],[3037,4468],[3149,4609],[3252,4756],[3344,4911],[3425,5072],[3493,5239],
  [3549,5409],[3596,5583],[3634,5759],[3666,5936],[3693,6114],[3718,6293],[3742,6471],[3768,6649],[3800,6826],
  [3841,7002],[3888,7175],[3896,7204]] as Point[],
 // Old Dnipro, around the west of Khortytsia.
 west:[
  [-2331,-1497],[-2441,-1500],[-2551,-1501],[-2661,-1501],[-2771,-1498],[-2881,-1494],[-2991,-1484],[-3099,-1466],
  [-3205,-1437],[-3309,-1400],[-3411,-1360],[-3512,-1316],[-3611,-1268],[-3708,-1216],[-3801,-1158],[-3891,-1094],
  [-3976,-1024],[-4056,-948],[-4130,-867],[-4200,-782],[-4266,-695],[-4323,-602],[-4353,-496],[-4381,-390],
  [-4410,-283],[-4438,-177],[-4456,-69],[-4460,41],[-4464,151],[-4467,261],[-4474,370],[-4477,480],[-4480,590],
  [-4485,700],[-4491,810],[-4500,920],[-4512,1029],[-4527,1138],[-4544,1247],[-4563,1355],[-4579,1464],[-4573,1573],
  [-4566,1683],[-4529,1785],[-4482,1861],[-4388,1952],[-4290,1997],[-4198,2058],[-4108,2120],[-4019,2186],
  [-3933,2254],[-3849,2326],[-3767,2399],[-3686,2473],[-3606,2549],[-3526,2624],[-3445,2698],[-3363,2771],
  [-3279,2843],[-3194,2913],[-3108,2981],[-3019,3046],[-2928,3108],[-2835,3167],[-2741,3224],[-2646,3280],
  [-2551,3334],[-2456,3390],[-2371,3459],[-2290,3534],[-2209,3608],[-2127,3681],[-2043,3753],[-1959,3823],
  [-1874,3893],[-1789,3963],[-1705,4034],[-1621,4105],[-1538,4177],[-1372,4322],[-1206,4466],[-1039,4609],[-874,4755],
  [-714,4905],[-559,5062],[-413,5227],[-277,5399],[-145,5575],[-9,5748],[138,5912],[293,6068],[451,6221],[609,6374],
  [767,6527],[926,6679],[1087,6829],[1253,6974],[1425,7111],[1545,7204]] as Point[],
 // The reservoir, from the outer harbour above the dam to the northern edge.
 upper:[
  [-1201,-2147],[-1142,-2317],[-1084,-2488],[-1029,-2659],[-981,-2833],[-945,-3009],[-917,-3187],[-891,-3365],
  [-857,-3542],[-808,-3715],[-740,-3881],[-656,-4040],[-565,-4196],[-471,-4349],[-375,-4502],[-277,-4652],
  [-175,-4801],[-72,-4949],[28,-5098],[124,-5250],[215,-5405],[292,-5566],[290,-5590]] as Point[]
}
type Reach=keyof typeof axes

const spacing=6
function curve(points:readonly Point[],closed=false):Point[]{
  const n=points.length,out:Point[]=[]
  const at=(i:number)=>closed?points[(i+n)%n]:points[Math.max(0,Math.min(n-1,i))]
  for(let i=0;i<(closed?n:n-1);i++){
    const a=at(i-1),b=at(i),c=at(i+1),d=at(i+2)
    const m=Math.max(1,Math.ceil(Math.hypot(c[0]-b[0],c[1]-b[1])/spacing))
    for(let k=0;k<m;k++){
      const t=k/m,mix=(j:0|1)=>.5*(2*b[j]+(c[j]-a[j])*t+(2*a[j]-5*b[j]+4*c[j]-d[j])*t*t+(3*b[j]-a[j]-3*c[j]+d[j])*t**3)
      out.push([mix(0),mix(1)])
    }
  }
  if(!closed)out.push(points[n-1])
  return out
}

// A polyline with arc length. Closed loops repeat the first point at the end.
class Track{
  readonly points:readonly Point[]
  readonly start:Float64Array
  readonly length:number
  constructor(points:readonly Point[]){
    this.points=points
    this.start=new Float64Array(points.length)
    for(let i=1;i<points.length;i++)
      this.start[i]=this.start[i-1]+Math.hypot(points[i][0]-points[i-1][0],points[i][1]-points[i-1][1])
    this.length=this.start[points.length-1]
  }
  at(s:number,out:Point=[0,0]){
    const {start,points}=this
    let lo=0,hi=points.length-1
    s=Math.max(0,Math.min(this.length,s))
    while(hi-lo>1){const mid=lo+hi>>1;if(start[mid]<=s)lo=mid;else hi=mid}
    const t=(s-start[lo])/(start[hi]-start[lo]||1),a=points[lo],b=points[hi]
    out[0]=a[0]+(b[0]-a[0])*t;out[1]=a[1]+(b[1]-a[1])*t
    return out
  }
}
const reaches=Object.fromEntries(Object.entries(axes).map(([k,p])=>[k,new Track(curve(p))])) as Record<Reach,Track>

// Points beside an axis, to the right when looking away from the dam.
// Offsets widen near an end so the turn there has room.
function lane(reach:Reach,from:number,to:number,offset:(s:number)=>number,step=45){
  const track=reaches[reach],n=Math.max(1,Math.round(Math.abs(to-from)/step)),out:Point[]=[]
  for(let i=0;i<=n;i++){
    const s=from+(to-from)*i/n,[x,z]=track.at(s),[a,b]=track.at(s-12),[c,d]=track.at(s+12)
    const len=Math.hypot(c-a,d-b),t=offset(s)
    out.push([x-(d-b)/len*t,z+(c-a)/len*t])
  }
  return out
}
const smooth=(t:number)=>{t=Math.max(0,Math.min(1,t));return t*t*(3-2*t)}

export type Craft='launch'|'barge'|'motorboat'
export type Route={id:string;kind:Craft;track:Track;
  // Metres travelled out of sight before the loop starts again, and the pace.
  gap:number;speed:number;boats:number}

// An oval between two stations. The outbound side keeps right of the inbound
// one. Both ends turn on a half circle as wide as the pair of lanes.
function oval(id:string,reach:Reach,from:number,to:number,out:number,back:number,speed:number,boats:number):Route{
  const half=Math.abs(out-back)/2,cap=(s:number,dir:number)=>[-1,0,1].map((k):Point=>{
    const a=k*Math.PI/4,side=(out+back)/2+(out-back)/2*Math.sin(-k*Math.PI/4)*dir
    return lane(reach,s+dir*half*Math.cos(a),s+dir*half*Math.cos(a)+1,()=>side,9)[0]
  })
  const points=[...lane(reach,from,to,()=>out),...cap(to,1),...lane(reach,to,from,()=>back),...cap(from,-1)]
  const loop=curve(points,true)
  return {id,kind:'motorboat',track:new Track([...loop,loop[0]]),gap:0,speed,boats}
}
// A working run from the map edge to a turning basin near the dam end.
function shuttle(id:string,reach:Reach,turn:number,down:number,up:number,wide:number,speed:number,boats:number,gap:number):Route{
  const end=reaches[reach].length-30,basin=(s:number)=>up+(wide-up)*(1-smooth((s-turn-60)/520))
  const middle=(down+wide)/2,r=Math.abs(wide-down)/2
  const bend=[-1,0,1].map((k):Point=>{
    const a=k*Math.PI/4
    return lane(reach,turn-r*Math.cos(a),turn-r*Math.cos(a)+1,()=>middle+(wide-down)/2*-Math.sin(a),9)[0]
  })
  return {id,kind:'barge',track:new Track(curve([...lane(reach,end,turn,basin),...bend,...lane(reach,turn,end,()=>down)])),gap,speed,boats}
}

function build():Route[]{
  const {east,west}=reaches
  // The excursion circles Khortytsia: down the New Dnipro, out past the
  // southern edge where the channels meet, and back up the Old Dnipro.
  const tour=curve([...lane('west',west.length,430,()=>0),[-2590,-1492],[-2475,-1440],[-2408,-1345],...lane('east',360,east.length,s=>34+24*smooth((s-2500)/500))])
  return [
    {id:'khortytsia',kind:'launch',track:new Track(tour),gap:2600,speed:6.4,boats:4},
    shuttle('cargo','east',2600+1900,10,-34,-140,3.1,3,1800),
    shuttle('reservoir','upper',330,60,-60,-190,3.1,2,1500),
    oval('dam','east',360,1320,-6,-46,6,2),
    oval('beach','east',2890,3650,-45,-108,8.4,2),
    oval('port','east',5900,7500,-130,-262,9.2,2),
    oval('marina','east',8650,9900,-150,-330,9.6,2),
    oval('arch','west',1640,2040,112,50,7.2,1),
    oval('steppe','west',8550,9800,160,72,8.6,2),
    oval('club','upper',180,640,430,270,8,1),
    oval('islet','upper',900,2150,-300,-500,9,2)
  ]
}
let planned:Route[]|undefined
export const boatRoutes=()=>planned??=build()
export const period=(r:Route)=>(r.track.length+r.gap)/r.speed

// Where boat n of a route is after `seconds`. Undefined past the map edge.
export function station(r:Route,n:number,seconds:number){
  const total=r.track.length+r.gap
  const s=((seconds*r.speed+n*total/r.boats)%total+total)%total
  return s<=r.track.length?s:undefined
}

// Mean drift of the surface, m/s. Set by eye: the New Dnipro runs faster
// than the shallow Old Dnipro and the reservoir barely moves.
const drift:Record<Reach,number>={east:.45,west:.28,upper:.05}
const coarse=(Object.keys(axes) as Reach[]).map(reach=>{
  const track=reaches[reach],rows:number[]=[]
  for(let s=40;s<track.length-40;s+=80){
    const [x,z]=track.at(s),[a,b]=track.at(s-30),[c,d]=track.at(s+30),l=Math.hypot(c-a,d-b)
    // The axis leaves the dam, so the lower pool flows along it and the
    // reservoir against it.
    const v=drift[reach]*(reach==='upper'?-1:1)/l
    rows.push(x,z,(c-a)*v,(d-b)*v)
  }
  return {rows,level:reach==='upper'?pools.upper:pools.lower}
})
export function current(x:number,z:number,level:number,out:Point){
  let best=Infinity
  out[0]=out[1]=0
  for(const {rows,level:pool} of coarse)if(Math.abs(level-pool)<4)for(let i=0;i<rows.length;i+=4){
    const d=(rows[i]-x)**2+(rows[i+1]-z)**2
    if(d<best){best=d;out[0]=rows[i+2];out[1]=rows[i+3]}
  }
  // Slack water in side bays and canals away from the channel.
  const k=1-smooth((Math.sqrt(best)-250)/350)
  out[0]*=k;out[1]*=k
  return out
}

// Half length and half beam of each hull, and its height above the water.
export const hulls:Record<Craft,{length:number;beam:number;tall:number}>={
  launch:{length:13,beam:2.7,tall:8.2},barge:{length:23,beam:4.4,tall:9.5},motorboat:{length:2.35,beam:.85,tall:1.6}
}
// The first blocked station of a route, for the class check in the tests.
export function obstruction(water:Waterway,r:Route,margin=2){
  const {length,beam,tall}=hulls[r.kind],level=water.level(...r.track.at(r.track.length/2))
  for(let s=0;s<=r.track.length;s+=5){
    const [a,b]=r.track.at(s-length),[c,d]=r.track.at(s+length)
    for(let k=0;k<=4;k++){
      const x=a+(c-a)*k/4,z=b+(d-b)*k/4,y=water.level(x,z)
      if(y===undefined||level===undefined||Math.abs(y-level)>1||!water.free(x,z,beam+margin,tall))return {s,x,z}
    }
  }
}
