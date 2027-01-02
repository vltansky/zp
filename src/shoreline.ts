import type {Area,Point} from './types.ts'

type Test=(x:number,z:number)=>boolean
const size=16
const strip=(z:number)=>Math.floor(z/size)
// Edges this close to a square count as crossing it, so rounding on the exact
// test can never disagree with the stored answer.
const slack=.01
const dry=1,wet=2,mixed=3

function exact(row:Float64Array,x:number,z:number){
  let yes=false
  // Keep the original endpoint order and half-open crossing convention.
  // Reversing the arithmetic can flip a point exactly on the waterfront.
  for(let n=0;n<row.length;n+=4){
    const ax=row[n],az=row[n+1],bx=row[n+2],bz=row[n+3]
    if((az>z)!==(bz>z)&&x<ax+(bx-ax)*(z-az)/(bz-az))yes=!yes
  }
  return yes
}

function entered(row:Float64Array,i:number,k:number){
  const l=i*size-slack,r=(i+1)*size+slack,t=k*size-slack,b=(k+1)*size+slack
  for(let n=0;n<row.length;n+=4){
    const ax=row[n],az=row[n+1],bx=row[n+2],bz=row[n+3]
    if((ax>=bx?ax:bx)>=l&&(ax<=bx?ax:bx)<=r&&(az>=bz?az:bz)>=t&&(az<=bz?az:bz)<=b)return true
  }
  return false
}

interface RingData {
  left:number;right:number;minZ:number;maxZ:number
  top:number;height:number;first:number;width:number
  rows:(Float64Array|undefined)[]
}

function buildRing(points:Point[]):RingData|null{
  if(!points.length)return null
  let left=Infinity,right=-Infinity,minZ=Infinity,maxZ=-Infinity
  for(let i=0;i<points.length;i++){
    const px=points[i][0],pz=points[i][1]
    if(px<left)left=px
    if(px>right)right=px
    if(pz<minZ)minZ=pz
    if(pz>maxZ)maxZ=pz
  }
  const top=strip(minZ),bottom=strip(maxZ),height=bottom-top+1
  const raw:(number[]|undefined)[]=new Array(height)
  for(let i=0,j=points.length-1;i<points.length;j=i++){
    const a=points[i],b=points[j],ax=a[0],az=a[1],bx=b[0],bz=b[1]
    // The ray never crosses a level edge, but the edge still splits the
    // squares below into water and land.
    const lo=strip(az<bz?az:bz)-top,hi=strip(az>bz?az:bz)-top
    for(let rk=lo;rk<=hi;rk++){
      let row=raw[rk]
      if(!row)raw[rk]=row=[]
      row.push(ax,az,bx,bz)
    }
  }
  const rows:(Float64Array|undefined)[]=new Array(height)
  for(let rk=0;rk<height;rk++){
    const row=raw[rk]
    if(row)rows[rk]=new Float64Array(row)
  }
  const first=strip(left),width=strip(right)-first+1
  return {left,right,minZ,maxZ,top,height,first,width,rows}
}

function ringExact(r:RingData,x:number,z:number,k:number){
  if(!(x>=r.left&&x<=r.right))return false
  const rk=k-r.top
  if(rk<0||rk>=r.height)return false
  const row=r.rows[rk]
  return row!==undefined&&exact(row,x,z)
}

// A river polygon's bounding box includes entire inland districts. Reuse
// the exact ray test on just the edges spanning this horizontal strip.
export function shoreline(area:Area):Test{
  const outer=buildRing(area.p)
  if(!outer)return ()=>false
  const holes:RingData[]=[]
  if(area.holes){
    for(let i=0;i<area.holes.length;i++){
      const h=buildRing(area.holes[i])
      if(h)holes.push(h)
    }
  }
  const {left,right,top,height,first,width,rows}=outer
  // Traffic, people and birds ask about the same streets many times a frame. A
  // square no outer or hole edge enters has one combined answer, kept after its
  // first question; only squares on a waterfront run the ray test again.
  const known=new Uint8Array(width*height)
  if(!holes.length){
    return (x,z)=>{
      if(!(x>=left&&x<=right))return false
      const k=strip(z),rk=k-top
      if(rk<0||rk>=height)return false
      const row=rows[rk]
      if(!row)return false
      const i=strip(x),idx=rk*width+(i-first)
      const held=known[idx]
      if(held===dry||held===wet)return held===wet
      if(held===mixed)return exact(row,x,z)
      const yes=exact(row,x,z)
      known[idx]=entered(row,i,k)?mixed:yes?wet:dry
      return yes
    }
  }
  const holeCount=holes.length
  const evalCombined=(row:Float64Array,x:number,z:number,k:number)=>{
    if(!exact(row,x,z))return false
    for(let h=0;h<holeCount;h++)if(ringExact(holes[h],x,z,k))return false
    return true
  }
  return (x,z)=>{
    if(!(x>=left&&x<=right))return false
    const k=strip(z),rk=k-top
    if(rk<0||rk>=height)return false
    const row=rows[rk]
    if(!row)return false
    const i=strip(x),idx=rk*width+(i-first)
    const held=known[idx]
    if(held===dry||held===wet)return held===wet
    if(held===mixed)return evalCombined(row,x,z,k)
    const yes=evalCombined(row,x,z,k)
    let isMixed=entered(row,i,k)
    if(!isMixed){
      const sl=i*size-slack,sr=(i+1)*size+slack
      for(let h=0;h<holeCount;h++){
        const hole=holes[h]
        if(hole.right<sl||hole.left>sr)continue
        const hrk=k-hole.top
        if(hrk<0||hrk>=hole.height)continue
        const hrow=hole.rows[hrk]
        if(hrow&&entered(hrow,i,k)){isMixed=true;break}
      }
    }
    known[idx]=isMixed?mixed:yes?wet:dry
    return yes
  }
}

// Streets ask about water up to 16 m beyond their own page (street.ts).
const reach=20
/** Which pages the water really reaches, out of the many its bounding box covers. */
export function waterPages(area:Area,water:Test,page:number){
  const banks=new Set<string>()
  for(const ring of [area.p,...area.holes??[]])for(let n=0,m=ring.length-1;n<ring.length;m=n++){
    const [ax,az]=ring[m],[bx,bz]=ring[n]
    for(let i=Math.floor((Math.min(ax,bx)-reach)/page);i<=(Math.max(ax,bx)+reach)/page;i++)
      for(let j=Math.floor((Math.min(az,bz)-reach)/page);j<=(Math.max(az,bz)+reach)/page;j++)banks.add(i+','+j)
  }
  // No bank near the page, so its centre answers for all of it.
  return (i:number,j:number)=>banks.has(i+','+j)||water((i+.5)*page,(j+.5)*page)
}
