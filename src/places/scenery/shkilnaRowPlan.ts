import type {Interior} from '../../retail.ts'
import type {MapDetail} from '../../mapDetail.ts'
import type {Building,City,Point} from '../../types.ts'

// Шкільна between Українська and Запорізька. Measured on street panoramas of
// July 2015, sources and guesses are listed in docs/places/shkilna.md.
export const trade=354412801,brickRow=60905870,longBlock=60905938,tower=60905941,pharmacy=354412802

/** Nine-storey panel blocks standing end-on to the street. Fascia colour of the
 * shop at the foot, or nothing where the lowest loggia is an ordinary one. */
export const panelEnds=new Map<number,number|undefined>([
  [154244031,0x8a5a41],[154244037,0xd2a42f],[154244028,0xcf7b2c],[154244032,undefined],[154244045,0x2c6da8]
])

// Metres along the street wall, from its north-western corner.
export interface Front {from:number;to:number;door?:number;fascia:number;base:number;goods?:Interior;text?:string;ink?:number;
  /** Printed film over the glass, a colour for each sheet. */
  film?:readonly number[]}
export const rowFronts:readonly Front[]=[
  {from:5.3,to:13.5,door:11.7,fascia:0xd9b32c,base:0x6e6a62,goods:'general'},
  {from:33,to:43.4,door:39,fascia:0xa3a8a6,base:0xb9b6ab,goods:'studio'},
  {from:43.6,to:51,door:46.6,fascia:0xdedfd9,base:0xb9b6ab,goods:'office'},
  {from:51.2,to:55.2,door:53.3,fascia:0x2f5d3f,base:0x76827a},
  {from:55.4,to:60,door:56.8,fascia:0xa3a8a6,base:0xb9b6ab,goods:'studio'},
  {from:62.6,to:73,door:64,fascia:0x8f2456,base:0x4e5a53,goods:'clothes',text:'ГЕРМЕС'},
  {from:73.2,to:80,door:75,fascia:0x3f5b4a,base:0x4e5a53,goods:'cafe'},
  {from:80.6,to:88.8,door:84.9,fascia:0x4c5450,base:0x8d8a83,goods:'clothes'},
  {from:89,to:103.6,door:97,fascia:0xd9d8d4,base:0x8d8a83,film:[0xc9a3c4,0xe4dfe4,0xd3b1cc,0xe9e6ea]},
  {from:104,to:119.6,door:111.5,fascia:0x3b3a78,base:0xa4553f,goods:'toys'},
  {from:120.1,to:131.6,door:120.9,fascia:0xb3262b,base:0xc9c6bf,goods:'pharmacy',text:'АПТЕКА БЛАГОДІЯ',film:[0xb9d3dd,0xc6dbe2,0x8fbcd6]}
]
// Four stacks of balconies repeat every 30.4 m, six windows between groups.
export const groups=[19.8,50.2,80.6,111],stacks=[-5.05,-1.7,1.7,5.05],lights=[7.7,10.9,14,17,19.9,22.8]
export const blockFronts:readonly Front[]=[
  {from:2.3,to:11.6,door:7,fascia:0x2f4f96,base:0xa77b68,goods:'devices'},
  {from:12.6,to:24.2,door:19,fascia:0x9c2b45,base:0xb98672,goods:'market'},
  {from:33.4,to:47.3,door:38.3,fascia:0x86b29b,base:0x9fc2ae,film:[0xc9cfca,0xd6dad5,0xc9cfca]}
]

const on=(p:readonly Point[],a:number,b:number,s:number):Point=>{
  const l=Math.hypot(p[b][0]-p[a][0],p[b][1]-p[a][1])
  return [p[a][0]+(p[b][0]-p[a][0])*s/l,p[a][1]+(p[b][1]-p[a][1])*s/l]
}
/** Position on the wall between two corners of the footprint, or undefined off it. */
export function station(p:readonly Point[],a:number,b:number,x:number,z:number){
  const l=Math.hypot(p[b][0]-p[a][0],p[b][1]-p[a][1]),u=(p[b][0]-p[a][0])/l,v=(p[b][1]-p[a][1])/l
  const s=(x-p[a][0])*u+(z-p[a][1])*v
  return Math.abs((x-p[a][0])*v-(z-p[a][1])*u)<.6&&s>-.1&&s<l+.1?s:undefined
}

// The pipe rail between the lawn and the walk stood 14-15 m off the road axis at
// all six stops. The mapped walk lies on that line, so the rail keeps to its
// road side. It breaks at the crossing and at the drive between 24 and 26.
const rails:Point[][]=[
  [[3628.4,2655.6],[3689.7,2730]],[[3694.9,2736.4],[3738.9,2791.4]],[[3738.9,2791.4],[3788.9,2851.9]],
  [[3798.3,2863.3],[3831,2902.9]],[[3838.4,2911.9],[3852.4,2928.8]]
]
// Corrugated hoardings on the lawns, only the lengths that were seen.
const hoardings:Point[][]=[[[3633.1,2670.1],[3640.2,2679.3]],[[3666.5,2715.6],[3674.9,2726.9]],
  [[3748.9,2816.4],[3755.8,2824.5]],[[3756.8,2825.7],[3759.7,2830.2]]]
const added:MapDetail[]=[
  ...rails.map((p,i):MapDetail=>({id:'shkilna/rail'+i,kind:'fence',fenceType:'pipe_railing',height:.95,p,estimated:true})),
  ...hoardings.map((p,i):MapDetail=>({id:'shkilna/hoarding'+i,kind:'fence',fenceType:'corrugated',material:'grey',height:2.1,p,estimated:true})),
  {id:'shkilna/simba',kind:'kiosk',p:[[3824.4,2835.7]],angle:.9,area:29.4,size:{width:9.8,depth:3},estimated:true,
    booth:{trade:'pavilion',look:{body:0x8a2632,frame:0xd9d9d4,height:3,sill:.4,fascia:.7,sign:'blue',display:['posters','posters','shutter','shutter'],door:false,awning:undefined,extra:undefined}}},
  {id:'shkilna/doner',kind:'kiosk',p:[[3825.7,2912.1]],angle:-2.26,area:9.6,size:{width:4,depth:2.4},estimated:true,
    booth:{trade:'shawarma',look:{body:0x8a4f2a,frame:0x6b3a20,height:2.6,sill:.95,fascia:.45,sign:'shawarma',display:['menu','kitchen'],awning:.8,canopy:false,extra:undefined}}}
]

export function withShkilnaRow(city:City):City{
  const row=city.buildings.find(b=>b.id===brickRow)
  if(!row||city.details?.some(d=>d.id==='shkilna/simba'))return city
  return {...city,details:[...city.details??[],...added],buildings:city.buildings.map((b):Building=>
    b.id===trade&&b.p.length===8&&!b.entrances?.length?{...b,entrances:[on(b.p,3,4,18.9),on(b.p,3,4,23.2)]}:b)}
}
