import type {Interior} from './places/place.ts'
import {virnyiWidth} from './quarter12.ts'
import type {Building,Elevation,Point} from './types.ts'

// Origin at the separate street door. Depth goes into the block. The
// reviewer descended several runs. Their lengths and the turn into the
// photographed aisle are a fit to the shell, not a measured floor plan.
export const cellar={left:-12.4,right:1.04,front:.12,back:12.94,roof:2.63,
  start:1.96,steps:9,tread:.235,rise:.162,landing:.81,half:.84,door:.67}
const {left,right,front,back,roof,start,steps,tread,rise,landing,half,door}=cellar
export const drop=2*steps*rise
export const runs=[start,start+steps*tread+landing]
export const end=runs[1]+steps*tread
// Plan coordinates: increasing d goes left along the façade, decreasing
// s goes into the building. The street door is on the side of the top
// landing. Fit the sketch within the 13.1 m depth of 17-A.
export const streetD=1.14,depthScale=.96
export function toFacade(s:number,d:number):Point{
  return [streetD-d,(right-s)*depthScale]
}
export const hall=-9.55
const partition=3.12
export const bar={x:-5.47,d:8.03,width:4.54,depth:2.12,rim:.46}
export const passage={start:-2.08,end:-half,r:.8,returnDepth:9.35}
export const booths=[-8.17,-5.67,-3.17]
export const farBooths=[...booths,-.67]
export const chairs=[-8.32,-6.16,-4]
export const stools=Array.from({length:6},(_,i)=>bar.x+(i-2.5)*.72)
export const stoolOffset=bar.depth/2+.34
export const boothEdge=5.38
// Local rectangles shared by the shell, doors and walking collision.
// Left, right, streetward edge, rear edge. Openings are approximate.
export const partitions=[
  // Continuous landing enclosure, with a single opening to the floral aisle.
  [passage.end-.11,passage.end+.09,end,bar.d-passage.r],
  [passage.end-.11,passage.end+.09,bar.d+passage.r,passage.returnDepth],
  [passage.end-.11,right,passage.returnDepth,passage.returnDepth+.12],
  [hall-.1,hall,front,5.33],[hall-.1,hall,6.46,back],
  [hall,-2.1,3,partition],[-10.99,-10.89,front,3.17],
  [left,-12.18,3.05,3.17],[-11.18,-10.77,3.05,3.17],[-9.81,hall,3.05,3.17],
  [left,-10.91,4.59,4.71],[-11.03,-10.91,4.71,4.98],
  [-11.03,-10.91,6.04,6.56],[left,-10.9,6.44,6.56],[left,hall,10.95,11.07]
]
const fittings=[
  // Bench and low table in the shared room beside the washroom.
  [left,-11.81,7.04,10.38],[-11.6,-10.95,7.94,9.32],
  [left,-11.8,4.76,5.46],[left,-11.67,5.67,6.37],
  ...[-11.69,-10.29].map(x=>[x-.56,x+.56,.17,.63]),
  ...[-1,1].map(side=>{
    const d=bar.d+side*passage.r
    return [passage.start,passage.end,d-.055,d+.055]
  }),
  // Coolers and microphone at the far end. Staff enter at this end.
  [hall,-8.95,7.26,8.8],[hall,-9.12,8.8,9.46],
  [bar.x+bar.width/2-bar.rim,bar.x+bar.width/2,bar.d-1,bar.d+1],
  ...[-1,1].map(side=>{
    const d=bar.d+side*(bar.depth-bar.rim)/2
    return [bar.x-bar.width/2,bar.x+bar.width/2,d-bar.rim/2,d+bar.rim/2]
  }),
  ...chairs.map(x=>[x-.91,x+.91,front,1.58]),
  ...booths.map(x=>[x-1.24,x+1.24,partition,boothEdge]),
  ...farBooths.map(x=>[x-1.24,x+1.24,2*bar.d-boothEdge,back]),
  ...stools.flatMap(x=>[-1,1].map(side=>{
    const d=bar.d+side*stoolOffset
    return [x-.21,x+.21,d-.21,d+.21]
  }))
]
const blocks=[...partitions,...fittings]
function descent(d:number){
  let n=0
  for(const a of runs)n+=Math.max(0,Math.min(steps,(d-a)/tread))
  return n*rise
}

export function virnyiPlan(b:Building,height:Elevation):Interior{
  const [[a,c],[p,q]]=b.p,len=Math.hypot(a-p,c-q),u=(a-p)/len,v=(c-q)/len
  const x0=a-u*virnyiWidth/2,z0=c-v*virnyiWidth/2
  const point=(s:number,d:number):Point=>{
    const [w,h]=toFacade(s,d)
    return [x0+w*u+h*v,z0+w*v-h*u]
  }
  const along=(x:number,z:number)=>right-((x-x0)*v-(z-z0)*u)/depthScale
  const depth=(x:number,z:number)=>streetD-(x-x0)*u-(z-z0)*v
  const sill=height(x0-.45*v,z0+.45*u)+.07,base=sill-drop
  const shelter=(l:number,r:number,f:number,h:number,y:number)=>({
    corners:[point(l,f),point(r,f),point(r,h),point(l,h)],floor:base,roof:y})
  return {
    groundOpening:{center:point((left+right)/2,(front+back)/2),u,v,width:back-front,depth:(right-left)*depthScale},
    shelters:[shelter(left,-half,front,end,base+roof),shelter(-half,right,front,end,sill+2.13),
      shelter(left,right,end,back,base+roof)],
    floor(x,z){
      if(Math.abs(x-x0)>19||Math.abs(z-z0)>19)return
      const s=along(x,z),d=depth(x,z)
      if(s>right)return (s-right)*depthScale<=.51&&Math.abs(d-streetD)<door?sill:undefined
      if(s>=left&&d>=front&&d<=back)return s>=-half?sill-descent(d):base
    },
    ceiling(x,z){
      const s=along(x,z),d=depth(x,z)
      if(s<left||s>right||d<front||d>back)return
      return s>=-half&&d<end?sill+2.13:base+roof
    },
    blocked(x,z,r){
      const s=along(x,z),d=depth(x,z)
      if(d<front||s<left||s>right+r/depthScale||d>back)return
      if(r>=.7)return true
      if(s>right-r/depthScale)return Math.abs(d-streetD)>door-r
      if(s<left+r||d<front+r||d>back-r)return true
      if(s> -half-r&&d<end)return s< -half+r||s>half-r&&Math.abs(d-streetD)>door-r
      if(s<hall&&d>10.95-r)return true
      for(const [l,h,a,b] of blocks)
        if(s>l-r&&s<h+r&&d>a-r&&d<b+r)return true
      return false
    }
  }
}
