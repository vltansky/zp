import type {Point} from './types.ts'

// Layout shared by the boulevard and Mayakovsky Square renderers and their
// specs. Sources and uncertainty: docs/west.md and docs/prospect.md.

// Three- and four-storey houses of the late 1940s-50s along бульвар
// Шевченка carry hipped roofs of red or brown sheet steel (Commons
// photographs 2016-2026). The exact tone of each roof is not surveyed.
export const boulevardRoofs=new Set([118587475,118587476,118587478,137939398,137939400,138150861,
  138219143,138219151,143977979,164372384,164433967,164372278,115537714,115537719])
// Painted or rusting sheet iron on the old houses of other towns.
export const ironRoofs=[0x6c4238,0x7a4a3b,0x5f6a63,0x74797b,0x6a3229,0x84898a]
export const boulevardTiles=[0x6c2a24,0x632d27,0x763329,0x5d2924,0x6a3229]

// Shift every edge of a clockwise ring by d (positive = inward) and meet
// neighbouring lines at their intersection. Parallel neighbours keep the
// shifted vertex. Returns undefined when the result folds over itself.
export function insetRing(ring:Point[],d:number):Point[]|undefined{
  const n=ring.length
  const dirs=ring.map((a,i)=>{
    const b=ring[(i+1)%n],l=Math.hypot(b[0]-a[0],b[1]-a[1])
    return [(b[0]-a[0])/l,(b[1]-a[1])/l] as Point
  })
  const out:Point[]=[]
  for(let i=0;i<n;i++){
    const [pu,pv]=dirs[(i+n-1)%n],[u,v]=dirs[i],[x,z]=ring[i]
    // Inward normal of a clockwise Face edge is (v,-u).
    const cross=pu*v-pv*u
    if(Math.abs(cross)<.05){out.push([x+v*d,z-u*d]);continue}
    const ax=x+pv*d,az=z-pu*d,bx=x+v*d,bz=z-u*d
    const t=((bx-ax)*v-(bz-az)*u)/cross
    out.push([ax+pu*t,az+pv*t])
  }
  if(d<=0)return out
  // Each moved vertex must keep the original direction of its edges and
  // stay at least d away from every original wall.
  for(let i=0;i<n;i++){
    const a=out[i],b=out[(i+1)%n],[u,v]=dirs[i]
    if((b[0]-a[0])*u+(b[1]-a[1])*v<.2)return
    for(let j=0;j<n;j++){
      const p=ring[j],q=ring[(j+1)%n],[eu,ev]=dirs[j],l=Math.hypot(q[0]-p[0],q[1]-p[1])
      const s=Math.max(0,Math.min(l,(a[0]-p[0])*eu+(a[1]-p[1])*ev))
      if(Math.hypot(a[0]-p[0]-eu*s,a[1]-p[1]-ev*s)<d*.97)return
    }
  }
  return out
}

// Бульвар Шевченка, 24/41. Heights in metres above the mean grade, scaled
// from Commons photographs (2016-2018) with the four-storey eave as the reference.
export const shevchenka24Id=143977979
export const side=8.4
const proud=.28
export const tower={eave:14.1,cornice:22.7,parapet:24.9,cap:28.7,mast:32.6}

export function towerCorners(p:Point[]):Point[]{
  // The corner at p[5] is where the front steps back. The tower takes the
  // last 8.4 m of the long boulevard edge p[5]→p[4], as on the photographs.
  const [ax,az]=p[5],[bx,bz]=p[4],l=Math.hypot(bx-ax,bz-az)
  const u=(bx-ax)/l,v=(bz-az)/l,nx=-v,nz=u
  const o:Point=[ax+nx*proud,az+nz*proud]
  return [o,[o[0]+u*side,o[1]+v*side],[o[0]+u*side-nx*side,o[1]+v*side-nz*side],[o[0]-nx*side,o[1]-nz*side]]
}

// Соборний, 151. Offsets along the avenue front from the passage axis.
export const avenue151Id=60908481
export const bayHalf=7.6
export const inner=2.95,outer=6.7
// Houses of the Vegman ensemble at площа Маяковського share buff ceramic ashlar,
// a grey-brown cornice and shop storey (Commons photos 2013–2015). A wall given
// by two footprint vertices may carry a giant portico (151: the 16 m end facing
// the square) or a columned bay without a passage (186-А: the wall on the square).
type Ensemble={portico?:[number,number];bay?:[number,number]}
export const ensemble=new Map<number,Ensemble>([
  [avenue151Id,{portico:[2,3]}],[60908477,{}],[1383635459,{bay:[0,1]}]
])
const onWall=(e:[number,number]|undefined,p:Point[],a:Point,end:Point)=>!!e&&[a,end].includes(p[e[0]])&&[a,end].includes(p[e[1]])
export const endPortico=(id:number,p:Point[],a:Point,end:Point)=>onWall(ensemble.get(id)?.portico,p,a,end)
export const squareBay=(id:number,p:Point[],a:Point,end:Point)=>onWall(ensemble.get(id)?.bay,p,a,end)
export const inPortico=(offset:number,floor:number)=>floor>=2&&Math.abs(offset)<6.3
// Regular windows stay beside the outer shafts and above the shops. Only the
// loggia axis and the shafts of the giant order (two floors) own the wall.
export const inBay=(offset:number,floor:number)=>offset<inner+.95||floor<2&&Math.abs(offset-outer)<1.25
