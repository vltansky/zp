import type {Face} from './masonry.ts'
import {avenueOddTibet} from './avenueOddTibet.ts'
import {displayGlass} from './shopGlass.ts'
import {interiors} from './retail.ts'
import type {Elevation} from './types.ts'

type Front = 'horoscope'|'redDisplay'|'windows'|'notary'|'shops'|'tibet'
interface Wall {edge:number; bays:readonly (readonly [left:number,right:number,front:Front])[]}
interface Bay {left:number;right:number;front:Front}

// Survey offsets run from the start of the outward Face, in metres.
// Photos identify the order and division of entrances. Widths and recess
// depths are estimates from the spans between masonry piers.
export const avenueOddWalls=new Map<number,readonly Wall[]>([
  [114432057,[{edge:1,bays:[[91.25,99.25,'tibet']]}]],
  [163559970,[
    {edge:1,bays:[[13.4,39.9,'redDisplay']]},
    {edge:5,bays:[[.37,7.47,'horoscope']]}
  ]],
  [163557387,[
    {edge:1,bays:[[22.4,31.3,'shops'],[32.6,37.7,'shops'],[43.3,49.5,'shops'],[50.3,56.9,'windows'],[57.7,63.1,'notary']]}
  ]]
])

export function avenueOddBays(wall:Wall,length:number):Bay[]{
  // If an OSM revision shortens a wall, leave its new corner clear.
  return wall.bays.filter(([,right])=>right<=length-.12).map(([left,right,front])=>({left,right,front}))
}

const stone=0xcec7b9,plinth=0x64615d,frame=0xaba8a0,doorGlass=interiors.indexOf('office')
const windowGlass=interiors.indexOf('showroom'), cafeGlass=interiors.indexOf('cafe')

function bayDoor(f:Face,x:number,y:number,w:number,back:number,metal:number,index:number,lod:number,double=false){
  f.panel(x,y,w,2.47,back,0x262521)
  displayGlass(f,x,y+.12,w-.18,2.2,index,undefined,false,back+.015)
  // Keep recess depth at medium and far range. The walkable threshold
  // stays on the stock building collision edge.
  const halves=double?[-w/2,0,w/2]:[-w/2,w/2]
  for(const offset of halves)f.box(x+offset,y+.07,.085,2.4,back+.13,.15,metal)
  f.box(x,y+2.29,w,.085,back+.13,.13,metal)
  f.box(x,y+.11,w,.081,back+.13,.13,metal)
  if(lod===0){
    for(const offset of double?[-.14,.14]:[w*.32])f.box(x+offset,y+.91,.046,.35,back+.21,.1,stone)
  }
}

function display(f:Face,x:number,y:number,w:number,lod:number){
  f.panel(x,y-.24,w,3.37,.435,plinth)
  const entry=x-w/2+1.36
  const run=w-2.61
  const start=x-w/2+2.44
  const span=run/8
  f.panel(start+run/2,y+.33,run,2.19,.465,0x88837b)
  displayGlass(f,start+run/2,y+.37,run-.09,2.13,windowGlass,undefined,false,.488)
  f.box(start+run/2,y+2.56,run,.67,.58,.17,0xa5362e)
  f.box(start+run/2,y+.29,run,.12,.53,.13,frame)
  for(let i=0;i<=8;i++)f.box(start+span*i,y+.39,.083,2.2,.53,.12,frame)
  if(lod===0)for(let i=1;i<8;i++)f.panel(start+span*i,y+2.57,.023,.65,.583,0x84322c)
  if(lod===0)for(let i=1;i<8;i+=2){
    const at=start+(i+.5)*span
    f.panel(at,y+.57,span*.84,1.68,.494,i===3?0xe0d8c6:0xa23f35)
    for(let j=0;j<2;j++)f.panel(at,y+1.7+j*.14,span*.49,.058,.497,i===3?0x695a51:0xdbd2bf)
  }
  f.box(entry,y-.18,2.57,3.51,.59,.155,stone)
  f.box(entry,y+2.47,2.66,.34,.68,.2,stone)
  bayDoor(f,entry,y,1.62,.602,0xe0ddd0,doorGlass,lod)
}

function horoscope(f:Face,x:number,y:number,w:number,lod:number){
  f.panel(x,y-.25,w,3.55,.423,0x66625e)
  f.box(x,y-.04,2.73,3.38,.63,.2,0xaa9070)
  bayDoor(f,x,y,1.78,.65,0x6a5142,cafeGlass,lod,true)
  f.box(x,y+3.23,w-.22,.36,.68,.28,0x123667)
  f.text('ГОРОСКОП',x,y+3.29,.26,.695,0xf7e8bb,true)

  // The 2015 dome has a blue span and a pale crown. Leave the overhead
  // profile at far range and omit seams below the first LOD transition.
  const half=w*.4
  const heights=[2.29,2.95,3.48,3.83,3.92,3.83,3.48,2.95,2.29]
  for(let i=0;i<heights.length-1;i++){
    const a=x-half+half*i/4,b=a+half/4
    const ca=heights[i],cb=heights[i+1]
    const da=1.87-.7*Math.abs(i-4)/4,db=1.87-.7*Math.abs(i+1-4)/4
    const color=i===3||i===4?0x97b4ce:0x244b84
    f.poly([a,y+ca,.49],[a,y+ca,da],[b,y+cb,db],[b,y+cb,.49],color)
    f.poly([b,y+cb-.035,.49],[b,y+cb-.035,db],[a,y+ca-.035,da],[a,y+ca-.035,.49],0x183251)
  }
  if(lod===0)f.lightStrip(x,y+2.67,.42,.04,.74,0xffd194)
}

function shop181(f:Face,x:number,y:number,w:number,front:Front,lod:number){
  const listed=front!=='shops',panel=front==='notary'?0xe0bf7c:0xe7dfd1
  const finish=listed?0xc9c5ba:0xaaa99f
  f.panel(x,y-.23,w,3.36,.447,finish)
  const entry=front==='notary'?x:x+w*.21
  const doorWidth=front==='notary'?1.53:1.39
  const windowStart=x-w/2+.28,windowEnd=entry-doorWidth/2-.22
  const windowWidth=windowEnd-windowStart
  const window=(windowEnd+windowStart)/2
  f.box(x,y-.04,w,.24,.53,.19,plinth)
  for(const side of [-1,1])f.box(x+side*(w/2-.17),y+.10,.27,2.91,.58,.22,finish)
  bayDoor(f,entry,y+.035,doorWidth,.487,front==='notary'?0x685649:frame,doorGlass,lod)
  if(front!=='notary'){
    f.panel(window,y+.59,windowWidth,1.82,.479,0x383731)
    displayGlass(f,window,y+.63,windowWidth-.13,1.73,windowGlass,undefined,false,.503)
    f.box(window,y+.53,windowWidth+.06,.1,.56,.16,frame)
    f.box(window,y+2.34,windowWidth,.074,.551,.09,frame)
    if(lod===0)f.box(window,y+.62,.056,1.71,.553,.08,frame)
  }
  const width=listed?w-.47:w-.36
  f.box(x,y+2.56,width,listed?.62:.43,listed?.73:.58,.25,listed?panel:0x839c99)
  if(listed){
    const label=front==='notary'?'НОТАРИУС':'О К Н А'
    f.text(label,x,y+2.6,front==='notary'?.42:.5,.752,front==='notary'?0x513126:0xa81d24)
  }
}

export function avenueOddFront(f:Face,id:number,edge:number,lod:number,grade:Elevation){
  const wall=avenueOddWalls.get(id)?.find(wall=>wall.edge===edge)
  if(!wall)return false
  for(const {left,right,front} of avenueOddBays(wall,f.length)){
    const x=(left+right)/2,w=right-left,y=grade(f.x+f.u*x,f.z+f.v*x)
    switch(front){
      case 'tibet': avenueOddTibet(f,x,y,w,lod);break
      case 'redDisplay': display(f,x,y,w,lod);break
      case 'horoscope': horoscope(f,x,y,w,lod);break
      default: shop181(f,x,y,w,front,lod)
    }
  }
  return true
}
