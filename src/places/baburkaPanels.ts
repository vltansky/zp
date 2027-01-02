import {Face} from '../masonry.ts'
import type {BuildingHooks,Place} from './place.ts'

// Count from the roof because the shops hide the lower rows. Windows
// project 41 mm from the wall. At LOD 2 they are baked into the wall itself.
function bands(edge:number,levels:number,rows:number[],tone:number,blind=false):BuildingHooks{
  return {
    upperBay:blind?side=>side===edge:undefined,
    facade({building:{p},b,y,top,lod}){
      if(lod===2)return false
      const f=new Face(p[edge+1],p[edge],b),rise=(top-y-.66)/levels
      for(const row of rows)f.panel(f.length/2,top-row*rise+.04,f.length,rise-.08,.012,tone,b.stucco)
      return false
    }
  }
}

// The source edges run right to left as seen from the street.
// The blue strip disappears behind a two-storey building after six panels.
export const place:Place={name:'baburka-panels',buildings:[
  [112067850,bands(3,9,[2,3,4],0x915b4e)],
  [112067836,bands(5,9,[2,3,4],0x915b4e)],
  [51014136,bands(0,10,[3,6],0xe4e2dc,true)],
  [51014137,bands(0,10,[3],0xe4e2dc,true)],
  [51014138,{upperBay:edge=>edge===0}],
  [1541094823,{upperBay:edge=>edge===1}],
  [112167212,{
    upperBay:edge=>edge===1,
    facade({building:{p},b,y,top}){
      const f=new Face(p[2],p[1],b),rise=(top-y-.66)/9
      for(let i=1;i<=6;i++)
        f.panel(f.length/2,top-i*rise+.04,f.length*.24,rise-.08,.05,0x536e9b,b.stucco)
      return false
    }
  }],
  [112260620,{upperBay:edge=>edge===3}],
  [98977354,{
    upperBay:edge=>edge===0,
    // First floor of the same blind end, between p[0] and p[1].
    covered:(x,z)=>Math.abs((x+4356.47)*11.22+(z-3784.6)*10.43)<2,
    facade({building:{p},b,y,top,lod}){
      if(lod===2)return false
      const f=new Face(p[1],p[0],b),rise=(top-y-.66)/9
      const x=f.length*.65,base=y+.66
      // Only the bottom of the repeat above the grey panel is visible.
      const ink=0x536379
      for(const [row,n] of [[0,10],[2,2]]){
        const h=base+row*rise+.21
        const path=[[0,0],[2.4,0],[2.4,2.4],[0,2.4],[0,.46],[1.94,.46],[1.94,1.94],[.46,1.94],[.46,.92],[1.48,.92],[1.48,1.48]]
        for(let i=0;i<n;i++){
          const [a,c]=path[i],[d,e]=path[i+1]
          f.panel(x-1.2+(a+d)/2,h+Math.min(c,e)-.09,Math.abs(a-d)+.18,Math.abs(c-e)+.18,.07,ink)
        }
      }
      f.panel(x,base+rise+.05,2.85,rise-.1,.05,0x96989b,b.stucco)
      return false
    }
  }]
]}
