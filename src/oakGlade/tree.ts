import * as T from 'three'
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js'

type V=readonly [x:number,y:number,z:number]
export interface Limb{path:readonly V[];from:number;to:number;live?:boolean;twist?:number}

// Read off the spring photograph of 2017 with the 6.32 m girth as the scale.
// x runs east, z towards the street, metres from the trunk. What the picture
// hides behind the trunk is estimated from the views from the alley.
export const crownLimbs:readonly Limb[]=[
  // The bare middle stem and its fork.
  {path:[[0,1.7,.1],[-.1,3.4,.05],[.05,5.4,-.1],[.1,7.4,-.1]],from:.56,to:.27},
  {path:[[.1,7.25,-.1],[.45,7.9,.1],[.6,8.6,.1],[.55,9.3,0]],from:.2,to:.06},
  {path:[[.1,7.2,-.1],[-.25,7.9,-.2],[-.65,8.25,-.3],[-.85,8.8,-.2]],from:.18,to:.05},
  {path:[[.55,8.3,.1],[.9,8.6,.3],[1.15,8.75,.4]],from:.08,to:.03},
  {path:[[-.1,5.7,0],[-.5,6.2,.3],[-1,6.3,.5],[-1.4,6.7,.5]],from:.17,to:.05},
  {path:[[.15,7,-.1],[.7,6.4,-.4],[.85,5.6,-.5],[.6,4.7,-.6],[.8,4.1,-.6]],from:.11,to:.04},
  // The dead stem leaning to the west.
  {path:[[-.65,1.9,.2],[-1.3,3.1,.3],[-2,4.6,.3],[-2.7,6.1,.2],[-3.25,7.1,.1],[-3.35,8.2,0]],from:.36,to:.1},
  {path:[[-2.95,6.6,.15],[-3.7,6.8,.3],[-4.4,7,.3],[-4.9,7.6,.2]],from:.13,to:.045},
  {path:[[-3.1,6.9,.1],[-2.75,7.4,-.3],[-2.8,8,-.5]],from:.09,to:.03},
  // The living limb, the only one with leaves.
  {path:[[-.75,1.7,-.2],[-1.7,2.9,-.3],[-2.8,4.05,-.4],[-4,4.8,-.4],[-5.5,4.95,-.3],[-6.7,5.3,-.1],[-7.6,5.6,.1]],from:.43,to:.12,live:true},
  {path:[[-5.4,4.95,-.3],[-6,5.7,-.7],[-6.8,6.5,-1],[-7.5,7.1,-1.2]],from:.17,to:.05,live:true},
  {path:[[-4.2,4.8,-.4],[-4.7,5.7,.2],[-5.2,6.7,.7],[-5.5,7.7,.9]],from:.14,to:.04,live:true},
  {path:[[-6.6,5.2,-.1],[-7.2,5.9,.5],[-8.1,6.3,.8]],from:.1,to:.03,live:true},
  // The broken stem propped against the fallen limbs on the east side.
  {path:[[4.4,.75,.6],[3.7,1.6,.5],[2.7,2.95,.4],[2.05,3.9,.3],[1.85,5,.2],[1.35,6.2,.1],[1.1,7,0]],from:.37,to:.07},
  {path:[[2.2,3.7,.3],[1.7,4,.4],[1.2,4.3,.5]],from:.15,to:.06},
  {path:[[1.9,4.7,.2],[1.75,5.5,.4],[1.95,6,.5]],from:.12,to:.07},
  // Limbs that came down to the grass and lie on it.
  {path:[[.9,1.8,.6],[1.7,1.2,.9],[2.7,.65,1.3],[3.9,.18,1.6]],from:.36,to:.15},
  {path:[[2.6,.7,1.3],[3,.95,1.7],[3.5,.6,2.1],[4.1,.25,2.2]],from:.12,to:.05},
  {path:[[.9,1.75,-.1],[2.2,1.55,-.3],[3.7,1.55,-.4],[4.9,2.35,-.6],[6.4,2.95,-.9],[8.3,3.45,-1.1],[9.7,3.3,-1.2]],from:.43,to:.14},
  {path:[[4.6,2.1,-.55],[5.8,1.95,-.1],[7.2,1.9,.2],[8.6,1.6,.3]],from:.19,to:.06},
  {path:[[6.6,3,-.9],[7.3,3.9,-1.2],[7.2,4.6,-1.4],[7.6,5.4,-1.3]],from:.11,to:.03},
  {path:[[-.3,.45,-1.1],[-1.5,.4,-1.9],[-2.6,.85,-2.6],[-3.7,1.9,-3],[-5.4,2.7,-3.3],[-7,3.9,-3.6]],from:.42,to:.13},
  {path:[[-3.6,1.8,-3],[-4.6,1.7,-3.7],[-5.8,1.2,-4.2],[-6.9,1.4,-4.4]],from:.19,to:.06},
  {path:[[.4,2.1,-.6],[1,3.4,-1.6],[1.6,4.9,-2.4],[2.5,6,-2.9]],from:.31,to:.08},
  {path:[[1.45,4.5,-2.2],[1.1,5.6,-2.6],[1.35,6.7,-2.8]],from:.12,to:.04},
  {path:[[-2.1,.14,1.9],[-.9,.17,2.5],[.7,.13,2.9]],from:.13,to:.07}]

const hash=(n:number)=>{const s=Math.sin(n*127.1)*43758.5453;return s-Math.floor(s)}
const dead=new T.Color(0xbdb4a5),weathered=new T.Color(0x6a6055),living=new T.Color(0x6b5a49),dark=new T.Color(0x1b130d)

/** Rows of points round an axis. `at` gives the point, its colour goes to `tint`. */
function skin(rows:number,sides:number,at:(row:number,a:number,side:number)=>V,tint:(row:number,a:number)=>T.Color,uv:(row:number,a:number)=>readonly [number,number]){
  const p:number[]=[],c:number[]=[],t:number[]=[],index:number[]=[]
  for(let i=0;i<=rows;i++)for(let j=0;j<=sides;j++){
    const a=j/sides*Math.PI*2
    p.push(...at(i,a,j%sides));tint(i,a).toArray(c,c.length);t.push(...uv(i,a))
    if(i&&j){
      const q=i*(sides+1)+j,o=q-sides-1
      index.push(o-1,o,q-1,o,q,q-1)
    }
  }
  const g=new T.BufferGeometry()
  g.setAttribute('position',new T.Float32BufferAttribute(p,3));g.setAttribute('color',new T.Float32BufferAttribute(c,3));g.setAttribute('uv',new T.Float32BufferAttribute(t,2))
  g.setIndex(index);g.computeVertexNormals()
  // The seam has two copies of each point. Give them one normal.
  const n=g.attributes.normal,a=new T.Vector3(),b=new T.Vector3()
  for(let i=0;i<=rows;i++){
    const l=i*(sides+1),r=l+sides
    a.fromBufferAttribute(n,l).add(b.fromBufferAttribute(n,r)).normalize()
    n.setXYZ(l,a.x,a.y,a.z);n.setXYZ(r,a.x,a.y,a.z)
  }
  return g
}

function limb({path,from,to,live}:Limb,seed:number,detail:number){
  const curve=new T.CatmullRomCurve3(path.map(p=>new T.Vector3(...p)),false,'centripetal'),length=curve.getLength()
  const rows=Math.max(5,Math.ceil(length*4*detail)),sides=Math.max(6,Math.round((6+from*26)*detail)),frames=curve.computeFrenetFrames(rows)
  const c=new T.Color(),spots=curve.getSpacedPoints(rows)
  return skin(rows,sides,(i,a)=>{
    const s=i/rows,ends=i===rows?.12:1
    // Dead oak weathers into ropes that wind slowly round the limb.
    const wind=a+s*length*.35
    const rope=1+.09*Math.sin(3*wind+seed)+.055*Math.sin(7*wind+seed*2)+.05*Math.sin(s*length*2.6+seed+a)
    const knot=1+.3*Math.max(0,Math.sin(s*length*1.7+seed*3))**8*Math.max(0,Math.cos(a-seed))
    const r=(from+(to-from)*s**.8)*rope*knot*ends,{x,y,z}=spots[i],n=frames.normals[i],b=frames.binormals[i]
    // Sharp jogs: an oak limb never runs as a smooth hose.
    const k=Math.min(1,s*6)*from*.55,jog=k*(hash(Math.floor(s*length*1.1)+seed)-.5)
    const u=Math.cos(a)*r+jog,v=Math.sin(a)*r-jog*.6
    return [x+n.x*u+b.x*v,y+n.y*u+b.y*v,z+n.z*u+b.z*v]
  },(i,a)=>c.copy(live?living:dead).lerp(live?dead:weathered,.12+.5*Math.max(0,Math.sin(7*(a+i*.09)+seed*2))**3+.3*hash(i+seed*7)),
  (i,a)=>[a/Math.PI/2*Math.max(1,Math.round(from*7)),i/rows*length/1.5])
}

/** The stump: 6.32 m round at breast height, spread at the root and ragged on top. */
function stump(detail:number){
  const rows=Math.round(26*detail),sides=Math.round(84*detail),c=new T.Color()
  const holes=[[.62,1.55,.34,.62],[-.35,1.05,.2,.34],[1.55,.75,.36,.4],[3.4,1.1,.5,.7],[4.9,1.7,.3,.4]] as const
  const deep=(y:number,a:number)=>holes.reduce((s,[u,v,w,h])=>{
    const d=Math.hypot(Math.atan2(Math.sin(a-u),Math.cos(a-u))/w,(y-v)/h)
    return Math.max(s,1-Math.min(1,Math.max(0,(d-.55)/.45)))
  },0)
  const lobes=(a:number)=>.5*Math.sin(3*a+.6)+.32*Math.sin(5*a+2.1)+.24*Math.sin(8*a+.9)
  const top=(a:number)=>2.3+.34*Math.sin(2*a+.4)+.2*Math.sin(5*a+1)+.16*Math.sin(11*a)
  const height=(i:number,a:number)=>-.3+(top(a)+.3)*Math.min(1,i/(rows-3))
  return skin(rows,sides,(i,a)=>{
    const y=height(i,a),t=Math.max(0,y)
    let r=1.02+.95*Math.exp(-t*2.6)*(1+.45*lobes(a))+.2*Math.max(0,t-1.2)
    r*=1+.13*lobes(a+t*.12)+.03*Math.sin(17*a+t*2)
    r-=.34*deep(y,a)
    if(i>rows-3)r*=[.8,.42,.02][i-rows+2]
    return [Math.sin(a)*r,i>rows-3?y-[.05,.3,.45][i-rows+2]:y,Math.cos(a)*r]
  },(i,a)=>{
    const y=height(i,a)
    return c.copy(dead).lerp(weathered,.12+.4*Math.max(0,-lobes(a+y*.12))+.45*Math.max(0,Math.sin(17*a+y*2))**3+.35*Math.exp(-Math.max(0,y)*3))
      .lerp(dark,Math.max(deep(y,a)*.93,i>rows-3?.7:0))
  },(i,a)=>[a/Math.PI/2*6,i/rows*2.6/1.5])
}

export const oakWood=(detail:number)=>mergeGeometries([stump(detail),...crownLimbs.map((l,i)=>limb(l,i*1.7+.4,detail))])!

/** Leaf clusters of the living limb: middle, size and turn. */
export const leafClusters=crownLimbs.filter(l=>l.live).flatMap((l,k)=>{
  const curve=new T.CatmullRomCurve3(l.path.map(p=>new T.Vector3(...p)))
  return Array.from({length:k?22:16},(_,i)=>{
    const p=curve.getPointAt(Math.min(1,(k?.3:.62)+(k?.7:.38)*(i+.5)/(k?22:16))),r=(n:number)=>hash(k*31+i*7+n)-.5
    return {x:p.x+r(1)*2.3,y:p.y+r(2)*1.9+.35,z:p.z+r(3)*2.6,size:1.5+hash(k+i*3)*1.2,turn:hash(i+k*11)*Math.PI,tilt:r(5)*1.1}
  })
})
