import {leaf} from './climbers.ts'
import {hash,Face} from './masonry.ts'
import {strip} from './fittings.ts'
import type {Elevation} from './types.ts'

// This bed is part of the building page to keep plant stems, plinth and grille
// in the same LOD as the wall. Heights follow the ground, not the window datum.
export function planting(f:Face,height:Elevation){
  const ground=(u:number,d:number)=>height(f.x+f.u*u-f.v*d,f.z+f.v*u+f.u*d)
  const sunflower=(u:number,d:number,h:number,seed:number,bloom:boolean)=>{
    const y=ground(u,d),dx=(hash(seed)*2-1)*.14
    const shades=[0x5a905c,0x568958,0x467353,0x547458,0x7a995e,0x427346]
    const n=Math.floor(h*10)+3
    strip(f,u,y-.15,u+dx,y+h,d,.016,0x465027)
    for(let j=0;j<n;j++){
      const t=j/n,a=5*hash(403+seed)+j*2.39
      const ln=(.119+hash(seed*148+j)*.181)*(1.15-t*.46)
      const phase=(j%2?.71:-.71)+Math.cos(a)*.59
      const shade=shades[(seed+j)%6]
      leaf(f,[u+dx*t+ln*.4*Math.cos(a),y+t*h,d+ln*.4*Math.sin(a)],ln*.78,ln,phase,Math.sin(a)*1.41,shade,.4-t*.62)
    }
    if(bloom){
      for(let j=0;j<12;j++){
        const a=j*Math.PI/6
        strip(f,u+dx,y+h,u+dx+.09*Math.cos(a),y+h+.09*Math.sin(a),d+.012,.038,0xfacf39)
      }
      f.panel(u+dx,y+h-.033,.068,.066,d+.02,0x754921)
    }
  }
  for(const [x,n,h,depth] of [[2.52,20,1.7,1.72],[4.18,14,1.31,1.96],[8.65,13,1.16,1.95],
    [15.59,14,1.32,1.05],[17.21,21,1.28,.97],[18.49,14,1.28,1.08],[20.83,19,2.43,1.28],[26.21,27,1.51,1.73]]){
    for(let i=0;i<n;i++){
      const seed=Math.round(70*x)+i
      sunflower(x+hash(seed)*1.68-.84,depth+hash(seed+433)*.74,h*(.41+.62*hash(seed+140)),seed,x<5&&i%4===1)
    }
  }
  for(let i=0;i<39;i++){
    const u=1+i*1.18
    if(i===13||i===20||i===27)continue
    const y=ground(u,3.77)
    f.box(u,y-.096,1.163,.149+hash(i)*.09,3.78,.176,hash(i+30)>.48?0x8e8a7b:0x7e786b,true)
  }
}
