import {finish69,stair69} from '../edu/borodynskyi.ts'
import {steps} from '../facades.ts'
import {Face} from '../masonry.ts'
import {schoolDoor} from '../schoolPorch.ts'
import type {Point} from '../types.ts'
import type {BuildingHooks,Place} from './place.ts'

const pale=0xe1dfd4,red=0xae7460,tar=0x67686a

// 2012 audit, fig. 3.1. Split the comb at the back of the classroom bar.
// The four single-storey fingers face Ladozka. The higher sports wing
// across the entrance court has its own strip of clerestory windows.
const school69:BuildingHooks={shell({b,building,bottom,top,y,lod,cap}){
  const p=building.p
  if(p.length!==22)return false
  const divide=(a:Point,c:Point,t:number):Point=>[a[0]+t*(c[0]-a[0]),a[1]+t*(c[1]-a[1])]
  const back=divide(p[0],p[1],.51),front=divide(p[0],p[1],.85)
  const blocks:Point[][]=[
    [back,front,p[5],p[6],p[7],p[11],p[12],p[15],p[16],p[19],p[20]],
    [front,...p.slice(1,6)],
    [p[0],back,p[20],p[21]],p.slice(16,20),p.slice(12,16),p.slice(7,12)
  ]
  for(const [i,r] of blocks.entries()){
    const main=i===0,gym=i===1,eave=main?top:y+(gym?6.95:4.14)
    cap(b,r,eave,tar)
    for(const [j,a] of r.entries()){
      const end=r[(j+1)%r.length]
      const f=new Face(end,a,b),w=f.length,m=w/2
      const entry=a===p[5],join=main&&[1,4,6,8,10].includes(j)
      // Skip the coincident side of each low attachment. Draw only
      // the exposed portion of the tall wall above its roof.
      if(i>0&&j===(i===2?1:r.length-1))continue
      const base=join?y+(j===1?6.95:4.14):bottom
      f.panel(m,base,w,eave-base,0,gym&&j!==3?red:finish69.wall,b.brick)
      if(!join)f.panel(m,bottom,w,y+.58-bottom,.025,finish69.base,b.basement)
      f.box(m,eave-.15,w+.08,.16,.12,.17,tar)
      const n=Math.floor(w/(main?5.45:4.2))
      if(n<2||gym&&j!==3&&j!==4)continue
      for(let k=0;k<n;k++){
        const span=w/n,x=span*(k+.5)
        for(let row=0;row<(main?3:1);row++){
          const sill=y+(gym?4.06:1.05)+row*(top-y-.66)/3
          if(sill<base||entry&&!row&&Math.abs(x-w*stair69.center)<5.5)continue
          const width=span-(main?.84:1.04),h=gym?1.68:1.96
          if(main)f.panel(x,sill-.22,width+.34,h+.31,.024,pale)
          f.pane(x,sill,width,h,.049,1+3*((row+k)%4),pale)
          if(main&&k)f.panel(k*span,sill-.28,.65,h+.56,.045,red,b.brick)
          if(lod===2)continue
          for(const side of [-1,0,1])f.panel(x+width*side/4,sill,.067,h,.074,pale)
          f.panel(x,sill+h*.74,width,.063,.079,pale)
          if(!lod)f.box(x,sill-.09,width+.19,.095,.15,.17,0xa19d94)
        }
      }
      if(entry){
        const x=w*stair69.center,h=y+stair69.rise
        steps(f,building.id,y,finish69.base)
        f.panel(x,h,9.1,2.82,.049,finish69.base,b.brick)
        schoolDoor(f,x,h,2.36,pale,2)
        for(const s of [-1,1]){
          f.pane(x+s*3.18,h+.57,2.63,1.92,.08,4,pale)
          if(lod<2)for(let t=-2;t<=2;t++)f.panel(x+s*3.18+t*.51,h+.54,.07,1.96,.11,pale)
        }
        f.box(x,h+2.67,9.54,.18,1.99,2.04,pale,true)
        f.box(x,h+2.85,9.63,.08,2.04,2.09,tar,true)
      }
    }
  }
  return true
}}

export const place:Place={name:'borodynskyiSchool',buildings:[[91462310,school69]]}
