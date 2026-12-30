import {hall} from '../culture.ts'
import type {Place} from './place.ts'
import {strip} from '../fittings.ts'
import type {Face} from '../masonry.ts'
import type {Point} from '../types.ts'

// 206 DSC 0156 (detail) and YDS 9294 (proportions). Local coordinates
// from the centre of the cornice. Cast edges into the existing stone batch.
function cityHallRelief(f:Face,m:number,y:number,lod:number){
  const light=0xfaf4e8,stone=0xe8dfd2,shadow=0xa59585
  function stroke(x:number,a:number,u:number,b:number,d:number,width:number,col=light){
    strip(f,m+x,y+a,m+u,y+b,d,width,col)
  }
  // Each interval has a folded face and a shaded lower return.
  // Mirror the path as a whole so both halves face outwards.
  function band(path:Point[],width:number,d:number){
    for(const side of [-1,1]){
      const points=side===1?path:path.slice().reverse()
      for(let i=1;i<points.length;i++){
        const [x,a]=points[i-1],[u,b]=points[i]
        const l=m+x*side,r=m+u*side,h=y+a,k=y+b
        const depth=d+(i%2)*.04,prev=d+((i-1)%2)*.04
        f.poly([l,h-.07,1.94],[r,k-.07,1.94],[r,k,depth],[l,h,prev],shadow)
        f.poly([l,h,prev],[r,k,depth],[r,k+width,depth],[l,h+width,prev],i%2?stone:light)
      }
    }
  }
  band([[1.29,1.04],[1.91,1.16],[2.26,1.31],[2.45,1.14],[3.53,1],
    [3.85,1.14],[4.76,1.01],[5.33,1.03],[5.47,1.15],[6.63,1.04]],.26,2.01)
  // The rolled drawing, crane and two faces of the building behind the tools.
  f.box(m,y+2.62,.64,.29,2.12,.19,stone)
  f.panel(m+.25,y+2.66,.10,.20,2.13,shadow)
  stroke(-.85,1.78,-.85,2.55,2.025,.07)
  stroke(-1.07,2.37,-.28,2.37,2.04,.07)
  stroke(-1.07,2.37,-.85,2.53,2.05,.04)
  stroke(-.85,2.53,-.28,2.37,2.05,.04)
  f.poly([m-.42,y+1.69,2.03],[m+.32,y+1.69,2.14],[m+.32,y+2.39,2.14],[m-.42,y+2.21,2.03],light)
  f.poly([m+.32,y+1.69,2.14],[m+.67,y+1.69,2.01],[m+.67,y+2.18,2.01],[m+.32,y+2.39,2.14],stone)
  if(lod<2)for(let i=0;i<3;i++)for(let row=0;row<2;row++){
    // Recesses follow the left face of the corner instead of cutting through it.
    const x=m-.355+i*.23,h=y+1.76+i*.055+row*.19,d=2.047+i*.034
    f.poly([x,h,d],[x+.13,h,d+.019],[x+.13,h+.123,d+.019],[x,h+.123,d],shadow)
  }
  for(const side of [-1,1]){
    // A pair of sheaves tied at the sides, with leaves below the ribbons.
    const arc=[[.66,.57],[1.05,.89],[1.23,1.49],[1.19,1.99],[.96,2.45],[.48,2.76]]
    for(let i=1;i<arc.length;i++){
      const [x,a]=arc[i-1],[u,b]=arc[i]
      stroke(side*x,a-.05,side*u,b-.05,2.07,.45,shadow)
      stroke(side*x,a,side*u,b,2.09,.38,stone)
      if(lod<2)for(const j of [-1,0,1]){
        stroke(side*(x+.11*j),a,side*(u+.11*j),b,2.11,.044)
      }
    }
    stroke(side*.94,1.57,side*1.49,1.56,2.13,.14)
    stroke(side*.89,2.03,side*1.31,2.23,2.13,.13)
    stroke(side*.36,.56,side*2.54,.44,2.12,.10,stone)
    stroke(side*1.26,.65,side*1.71,1.67,2.12,.08,stone)
    if(lod<2)for(let i=0;i<6;i++){
      const x=1.34+i*.19
      stroke(side*x,.49,side*(x+.26),.72,2.14,.12)
      stroke(side*x,.49,side*(x+.24),.34,2.14,.11)
      stroke(side*(1.27+i*.07),.7+i*.14,side*(1.52+i*.07),.83+i*.14,2.15,.11)
    }
  }
  // Open book, set square and compass in front of the wall.
  band([[0,.51],[.28,.63],[.58,.59],[.94,.69]],.12,2.16)
  stroke(-.86,.84,.93,.96,2.13,.13,stone)
  stroke(.89,.92,1.09,1.54,2.14,.13)
  stroke(1.09,1.54,-.18,.86,2.15,.12)
  stroke(-.99,1.26,.19,.89,2.16,.10)
  for(const side of [-1,1]){
    stroke(-.08,1.94,side*.49,.91,2.17,.14,shadow)
    stroke(-.08,1.99,side*.49,.96,2.18,.087)
  }
  f.box(m-.08,y+1.86,.16,.16,2.21,.11,stone)
}

export const place:Place={name:'cityHall',buildings:[[52501583,{replace:({b,building,elevation,lod,cap})=>{
  const {front,m,top}=hall(b,building,elevation,lod,cap)
  cityHallRelief(front,m,top,lod)
  return true
}}]]}
