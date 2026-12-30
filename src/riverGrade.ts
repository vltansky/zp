import {bedZ,inlandDistance} from './khortytsia/sichGorge.ts'
import type {Elevation,Point} from './types.ts'

type Page=[number,number,string|number]
export type RiverGrade={levels:[number,number];pages:Page[];stone:Page[];rocks?:{id:number;p:Point[]}[]}
const stride=33

// Січові Ворота. The two cliff lines meet at the river, so the DEM
// averages across the cleft. Shape only dry 4 m vertices, before triangle
// interpolation, so walkers and terrain meshes agree on both sides.
function sichGates(x:number,z:number,h:number,water:number){
  const inland=inlandDistance(x)
  if(inland<0||inland>=32||h<=water)return h
  const d=Math.abs(z-bedZ(inland))
  if(d>=16)return h
  const fade=Math.min(1,(32-inland)/10,(h-water)/5)
  // The mapped shoulders reach about 29 m before the DEM blends into water.
  const rim=(3.6+Math.max(0,29-h))*Math.max(0,1-Math.abs(d-9)/6)
  const cut=Math.max(0,h-water-1-inland*.32)*Math.min(1,Math.max(0,(8-d)/6))
  return h+(rim-cut)*fade
}

// The high bit selects the pool. The other seven bits blend from the
// untouched surface model to the level inferred from offshore samples.
export function riverGrade(data:RiverGrade,base:Elevation):Elevation{
  const levels=data.levels
  const pages=new Map<number,number|string|Uint8Array>()
  const pageGrid:(number|string|Uint8Array|undefined)[]=new Array(65536)
  for(const [i,j,block] of data.pages){
    pages.set(i*65536+j,block)
    const ii=i+128,jj=j+128
    if(((ii|jj)&~255)===0)pageGrid[(ii<<8)|jj]=block
  }

  function vertex(x:number,z:number,code:number){
    const weight=code&127
    const level=levels[code>>7]
    if(weight===127)return level
    const h=base(x,z)
    const y=h+(level-h)*(weight/127)
    return sichGates(x,z,y,level)
  }

  return (x,z)=>{
    const i=Math.floor(x/128),j=Math.floor(z/128)
    const ii=i+128,jj=j+128,inGrid=((ii|jj)&~255)===0
    let page=inGrid?pageGrid[(ii<<8)|jj]:pages.get(i*65536+j)
    if(page===undefined)return base(x,z)
    if(typeof page==='number')return vertex(x,z,page)
    if(typeof page==='string'){
      // Decode only when this worker or the main thread first needs the tile.
      // Adjacent pages share samples so eviction cannot change their seam.
      page=Uint8Array.from(atob(page),c=>c.charCodeAt(0))
      if(inGrid)pageGrid[(ii<<8)|jj]=page
      pages.set(i*65536+j,page)
    }
    const u=Math.floor(x/4)*4,v=Math.floor(z/4)*4
    const n=((v-j*128)*stride+u-i*128)/4
    const c0=page[n],c1=page[n+1],c2=page[n+stride],c3=page[n+stride+1]
    // Open water tiles have all four quad corners pinned to the same pool level.
    if(c0===c1&&c0===c2&&c0===c3&&(c0&127)===127)return levels[c0>>7]
    const a=(x-u)/4,b=(z-v)/4
    if(!a&&!b)return vertex(u,v,c0)
    if(!(c0|c1|c2|c3)&&
      (x< -2948||x> -2912||z< -1408||z> -1360))return base(x,z)
    // Interpolate the actual PlaneGeometry triangle, including on land.
    // Sampling only the smooth DEM here can put a walker inside the bank.
    const l=vertex(u+4,v,c1),r=vertex(u,v+4,c2)
    return a+b<=1?vertex(u,v,c0)*(1-a-b)+l*a+r*b:
      vertex(u+4,v+4,c3)*(a+b-1)+l*(1-b)+r*(1-a)
  }
}
