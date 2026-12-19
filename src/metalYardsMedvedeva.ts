import type {Staircase} from './entrances.ts'
import type {Face} from './masonry.ts'
import type {Building,Elevation,Point,Road} from './types.ts'

export const medvedevaPorchId=163553721
export const medvedevaCheek={offset:1.09,width:.22}

export function medvedevaStair(b:Building):Staircase|undefined{
  if(b.id!==medvedevaPorchId||b.p.length!==4||b.entrances?.length!==1)return
  const [[x,z]]=b.entrances,[ax,az]=b.p[2],[bx,bz]=b.p[1]
  const dx=bx-ax,dz=bz-az,length=Math.hypot(dx,dz)
  if(Math.abs((x-ax)*dz-(z-az)*dx)>.08*length)return
  const center=((x-ax)*dx+(z-az)*dz)/(length*length)
  if(center<=0||center>=1)return
  return {edge:1,center,width:1.96,landing:.72,count:4,rise:.60,flare:0}
}
export const medvedevaDepth=(stair:Staircase,tread:number)=>stair.landing+tread*stair.count

// Both clinic walks stop just short of an apron in the map export. The
// fitted joins preserve the mapped tips and leave the nearby fences intact.
const approachTies=new Map<number,[tip:Point,end:Point,surface:string]>([
  [1444721772,[[-276.61,-1034.66],[-277.27,-1038.96],'asphalt']],
  [1436222626,[[-254.45,-986.69],[-252.63,-986.47],'concrete']],
  // The photo of Medvedieva 4 locates the small tiled join to the stair.
  [1444721775,[[-295.59,-922.64],[-295.54,-921.79],'paving_stones']]
])

export function medvedevaRoads(road:Road):Road[]{
  // Keep the surveyed junctions in the road graph. Fit the covered bend
  // to the visible corridor and leave the historical building outline intact.
  if(road.id===114806266&&road.p.length===4&&road.p[2][0]===-176.54&&road.p[2][1]===-889.91){
    return [{...road,p:[road.p[0],road.p[1],[-175.61,-889.12],[-187.32,-875.46],road.p[3]]}]
  }
  const tip=road.p.at(-1),tie=approachTies.get(road.id)
  if(tie&&tip?.[0]===tie[0][0]&&tip[1]===tie[0][1]){
    const [,end,surface]=tie
    return [road,{id:-road.id,type:'footway',w:road.w,surface,p:[tip,end]}]
  }
  return [road]
}

function window(f:Face,x:number,y:number,w:number,h:number,index:number){
  const frame=0x553a33
  f.panel(x,y-.06,w+.12,h+.12,.046,frame)
  f.pane(x,y,w,h,.055,index,0xa3a8a1)
  const bar=y+h*.72
  f.box(x,bar,w,.049,.074,.027,frame)
}

function tiles(f:Face,base:number,top:number,lod:number){
  f.panel(f.length/2,base,f.length,top-base,0,0x766756,f.batches.brick,1.75,.94)
  if(lod!==0)return
  const columns=Math.ceil(f.length/.40),width=f.length/columns
  const rows=Math.floor((top-base)/.36)
  const stone=[0xaa987b,0xab9c88,0xb6a182,0x907c69,0xa39175,0xa59789]
  for(let row=0;row<rows;row++)for(let j=0;j<columns;j++){
    const x=(j+.5)*width,y=base+row*.36,tone=stone[(row*17+j*7+(j*row)%11)%stone.length]
    f.panel(x,y,width-.022,.337,.014,tone,f.batches.plain,1,.91)
    f.panel(x,y+.112,.114,.107,.021,0x766450)
    f.panel(x,y+.129,.07,.07,.025,tone)
  }
}

export function medvedevaFront(f:Face,stair:Staircase,bottom:number,top:number,height:Elevation,lod:number,tread:number,riser:number){
  const x=stair.center*f.length
  const sill=height(f.x+f.u*x,f.z+f.v*x)+stair.rise
  const plinth=sill-.06,porchStone=0x958c7e,iron=0x32302d
  f.panel(f.length/2,bottom,f.length,plinth-bottom,0,0x6d6760,f.batches.basement,2.1,.86)
  tiles(f,plinth,top,lod)
  f.box(f.length/2,top-.16,f.length+.2,.19,.29,.34,0x595045)
  const depth=medvedevaDepth(stair,tread)
  for(let i=0;i<stair.count;i++){
    const out=stair.landing+i*tread,y=sill-i*riser
    f.box(x,bottom,stair.width,y-bottom,out,i===0?out:tread,porchStone)
    if(lod<2)f.box(x,y-.037,stair.width,.027,out+.014,.12,0xb9afa2)
  }
  for(const side of [-1,1]){
    const {offset,width}=medvedevaCheek,q=x+side*offset
    const outer=sill-.36,inner=sill+.11
    f.box(q,bottom,width,outer-bottom,depth,depth,0x77726a)
    f.poly([q-width/2,outer,depth],[q+width/2,outer,depth],[q+width/2,inner,.24],[q-width/2,inner,.24],porchStone)
    for(const edge of [-1,1]){
      const s=q+edge*width/2
      const lowerOuter:[number,number,number]=[s,outer-.18,depth],lowerInner:[number,number,number]=[s,inner-.65,.24]
      const upperInner:[number,number,number]=[s,inner,.24],upperOuter:[number,number,number]=[s,outer,depth]
      if(edge<0)f.poly(upperOuter,upperInner,lowerInner,lowerOuter,0x8a8276,.9)
      else f.poly(lowerOuter,lowerInner,upperInner,upperOuter,0x8a8276,.9)
    }
    const reach=depth-.12,railTop=sill+.89,railEnd=railTop-.46
    for(const d of [.33,1.04,reach]){
      const y=railTop+(railEnd-railTop)*(d-.33)/(reach-.33)
      f.box(q,y-.76,.045,.76,d+.023,.046,iron,true)
    }
    const a=q-.026,c=q+.026
    f.poly([a,railEnd,reach],[c,railEnd,reach],[c,railTop,.33],[a,railTop,.33],iron)
    f.poly([c,railEnd-.042,reach],[c,railTop-.042,.33],[c,railTop,.33],[c,railEnd,reach],iron)
    f.poly([a,railTop-.042,.33],[a,railEnd-.042,reach],[a,railEnd,reach],[a,railTop,.33],iron)
  }
  f.panel(x,sill,1.07,2.29,.04,0x3b322b)
  f.pane(x,sill+.27,.81,1.78,.053,4,0x777b72)
  const second=sill+3.82,balconyWidth=5.08,balconyDepth=.93
  f.box(x,second-.23,balconyWidth,.24,balconyDepth,balconyDepth,0x51483c,true)
  const bar=0x6a493b
  f.box(x,second+.72,balconyWidth,.043,balconyDepth,.047,bar,true)
  for(const side of [-1,1])f.box(x+side*(balconyWidth/2-.04),second+.72,.044,.043,balconyDepth,balconyDepth,bar,true)
  const count=lod===2?12:30
  for(let i=0;i<=count;i++){
    const q=x+(i/count-.5)*(balconyWidth-.08)
    f.box(q,second,.027,.72,balconyDepth+.018,.033,bar)
    if(lod!==2)f.box(q,second+.11,.034,.32,balconyDepth+.085,.09,bar,true)
  }
  for(const side of [-1,1]){
    window(f,x+side*1.48,sill+.69,.74,1.78,3)
    for(const d of [4.8,6.2,7.6,10.2,11.6,13]){
      const q=x+side*d
      if(q<.9||q>f.length-.9)continue
      window(f,q,sill+.81,.86,1.71,3)
      window(f,q,second+.22,.87,1.96,5)
    }
  }
  for(const d of [-1.53,0,1.53])window(f,x+d,second+.02,.84,2.08,5)
}
