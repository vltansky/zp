import type {Face} from '../../../masonry.ts'
import type {Place} from '../../place.ts'
import {blocksOf,drawBlocks,grid,strips,type Lod,type Skin,type Strip} from './parts/blocks.ts'

const SAND=0xc6b48a,TRIM=0xd6c8a6,BRICK=0x94705f,GROOVE=0x74564a
// Storeys counted in a photograph of 28 October 2016: one tall red storey, then
// five rows. The map's twelve levels do not match it. The height is an estimate.
const BASE=7.6,TOP=30
const upper:Skin={wall:SAND,trim:TRIM,roof:0x6f6a62,floor:4,first:BASE,bay:4.3,wide:2.7,high:1.95,sill:.7,parapet:2.6,cornice:0,glass:[1,3,5,7]}
const ring=[
  27953.5,10865.32,27977.86,10869.38,27986.89,10851.96,27982.06,10849.61,27999.66,10816.79,27991.08,10813.6,27959.35,10807.39,27949.26,10807.84,27938.57,10808.94,27937.18,10795.98,
  27954.55,10793.95,28000.27,10802.08,28027.91,10814.34,28020.21,10829.62,28015.34,10827.2,28005.89,10845.77,28007.74,10846.99,28006.78,10849.33,28026.68,10860.34,28040.81,10838.87,
  28035.89,10835.19,28042.04,10824.15,28073.77,10844.12,28066.97,10855.05,28060.93,10851.66,28047.72,10873.9,28064.9,10884.76,28066.84,10882.14,28069.21,10884.03,28081.28,10864.73,
  28077.43,10861.44,28084.43,10850.34,28111.9,10871.63,28139.09,10905.2,28146.27,10930.84,28114.17,10944.41,28117.19,10949.68,28072.25,10966.65,28065.67,10950.82,28054.1,10935.51,
  28044.66,10926.63,28047.34,10922.64,28040.6,10917.63,28054.89,10896.89,28039.34,10886.93,28036.41,10891.11,28032.13,10888.58,28030.01,10892.34,28017.41,10884.4,28019.01,10881.47,
  28015.36,10879.62,28017.88,10875.04,28002.03,10865.99,27987.3,10889.73,27982.51,10886.28,27980.02,10889.29,27967.55,10885.21,27953.31,10883.07
]
const blocks=blocksOf([[0,TOP,ring]])
let walls:Strip[]|undefined

function groundStorey(f:Face,y:number,bottom:number,lod:Lod){
  const {length}=f
  f.panel(length/2,bottom,length,y+BASE-bottom,0,BRICK)
  const n=length<2.2?0:Math.max(1,Math.floor((length-.5)/upper.bay)),step=length/Math.max(1,n)
  if(lod===2){if(n)f.panel(length/2,y+2.8,length*.5,2.5,.04,0x4d4a48);return}
  if(!lod)for(let h=.9;h<BASE-.8;h+=.95)f.panel(length/2,y+h,length,.09,.03,GROOVE)
  for(let i=0;i<n;i++){
    const x=(i+.5)*step,w=Math.min(2.7,step-.35)
    if(!lod)f.panel(x,y+2.4,w+.9,3.4,.05,BRICK)
    f.pane(x,y+2.8,w,2.5,.08,1+2*(i%4))
    if(!lod)f.box(x,y+5.3,w+.9,.5,.16,.16,BRICK)
  }
  f.box(length/2,y+BASE-.35,length+.1,.35,.25,.25,BRICK,true)
}

export const place:Place={name:'kharkiv-karazin-north-building',buildings:[[33840932,{shell({b,y,bottom,lod}){
  walls??=strips(blocks)
  drawBlocks(b,y,bottom,blocks,walls,upper,lod,(f,s)=>{
    groundStorey(f,y,bottom,lod)
    grid(f,y,BASE,s.to,bottom,upper,lod,Math.round(s.a[0]))
    f.box(f.length/2,y+TOP-1.9,f.length+1,.55,.9,.9,TRIM,true)
    if(lod<2)f.box(f.length/2,y+TOP-2.6,f.length+.1,.5,.25,.25,TRIM,true)
    return true
  })
  return true
}}]]}
