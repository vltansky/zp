import {terrainStep,terrainY} from './lawnField.ts'
import type {Area,City,Elevation,Point} from './types.ts'

// «Сільпо» at the corner of Кияшка and Вінтера, former «Правобережний»
// department store. Street panoramas of August 2016 and a later satellite
// picture give the layout. Evidence and gaps: docs/places/silpo-kyiashka.md
export const silpoId=102131678

// Top edge of the stairs, from the southern end to the northern one. The
// outward side faces the crossing.
const stairLine:[Point,Point]=[[-2902.6,-2202.6],[-2906.6,-2227.4]]
export const flightDepth=.36,ramp=1.9,upper=4,lower=4
export const stairDepth=flightDepth*(upper+lower)+ramp
const apron=2.8,lift=.82
const [head,tail]=stairLine
export const stairLength=Math.hypot(tail[0]-head[0],tail[1]-head[1])
const u=(tail[0]-head[0])/stairLength,v=(tail[1]-head[1])/stairLength

// Along the top edge, and outward from it towards the crossing.
function stairFrame(x:number,z:number):[along:number,out:number]{
  const a=x-head[0],b=z-head[1]
  return [a*u+b*v,b*u-a*v]
}
export const stairPoint=(along:number,out:number):Point=>[head[0]+along*u-out*v,head[1]+along*v+out*u]

// Share of the full rise left at a distance from the top edge.
export function stairShare(out:number){
  if(out<=0)return 1
  const top=upper*flightDepth
  if(out<top)return 1-Math.ceil(out/flightDepth)/(upper+lower+1)
  const mid=1-upper/(upper+lower+1),foot=mid-1/(upper+lower+1)
  if(out<top+ramp)return mid+(foot-mid)*(out-top)/ramp
  return Math.max(0,foot-Math.ceil((out-top-ramp)/flightDepth)/(upper+lower+1))
}

const smooth=(t:number)=>{t=Math.max(0,Math.min(1,t));return t*t*(3-2*t)}
const west=-2944,north=-2240,cells=14
// The survey has one even slope here. Raise the plaza to the height of the
// two flights and let it run out before the shop wall and the street.
export function plazaGrade(surface:Elevation):Elevation{
  const n=cells+1,lifts=new Float32Array(n*n)
  for(let i=0;i<n;i++)for(let j=0;j<n;j++){
    const x=west+i*terrainStep,z=north+j*terrainStep,[,out]=stairFrame(x,z)
    lifts[j*n+i]=surface(x,z)&&lift*smooth((x+2939)/24)*smooth((z+2235)/9)*smooth((-2184-z)/14)*
      Math.max(0,Math.min(1,1-(out+1.5)/3.3))
  }
  const span=cells*terrainStep
  return (x,z)=>x<=west||x>=west+span||z<=north||z>=north+span?0:terrainY(x-west,z-north,cells,i=>lifts[i])
}

// Heights of the plaza edge and of the pavement opposite, at one station.
export function stairEnds(along:number,height:Elevation):[top:number,foot:number]{
  const foot=height(...stairPoint(along,stairDepth+.4))
  return [Math.max(foot+.6,height(...stairPoint(along,-apron))),foot]
}
export function plazaGround(x:number,z:number,y:number,height:Elevation){
  if(x<-2912||x>-2894||z<-2231||z>-2199)return y
  const [along,out]=stairFrame(x,z)
  if(along<0||along>stairLength||out<-apron||out>stairDepth)return y
  const [top,foot]=stairEnds(along,height)
  return Math.max(y,foot+(top-foot)*stairShare(out))
}
export {apron as plazaApron}

export const bed={p:[-2925.5,-2205] as Point,radii:[8.6,6.9,5.4]}
const circle=(r:number):Point[]=>Array.from({length:32},(_,i)=>{
  const a=i*Math.PI/16
  return [bed.p[0]+r*Math.cos(a),bed.p[1]+r*Math.sin(a)]
})

const wall=1.7144
const areas:Area[]=[
  {type:'pedestrian',surface:'asphalt',holes:[circle(bed.radii[0])],
    p:[[-2938.6,-2223.6],[-2907.6,-2222.4],[-2906.4,-2227.2],[-2902.8,-2203],[-2911,-2197],[-2925,-2191],[-2937,-2175],[-2945,-2169.8]]},
  {type:'pedestrian',surface:'asphalt',
    p:[[-2902.2,-2229],[-2876,-2225.8],[-2866,-2211],[-2880,-2201.5],[-2897,-2203]]},
  // Cars drive straight off the street onto the asphalt at the north end.
  {type:'pedestrian',surface:'asphalt',
    p:[[-2991.5,-2241.4],[-2968,-2238.4],[-2940,-2234.8],[-2938.6,-2226.4],[-2969,-2229.6],[-2981.6,-2230.1],[-2990.6,-2231.6]]},
  {id:-silpoId,type:'parking',p:[[-2981.6,-2230.1],[-2969.6,-2228.4],[-2977.4,-2174.4],[-2989.6,-2176.2]],
    parking:{id:-silpoId,access:'customers',surface:'asphalt',
      // Nose in along the west wall, as in the panorama. OSM parking
      // 173161571 continues the same asphalt beyond the lane.
      cars:[-2224,-2220.9,-2217.8,-2211.6,-2205.4,-2202.3].map(z=>
        [-2972.2-(z+2228.7)*.143,z,wall-Math.PI/2])}},
  {id:-silpoId-1,type:'parking',p:[[-2926,-2194.6],[-2918,-2197.6],[-2911,-2197.4],[-2922,-2187]],
    parking:{id:-silpoId-1,access:'customers',surface:'asphalt',
      cars:[[-2921.6,-2192.6,.62],[-2916.2,-2196.2,.62]]}},
]

export function withKyiashkaPlaza(city:City):City{
  if(!city.buildings.some(b=>b.id===silpoId))return city
  return {...city,areas:[...city.areas,...areas],
    buildings:city.buildings.map(b=>b.id===silpoId?{...b,type:'retail',levels:3,height:13.8}:b)}
}
