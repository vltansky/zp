import type {Place} from './place.ts'
import {Face} from '../masonry.ts'
import {windowCount} from '../buildingStyle.ts'

// The photo catalogue uses 46/21, but only the long return of way 279454652 matches.
const terracottaHouse=279454652
function terracottaBay(i:number){return i%2===1}

function terracottaFront(f:Face,y:number,rise:number,top:number,near:boolean){
  const n=windowCount('house',5,f.length),pitch=f.length/n
  const brick=0xa15949,lip=0x87473e,rose=0xc27a66
  for(let i=0;i<n;i++){
    if(!terracottaBay(i))continue
    const x=(i+.5)*pitch
    for(let j=1;j<=4;j++){
      const floor=y+rise*j,d=j<3?.84:.18
      f.box(x,floor,3.04,rise,d,d+.02,brick)
      f.pane(x,floor+.71,1.74,1.96,d+.03,2)
      if(!near)continue
      for(const k of [-1,1]){
        f.box(x+k*.93,floor+.61,.12,2.18,d+.09,.11,lip)
        f.box(x+k*1.39,floor,.25,rise,d+.12,.14,rose)
      }
      f.box(x,floor+.58,2.07,.13,d+.17,.2,rose)
      f.box(x,floor+2.67,2.01,.13,d+.11,.14,lip)
      if(j===3)for(let a=0;a<12;a++){
        const point=(i:number,r:number):[number,number,number]=>[x+r*Math.cos(i*Math.PI/6),floor+3.18+r*Math.sin(i*Math.PI/6),d+.07]
        f.poly(point(a,.27),point(a,.35),point(a+1,.35),point(a+1,.27),lip)
      }
    }
    for(const j of [2,3]){
      const h=y+j*rise
      f.box(x,h-.18,3.33,.23,1.05,1.07,lip)
      if(near)f.box(x,h+.05,3.42,.11,1.13,1.15,rose)
    }
    f.box(x,y+rise*5,3.04,top-y-5*rise-.32,.18,.2,brick)
  }
}

export const place:Place={
  name:'sobornyi-44',
  buildings:[[terracottaHouse,{
    upperBay:(edge,i)=>edge===7&&terracottaBay(i),
    facade:({building:{p},b,y,top,lod})=>{
      terracottaFront(new Face(p[0],p[7],b),y,3.27,top,lod===0)
      return false
    }
  }]]
}
