import type {Area,City,Elevation,Point} from '../../types.ts'
import {terrainStep,terrainY} from '../../lawnField.ts'

// OSM way 372796969 v1, 2015-09-29, up to its first point in the
// existing Dnipro ring. See docs/places/victory-stream.md for estimates.
export const course:Point[]=[
  [3255.3,1679.02],[3236.44,1724.18],[3213.16,1761.81],[3195.51,1802.65],
  [3154.58,1857.11],[3079.14,1962.81],[3032.59,2027.67],[2985.25,2089.33],
  [2937.1,2150.98],[2949.94,2176.6],[2936.3,2214.24],[2908.21,2279.91],
  [2854.44,2467.3],[2826.35,2567.4],[2782.21,2697.94],[2756.53,2750.79],
  [2707.58,2775.62],
  // Interpolate between the footbridges west of the coastal road's turn lane.
  [2691.65,2806.47],[2675.18,2824.5],[2671.53,2845.45],
  [2666.65,2854.91],[2653.81,2893.35],[2680.29,2922.18],[2643.38,2950.22],
  [2656.22,2980.65],[2653.81,3014.28]
]
const legs=course.slice(1).map(([x,z],i)=>{
  const [a,b]=course[i],len=Math.hypot(x-a,z-b)
  return {a,b,u:(x-a)/len,v:(z-b)/len,len,end:z}
})
// Intersect the two offsets at bends so no triangles of dry ground remain.
const corners=(side:number)=>course.map(([x,z],i):Point=>{
  const a=legs[i-1]??legs[i],b=legs[i]??a
  const half=z<1750?1.8:z<2000?2.25:2.9
  const k=side*half/(1+a.u*b.u+a.v*b.v)
  return [x+(a.v+b.v)*k,z-(a.u+b.u)*k]
})
// The 2015 line gives bends, not angular corners on the banks. Round
// each bank independently and leave the much shorter metal span alone.
function bank(side:number){
  const p=corners(side),out:Point[]=[]
  for(let i=0;i<p.length;i++){
    const [x,z]=p[i]
    if(!i||i===p.length-1){
      out.push(p[i])
      continue
    }
    const a=legs[i-1],b=legs[i],d=Math.min(7,a.len*.2,b.len*.2)
    for(let j=0;j<=6;j++){
      const u=d*(1-j/6)**2,v=d*(j/6)**2
      out.push([x-a.u*u+b.u*v,z-a.v*u+b.v*v])
    }
  }
  return out
}

const water:Area={id:372796969,type:'water',gradedChannel:true,p:[...bank(1),...bank(-1).reverse()]}

export function withVictoryStream(city:City):City{
  if(!city.roads.some(r=>r.id===162943136&&r.bridge)||city.areas.some(a=>a.id===water.id))return city
  // The two path tails duplicate the metal span and meet in mid-air.
  const roads=city.roads.map(r=>r.id===372796968?{...r,p:r.p.slice(0,-1)}:
    r.id===372796970?{...r,p:r.p.slice(1)}:r)
  return {...city,roads,areas:[...city.areas,water]}
}

const ramp=(t:number)=>t<=0?0:t>=1?1:t*t*(3-2*t)
const mix=(a:number,b:number,t:number)=>a+(b-a)*t
// Interpolate the reach between the existing Damba cut and the lower pool.
function level(z:number){
  if(z<1930)return 20.1+(1930-z)*.005
  if(z<1965)return 20.1-(z-1930)*.025
  if(z<2700)return mix(19.225,18.175,(z-1965)/735)
  return Math.max(14.5,18.175-(z-2700)*.0125)
}

// Southings increase all the way to the mouth. Only adjacent legs can
// influence the two sides of a turn, even in the broadest part of the park.
function distance2(x:number,z:number){
  let d2=30*30
  for(const l of legs){
    if(z<l.b-30)break
    if(z>l.end+30)continue
    const dx=x-l.a,dz=z-l.b,t=Math.max(0,Math.min(l.len,dx*l.u+dz*l.v))
    d2=Math.min(d2,(dx-l.u*t)**2+(dz-l.v*t)**2)
  }
  return d2
}

export function victoryBanks(city:City,base:Elevation):Elevation{
  if(!city.areas.some(a=>a.id===water.id))return base
  // Cache only the narrow strip. The terrain and the footbridge landings
  // must use the same triangles through the steep, wooded floodplain.
  const heights=new Map<number,number>()
  const vertex=(x:number,z:number)=>{
    const key=x*4096+z
    const cached=heights.get(key)
    if(cached!==undefined)return cached
    const y=base(x,z),h=level(z),d=Math.sqrt(distance2(x,z))
    const breadth=10+14*ramp((z-2135)/70)*ramp((2800-z)/80)
    const shelf=mix(Math.min(h+3,y),y,ramp((d-9)/(breadth-9)))
    // Keep the abutments of the two short northern spans and both turn
    // lanes above the cut. The park paths sit on a wider, lower shelf.
    const turn=ramp((z-2804)/12)*ramp((2848-z)/12)
    const narrow=ramp((1684-z)/4)
    const toe=5.7-4.6*narrow-2.5*turn-3.2*ramp((1985-z)/15)*ramp((z-1940)/15)
    const crest=mix(7.2-4.5*narrow,5,turn)
    const top=mix(Math.min(h,y),mix(shelf,y,turn),ramp((d-toe)/(crest-toe)))
    heights.set(key,top)
    return top
  }
  return (x,z)=>{
    if(x<2610||x>3290||z<1645||z>3045||distance2(x,z)>=30*30)return base(x,z)
    const u=Math.floor(x/terrainStep)*terrainStep,v=Math.floor(z/terrainStep)*terrainStep
    return terrainY(x-u,z-v,1,i=>vertex(u+i%2*terrainStep,v+(i>>1)*terrainStep))
  }
}
