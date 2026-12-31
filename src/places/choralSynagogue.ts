import {Face,type Vertex} from '../masonry.ts'
import {roundPane} from '../fanlight.ts'
import type {Place} from './place.ts'

// Troitska 27 and its neighbour share a single outline. Only the six
// western bays and their return belong to the former synagogue.
const red=0x93373b,deep=0x763336,stone=0xf1e8dc
type Lod=0|1|2
function arch(f:Face,x:number,y:number,r:number,d:number,lod:Lod){
  const n=lod===0?12:6
  const at=(i:number,radius:number):Vertex=>[x+radius*Math.cos(i*Math.PI/n),y+radius*Math.sin(i*Math.PI/n),d]
  for(let i=0;i<n;i++)f.poly(at(i,r),at(i,r+.21),at(i+1,r+.21),at(i+1,r),stone,i%2?.88:1)
}

function elevation(f:Face,width:number,bottom:number,y:number,top:number,lod:Lod,front:boolean,threshold=y){
  const mid=width/2,centre=width*2.5/6
  f.panel(mid,bottom,width+.34,top-bottom,.165,red,f.batches.brick)
  f.panel(mid,bottom,width+.36,y+.84-bottom,.18,0x656063)
  f.box(mid,top-.37,width,.47,.4,.44,stone)
  f.box(mid,y+5.04,width,.16,.35,.37,deep)
  if(lod!==2){
    f.box(mid,top-.54,width,.17,.3,.31,0xddcebd)
    f.panel(mid,y+1.31,width,.11,.21,deep)
    for(const x of [0.59,width-.59])f.box(x,y+.86,1,top-y-1.4,.27,.28,red)
  }
  if(front){
    f.box(centre,threshold,4.9,top-threshold-.24,.31,.34,red)
    f.box(centre,top-.44,5.2,.6,.54,.58,stone)
    f.poly([centre-1.7,top-.12,.52],[centre+1.7,top-.12,.52],[centre,top+1.38,.52],[centre,top+1.38,.52],0xe7d6c4)
    for(const r of [.45,.69,.93,1.17])arch(f,centre,top-.22,r,.56,lod)
    if(lod!==2)for(const side of [-1,1])for(let j=0;j<14;j++){
      f.panel(centre+side*1.83,y+.97+j*.66,1.22,.065,.325,deep)
    }
  }
  // Two paired bays, the entrance axis, and a single opening beside
  // the neighbouring house. The side spacing is approximate.
  const xs=front?[3,5.04,centre,12.75,14.79,19.38]:[2.75,6.85,10.95,15.05,19.15,23.25]
  for(const x of xs){
    const portal=front&&x===centre,d=portal?.345:.225
    if(lod<2)f.panel(x,y+5.46,1.24,.41,d,stone)
    for(const upper of [false,true]){
      const door=portal&&!upper,r=door?.96:.76
      const sill=upper?y+6.28:door?threshold+.1:y+1.56
      const spring=upper?top-1.82:y+3.73
      if(door){
        f.panel(x,sill,r*2,spring-sill,d+.01,0x412b2a)
        if(lod<2){
          f.panel(x,sill+.06,.067,2.31,d+.024,0x89614c)
          for(const side of [-1,1])f.panel(x+side*.46,sill+1,.72,1.22,d+.022,0x242b2e)
        }
      }
      else f.pane(x,sill,2*r,spring-sill,d+.01,2,0xc5ada0)
      roundPane(f,x,spring,r,0,d+.012,2,lod===0?10:5,0xcdbbaa)
      arch(f,x,spring,r,d+.035,lod)
      for(const side of [-1,1])f.panel(x+side*(r+.1),sill,.21,spring-sill,d+.04,stone)
      if(lod!==2)f.panel(x,spring-.05,2*r,.095,d+.05,0x79503d)
    }
  }
}

export const place:Place={name:'choral-synagogue',buildings:[[163935770,{
  upperBay:(edge,i)=>edge===11||edge===10&&i<6,
  facade:({ring,b,bottom,y,top,lod,elevation:height})=>{
    const front=new Face(ring[0],ring[1],b),side=new Face(ring[11],ring[0],b)
    const x=front.length*2.5/14
    elevation(front,front.length*6/14,bottom,y,top,lod,true,height(front.x+front.u*x,front.z+front.v*x))
    elevation(side,side.length,bottom,y,top,lod,false)
    return false
  }
}]]}
