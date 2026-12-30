import {random,size,type Cell,type World} from './geography.ts'
import {besideAvenue} from './avenueTrees.ts'
import {yardTree} from './doorPlan.ts'
import {decodeCrowns} from './treeSurvey.ts'

type Wear={x:number,z:number,r:number,closed:boolean}
const cache=new WeakMap<Cell,Wear[]>()
// Cache decoded crowns per cell so each page is decoded once across its 3x3
// neighbourhood rather than nine times.
const decodedCache=new WeakMap<Cell,Float64Array>()
function crownsOf(cell:Cell){
  let flat=decodedCache.get(cell)
  if(flat)return flat
  const buf:number[]=[]
  for(const [x,z,h,d] of decodeCrowns(cell.i,cell.j,cell.crowns!))buf.push(x,z,h,d)
  flat=new Float64Array(buf)
  decodedCache.set(cell,flat)
  return flat
}
// Crowns closer than 1.2x touching form a closed canopy: grass dies back to
// bare earth there and the patches merge (photo y2, docs/places/grove-wear.md).
const closure=.6

// Yard trees by avenue homes, read from this page and its eight neighbours
// so canopy closure does not change at a page edge.
export function groveWear(w:World,c:Cell){
  const done=cache.get(c)
  if(done)return done
  const out:Wear[]=[]
  cache.set(c,out)
  if(!c.crowns)return out
  // Filter candidate yard trees first; cells with none skip scanning and
  // bucketing the 3x3 neighbourhood completely.
  const own=crownsOf(c)
  const candX:number[]=[],candZ:number[]=[],candD:number[]=[]
  let minX=Infinity,minZ=Infinity,maxX=-Infinity,maxZ=-Infinity,maxCandD=0
  for(let k=0;k<own.length;k+=4){
    const x=own[k],z=own[k+1],h=own[k+2],d=own[k+3]
    if(h<7||!yardTree(w,x,z)||besideAvenue(c.edges,x,z))continue
    candX.push(x);candZ.push(z);candD.push(d)
    if(x<minX)minX=x;if(z<minZ)minZ=z;if(x>maxX)maxX=x;if(z>maxZ)maxZ=z
    if(d>maxCandD)maxCandD=d
  }
  if(!candX.length)return out
  // Bucket neighbouring crowns within a tight halo of the candidates into a
  // 16 m grid so closure checks only visit nearby stems.
  const halo=(maxCandD+30)*closure
  const bx0=minX-halo,bz0=minZ-halo,bx1=maxX+halo,bz1=maxZ+halo
  const step=16
  const cols=Math.max(1,Math.floor((bx1-bx0)/step)+1)
  const rows=Math.max(1,Math.floor((bz1-bz0)/step)+1)
  const buckets:(number[]|undefined)[]=new Array(cols*rows)
  const around:number[]=[]
  let maxD=0
  const minI=Math.max(c.i-1,Math.floor(bx0/size)),maxI=Math.min(c.i+1,Math.floor(bx1/size))
  const minJ=Math.max(c.j-1,Math.floor(bz0/size)),maxJ=Math.min(c.j+1,Math.floor(bz1/size))
  for(let i=minI;i<=maxI;i++)for(let j=minJ;j<=maxJ;j++){
    const n=w.at(i,j)
    if(!n.crowns)continue
    const flat=crownsOf(n)
    for(let k=0;k<flat.length;k+=4){
      const x=flat[k],z=flat[k+1],d=flat[k+3]
      if(x<bx0||x>bx1||z<bz0||z>bz1)continue
      if(d>maxD)maxD=d
      const idx=around.length
      around.push(x,z,d)
      const bx=Math.floor((x-bx0)/step),bz=Math.floor((z-bz0)/step)
      const slot=bz*cols+bx
      let list=buckets[slot]
      if(!list)buckets[slot]=list=[]
      list.push(idx)
    }
  }
  for(let cIdx=0;cIdx<candX.length;cIdx++){
    const x=candX[cIdx],z=candZ[cIdx],d=candD[cIdx]
    const reach=(d+maxD)*closure
    const minBx=Math.max(0,Math.floor((x-reach-bx0)/step))
    const maxBx=Math.min(cols-1,Math.floor((x+reach-bx0)/step))
    const minBz=Math.max(0,Math.floor((z-reach-bz0)/step))
    const maxBz=Math.min(rows-1,Math.floor((z+reach-bz0)/step))
    let closed=false
    for(let bz=minBz;bz<=maxBz&&!closed;bz++){
      for(let bx=minBx;bx<=maxBx&&!closed;bx++){
        const list=buckets[bz*cols+bx]
        if(!list)continue
        for(let m=0;m<list.length;m++){
          const idx=list[m],u=around[idx],v=around[idx+1],e=around[idx+2]
          if(u===x&&v===z)continue
          const dx=u-x,dz=v-z,lim=(d+e)*closure,d2=dx*dx+dz*dz,l2=lim*lim
          if(d2<l2*.999999||(d2<l2*1.000001&&Math.hypot(dx,dz)<lim)){closed=true;break}
        }
      }
    }
    out.push({x,z,r:d*.45,closed})
  }
  return out
}

// Low red without green or blue is bare earth in the ground mask. Paint
// before paths and paving so those overwrite the wear where they cross.
// Stamps reach past the page by up to a crown radius; neighbours paint the
// same trees, so the texture gutter matches on both sides.
export function paintGroveWear(g:CanvasRenderingContext2D,w:World,c:Cell){
  const x0=c.i*size,z0=c.j*size,trees:Wear[]=[]
  for(let i=c.i-1;i<=c.i+1;i++)for(let j=c.j-1;j<=c.j+1;j++){
    const n=w.at(i,j)
    for(const t of groveWear(w,n))if(t.x+t.r>x0-1&&t.x-t.r<x0+size+1&&t.z+t.r>z0-1&&t.z-t.r<z0+size+1)trees.push(t)
  }
  for(const {x,z,r,closed} of trees){
    const rnd=random(Math.round(x*613+z*271))
    const reach=closed?r*1.25:r*.9
    const core=g.createRadialGradient(x,z,0,x,z,reach)
    core.addColorStop(0,closed?'#1c0000f0':'#280000b8')
    core.addColorStop(.55,closed?'#240000cc':'#2c000070')
    core.addColorStop(1,'#30000000')
    g.fillStyle=core
    g.fillRect(x-reach,z-reach,reach*2,reach*2)
    // Tufts that survive in the dappled light, and darker scuffs of litter.
    for(let k=0;k<(closed?16:7);k++){
      const a=rnd()*Math.PI*2,u=Math.sqrt(rnd())*reach*.9
      g.beginPath()
      g.ellipse(x+Math.cos(a)*u,z+Math.sin(a)*u,.25+rnd()*.7,.2+rnd()*.45,a,0,Math.PI*2)
      g.fillStyle=k%3?'#b4000047':'#1a00005c'
      g.fill()
    }
  }
}
