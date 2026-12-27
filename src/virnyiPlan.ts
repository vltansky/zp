import type {Interior} from './places/place.ts'
import {virnyiWidth} from './quarter12.ts'
import type {Building,Elevation,Point} from './types.ts'

// Origin at the separate street door. Depth goes into the block. The
// reviewer descended several runs. Their lengths and the turn into the
// photographed aisle are a fit to the shell, not a measured floor plan.
export const cellar={left:-9.8,right:1.04,front:.12,back:12.94,roof:2.63,
  start:.81,steps:9,tread:.27,rise:.162,landing:.94,half:.84,door:.67}
const {left,right,front,back,roof,start,steps,tread,rise,landing,half,door}=cellar
export const drop=2*steps*rise
export const runs=[start,start+steps*tread+landing]
export const end=runs[1]+steps*tread
// The reverse view looks through a floral passage towards the screens.
// Its bearing and the arrangement behind the booths are a reconstruction.
export const booths=[-8.53,-4.53,-2.08]
export const passage={x:-6.53,r:.76,start:3.12,end:5.74}
export const chairs=[-5.31,-3.62,-1.93]
export const nook={x:-8.58,width:2.25,front:.24,back:2.95}
// The main hall starts at the lounge partition. The two rows face the
// island, with a continuous walking route around both ends of the counter.
export const farBooths=[-8.4,-5.85,-3.3,-.75]
export const bar={x:(left+right)/2,d:(passage.start+back)/2,width:5.1,depth:1.58}
export const stools=Array.from({length:7},(_,i)=>bar.x+(i-3)*.7)
export const stoolOffset=bar.depth/2+.39
const farAisleEdge=2*bar.d-passage.end
function descent(d:number){
  let n=0
  for(const a of runs)n+=Math.max(0,Math.min(steps,(d-a)/tread))
  return n*rise
}

export function virnyiPlan(b:Building,height:Elevation):Interior{
  const [[a,c],[p,q]]=b.p,len=Math.hypot(a-p,c-q),u=(a-p)/len,v=(c-q)/len
  const x0=a-u*virnyiWidth/2,z0=c-v*virnyiWidth/2
  const point=(s:number,d:number):Point=>[x0+s*u+d*v,z0+s*v-d*u]
  const along=(x:number,z:number)=>(x-x0)*u+(z-z0)*v
  const depth=(x:number,z:number)=>(x-x0)*v-(z-z0)*u
  const sill=height(...point(0,-.45))+.07,base=sill-drop
  const shelter=(l:number,r:number,f:number,h:number,y:number)=>({
    corners:[point(l,f),point(r,f),point(r,h),point(l,h)],floor:base,roof:y})
  return {
    groundOpening:{center:point((left+right)/2,(front+back)/2),u,v,width:right-left,depth:back-front},
    shelters:[shelter(left,-half,front,end,base+roof),shelter(-half,right,front,end,sill+2.13),
      shelter(left,right,end,back,base+roof)],
    floor(x,z){
      if(Math.abs(x-x0)>16||Math.abs(z-z0)>16)return
      const s=along(x,z),d=depth(x,z)
      if(d<front)return d>=-.51&&Math.abs(s)<door?sill:undefined
      if(s>=left&&s<=right&&d<=back)return s>=-half?sill-descent(d):base
    },
    ceiling(x,z){
      const s=along(x,z),d=depth(x,z)
      if(s<left||s>right||d<0||d>back)return
      return s>=-half&&d<end?sill+2.13:base+roof
    },
    blocked(x,z,r){
      const s=along(x,z),d=depth(x,z)
      if(d< -r||s<left||s>right||d>back)return
      if(r>=.7)return true
      if(d<front+r)return Math.abs(s)>door-r
      if(s<left+r||s>right-r||d>back-r)return true
      if(s> -half-r&&d<end+r)return s< -half+r||s>half-r
      if(d<passage.start+r){
        if(d>passage.start-.12-r&&Math.abs(s-passage.x)>passage.r-r)return true
        if(Math.abs(s-nook.x)<nook.width/2+r&&d>nook.front-r&&d<nook.back+r)return true
        for(const x of chairs)if(Math.abs(s-x)<.79+r&&d<1.44+r)return true
        return false
      }
      const offset=Math.abs(d-bar.d)
      if(offset<bar.depth/2+r&&Math.abs(s-bar.x)<bar.width/2+r)return true
      for(const x of stools)if(Math.abs(s-x)<.21+r&&Math.abs(offset-stoolOffset)<.21+r)return true
      for(const x of farBooths)if(Math.abs(s-x)<1.24+r&&d>farAisleEdge-r)return true
      for(const x of booths)if(Math.abs(s-x)<1.24+r&&d<passage.end+r)return true
      return false
    }
  }
}
