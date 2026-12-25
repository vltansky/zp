import {random,size,type Cell,type World} from './geography.ts'
import {besideAvenue} from './avenueTrees.ts'
import {yardTree} from './doorPlan.ts'
import {decodeCrowns} from './treeSurvey.ts'

type Wear={x:number,z:number,r:number,closed:boolean}
const cache=new WeakMap<Cell,Wear[]>()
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
  const around:[number,number,number][]=[]
  for(let i=c.i-1;i<=c.i+1;i++)for(let j=c.j-1;j<=c.j+1;j++){
    const code=w.at(i,j).crowns
    if(code)for(const [x,z,,d] of decodeCrowns(i,j,code))around.push([x,z,d])
  }
  for(const [x,z,h,d] of decodeCrowns(c.i,c.j,c.crowns)){
    if(h<7||!yardTree(w,x,z)||besideAvenue(c.edges,x,z))continue
    const closed=around.some(([u,v,e])=>(u!==x||v!==z)&&Math.hypot(u-x,v-z)<(d+e)*closure)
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
