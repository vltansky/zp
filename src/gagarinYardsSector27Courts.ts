import {inside} from './geography.ts'
import type {Point} from './types.ts'

type Court={ring:Point[];bed?:Point[];fill:string}

// Trace the open portions visible on both 2013 and 2017 imagery. The rings
// are ground masks: the mapped drives and walks keep their own surfaces.
const traces:Court[]=[
  {
    ring:[[2295.5,1090.2],[2309.5,1078.8],[2337.9,1049.1],[2341.2,1044.6],
      [2348.8,1039.6],[2371.9,1057.2],[2366,1066.7],[2357.6,1075.4],[2328.1,1113.2],[2317.9,1109.2]],
    fill:'#0000e4'
  },
  {
    ring:[[2360.5,1228.9],[2372.4,1212.7],[2383.6,1202.3],[2393.1,1193.5],
      [2407.1,1198.5],[2414,1208],[2424,1213.5],[2421.7,1221.3],[2409,1233.6],
      [2397.6,1247.4],[2389.8,1254.5],[2378.1,1244.3]],
    bed:[[2368.8,1227.9],[2378.3,1217.5],[2382.1,1218],[2385.7,1221.5],
      [2379.5,1229.6],[2382.6,1232.2],[2378.3,1237.7],[2372.4,1233.2]],
    fill:'#0000e4'
  },
  {
    ring:[[2444,1183.3],[2450.2,1180.2],[2457.1,1182.3],[2462.1,1187.3],[2467.6,1193.3],
      [2472.6,1192.8],[2477.9,1196.3],[2476.2,1202.3],[2470,1203.5],[2462.9,1199.9],
      [2456.7,1196.8],[2450.5,1192.8],[2445.2,1189.9]],
    fill:'#200000'
  },
  {
    ring:[[2434.3,1260.2],[2440.7,1260.2],[2445,1261],[2448.3,1266.7],[2446.4,1272.1],
      [2449,1280.2],[2450.2,1283.8],[2444.3,1288.5],[2440,1285],[2439.8,1277.8],[2434,1269.3],[2430.7,1266.2]],
    fill:'#200000'
  },
  {
    ring:[[2613.6,1368.6],[2614.3,1357.5],[2626.4,1346.8],[2631.4,1347.2],[2636.4,1356.8],
      [2637.5,1364.3],[2629.6,1373.6],[2623.9,1373.6]],
    fill:'#0000e4'
  }
]

const bounds=traces.map(court=>{
  const xs=court.ring.map(p=>p[0]),zs=court.ring.map(p=>p[1])
  return {...court,left:Math.min(...xs),right:Math.max(...xs),top:Math.min(...zs),bottom:Math.max(...zs)}
})

export function gagarinCourtPaving(left:number,top:number,right:number,bottom:number){
  return bounds.filter(c=>c.right>=left&&c.bottom>=top&&c.left<=right&&c.top<=bottom)
}

export function onGagarinCourt(x:number,z:number){
  if(x<2295||x>2638||z<1039||z>1374)return false
  return bounds.some(c=>x>=c.left&&x<=c.right&&z>=c.top&&z<=c.bottom&&
    inside(x,z,c.ring)&&!(c.bed&&inside(x,z,c.bed)))
}
