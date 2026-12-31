import {size,type Cell,type World} from '../../geography.ts'
import {avenue,walk} from './ferroPlan.ts'

// Spacing is estimated from the perspective and breaks in the planting,
// not a count of every fixture. Use the ordinary park light at this scale.
export function avenuePlanting(w:World,cell:Cell){
  const result:{kind:'tree'|'lamp',x:number,z:number,a:number,seed:number,shrub?:number,grove:boolean}[]=[]
  if(!cell.areas.some(a=>a.id===walk))return result
  const put=(u:number,t:number,kind:'tree'|'lamp',shrub?:number)=>{
    const [x,z]=avenue(u,t)
    if(Math.floor(x/size)!==cell.i||Math.floor(z/size)!==cell.j||w.wall(x,z,shrub?.6:1))return
    result.push({kind,x,z,a:0,seed:Math.round(31+t),shrub,grove:kind==='tree'&&!shrub})
  }
  for(let t=13;t<129;t+=20){
    put(0,t,'lamp')
    for(let j=-1;j<5;j++)put(j%2?.24:-.24,t+2.6*j+1.5,'tree',j%2?.85:1.13)
  }
  for(const t of [14,25,36,55,72,98]){
    put(-8,t,'tree')
    put(8,t+4,'tree')
  }
  return result
}
