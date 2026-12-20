import {dumkaBays,dumkaRailDepth as rail,dumkaTerraces} from '../dumkaTerraces.ts'
import {Face,type Vertex} from '../masonry.ts'
import {strip} from '../fittings.ts'
import type {Place} from './place.ts'

const iron=0x38332c,stone=0x786f66
const greens=[0x546426,0x819343,0x384c21,0x637e33]

// Each leaf has a drooping tip and an underside, visible from the seats
// and from the opposite pavement without a transparent foliage material.
function leaf(f:Face,x:number,y:number,i:number){
  const a=i*2.4,dx=Math.cos(a),dz=Math.sin(a)
  const reach=.085+.025*(i%5),h=.078+.037*(i%5)+.023*Math.sin(i*7)
  const root:Vertex=[x,y,rail-.09]
  const mid:Vertex=[x+dx*reach*.55,y+h,root[2]+dz*reach*.55]
  const tip:Vertex=[x+dx*reach,y+h*(.37+.18*Math.cos(i)),root[2]+dz*reach]
  const left:Vertex=[mid[0]-.027*dz,mid[1],mid[2]+.027*dx]
  const right:Vertex=[mid[0]+.027*dz,mid[1],mid[2]-.027*dx]
  const tint=greens[i%4]
  const stem:Vertex=[x+.009*dz,y,root[2]-.009*dx]
  const end:Vertex=[tip[0]+.005*dz,tip[1],tip[2]-.005*dx]
  f.poly(root,left,right,stem,tint)
  f.poly(stem,right,left,root,tint,.78)
  f.poly(left,tip,end,right,tint,.91)
  f.poly(right,end,tip,left,tint,.74)
}

export const place:Place={name:'dumka',buildings:[[680080215,{
  facade:({building,b,elevation,lod})=>{
    const f=new Face(building.p[14],building.p[13],b)
    const foot=(u:number)=>elevation(f.x+f.u*u-f.v*rail,f.z+f.v*u+f.u*rail)
    for(const {offset,width} of dumkaTerraces){
      const start=f.length/2+offset-width/2,bay=width/dumkaBays
      for(let i=0;i<=dumkaBays;i++){
        const u=start+bay*i
        f.box(u,foot(u)+.35,.294,.53,rail+.049,.294,stone,true)
        f.box(u,foot(u)+.88,.326,.043,rail+.065,.326,0xad9d89,true)
        if(i===dumkaBays)continue
        const x=u+bay/2,y=foot(x),span=bay-.31
        f.box(x,y+.652,span,.168,rail+.02,.235,0xefe2bc,true)
        f.box(x,y+.79,span+.018,.036,rail+.039,.264,0xffefcf,true)
        f.box(x,y+.819,span-.04,.009,rail,.194,0x392818,true)
        f.box(x,y+.622,span,.033,rail+.014,.238,iron,true)
        for(let j=0;j<4;j++){
          const l=u+.155+j*span/4,r=l+span/4
          if(lod<2){
            // The sign of the width flips winding for the seated view.
            for(const width of [.024,-.024]){
              strip(f,l,y+.36,r,y+.65,rail+.021,width,iron)
              strip(f,l,y+.65,r,y+.36,rail+.021,width,iron)
            }
          }
          if(j){
            for(const d of [rail+.045,rail-.206])f.box(l,y+.36,.024,.45,d,.026,iron,true)
            f.box(l,y+.346,.024,.023,rail+.045,.277,iron,true)
          }
          for(let k=0;k<(lod===2?4:lod?9:21);k++){
            leaf(f,l+(r-l)*((k*13%21)+.5)/21,y+.818,k+31*j+47*i+13*(offset<0?1:0))
          }
        }
      }
    }
    // cinemaFront still draws the stone plinth, canopy and both archways.
    return false
  }
}]]}
