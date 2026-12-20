import {krut15,krut15Steps} from './places/entrances/heroivKrut15.ts'
import {floorAboveStairToe,riser,tread} from './entrances.ts'
import {quarter16Porch} from './quarter16Facades.ts'
import {sobornyi169,type Quarter16Entry} from './quarter16Entries.ts'
import {mayak} from './mayakPlan.ts'
import type {Elevation} from './types.ts'
import {Face,hash} from './masonry.ts'
import {entry,condenser,strip} from './fittings.ts'
import {downspout} from './downspout.ts'
import {windowBars} from './porchRoof.ts'
import {apartmentBalcony} from './balcony.ts'
import {sheet,sidePlane} from './cladding.ts'

type Lod=0|1|2
const bronze=0x655240,cream=0xe8d6b9,metal=0x463c35

// The plinth, glass and door must follow the same side of the slope.
// Sample both jambs so the uphill corner cannot sink under the ground.
const grade=(f:Face,x:number,h:Elevation)=>h(f.x+f.u*x,f.z+f.v*x)
function stone(f:Face,x:number,y:number,w:number,top:number,lod:Lod){
  f.panel(x,y,w,top-y,.089,0xb9aca0,f.batches.basement,2.46,.56)
  f.box(x,top-.085,w,.087,.137,.158,0x87766a)
  if(lod!==0)return
  f.patina(x,y,w,top-y,.094,1)
  const rows=Math.floor(w/1.15)
  for(let i=0;i<rows;i++)f.panel(x+w*(i/rows-.5),y,.018,top-y-.088,.097,0x675e57)
}
function windowLight(f:Face,x:number,y:number,w:number,h:number,seed:number,lod:Lod,barred:boolean){
  f.panel(x,y-.07,w+.17,h+.155,.052,0x5c5248)
  f.roomWindow(x,y,w,h,.068,seed%12,hash(seed)>.8?0xe2d6c9:0xffffff)
  if(lod===2)return
  f.box(x,y-.114,w+.287,.113,.219,.24,cream)
  if(lod===1)return
  const timber=hash(seed+15)>.68?0x8f7154:0xe2dfd2
  for(const sign of [-1,1])f.box(x+sign*(w/2+.05),y-.004,.096,h+.09,.14,.15,0xceb99e)
  f.box(x,y+h,w+.21,.107,.143,.15,timber)
  const columns=seed%3===1?[-.14,.147]:[0]
  for(const a of columns)f.panel(x+w*a,y,.048,h,.091,timber)
  f.patina(x,y-.53,w+.1,.402,.033,seed%3)
  if(barred)windowBars(f,x,y,w,h,hash(seed+19)>.65?0x988671:metal)
}

// Number 171A has one ground-floor door on its rear, between two windows.
// The street shop, sign, tower shaft and lantern use the original survey.
export function towerRear(f:Face,y:number,height:Elevation,lod:Lod){
  const w=f.length
  for(let i=-1;i<=1;i++){
    const x=w*(.5+i*.235),u=grade(f,x,height)
    if(!i){
      entry(f,x,u,1.69,171,'folded',lod===0)
      continue
    }
    const sill=Math.max(y+1.11,grade(f,x-1,height)+.77,grade(f,x+1,height)+.77)
    const a=i===-1?.99:w/2+1.26,b=i===-1?w/2-1.26:w-.99
    stone(f,(a+b)/2,y-1.38,b-a,sill-.17,lod)
    windowLight(f,x,sill,1.94,y+2.98-sill,i+7,lod,true)
    if(lod!==0)continue
    f.box(x,y+3,2.46,.133,.212,.22,cream)
    for(const sign of [-1,1])f.box(x+sign*1.092,sill-.082,.101,y+3.096-sill,.168,.175,cream)
  }
  if(lod!==0)return
  f.patina(w/2,y+2.7,w-.33,.53,.036,0)
  for(const sign of [-1,1]){
    const x=w/2+sign*(w/2-.5)
    f.panel(x,y-.4,.989,3.63,.196,0xe4c59e,f.batches.paint,2.3)
    for(let i=0;i<8;i++)f.box(x,y+.24+.39*i,1.01,.031,.211,.05,0x997963)
  }
}

// The 2020 courtyard view shows a single low sash and a dark enclosed
// top balcony. Keep the two intervening storeys in uninterrupted brick.
export function rearLintel(f:Face,y:number,top:number,lod:Lod,height:Elevation){
  const w=f.length,m=w/2,x=m+.085
  const floor=top-3.24,d=.897,width=1.931,h=2.74,col=0x635858
  windowLight(f,m,y+5.18,1.16,1.99,4,lod,false)
  f.box(m,top-.29,w+.12,.24,.34,.41,cream,true)
  f.box(x,floor-.152,width+.154,.174,d+.066,d+.091,0x625856,true)
  f.box(x,floor,width,h,d,d+.04,col,true)
  f.pane(x,floor+.97,width-.12,h-1.11,d+.028,1)
  f.box(x,floor+h,width+.147,.093,d+.088,d+.125,0x453937,true)
  f.box(m,y+4.53,w,.084,.089,.127,bronze,true)
  f.box(m,top-7.09,w,.128,.089,.117,0xc7ac8a)
  if(lod===2)return
  sheet(f,x,floor+.026,width-.083,.869,d+.031,col,.075)
  for(const side of [-1,1]){
    const frame=new Face(...sidePlane(f,x+side*width/2,d,side),f.batches)
    sheet(frame,d/2,floor,d,.902,.012,col,.075)
    frame.pane(d/2,floor+.974,d-.122,h-1.1,.011,5)
    f.box(x+width/6*side,floor+.964,.056,h-.99,d+.059,.071,0x493c39)
  }
  f.box(x,floor+.889,width+.023,.091,d+.069,.09,0x453937,true)
  f.box(m,top-6.91,w,.078,.113,.142,0xae9278)
  downspout(f,.224,top-.23,height,'grey',!lod,top-7.09)
  if(lod)return
  f.patina(m,top-1.05,w,.72,.028,0)
  f.patina(x,floor-1.16,width+.24,.955,.023,3)
  f.patina(m,y+7.69,w-.18,4.06,.026,1)
}

// The level cornice crosses both rear wings but the ground falls away
// towards 171. Divide the height above grade locally, leaving the roof fixed.
export function rearWing(f:Face,top:number,height:Elevation,id:number,lod:Lod,doors?:Quarter16Entry[]){
  const w=f.length,span=w/Math.max(3,Math.round(w/3.48)),n=Math.round(w/span)
  const long=w>22
  const band=top-7.61
  f.box(w/2,band-.32,w+.053,.29,.284,.321,0xb39a80)
  f.box(w/2,band-.038,w+.075,.162,.468,.5,cream)
  f.box(w/2,top-.347,w+.13,.211,.422,.44,cream)
  for(const door of doors??[])quarter16Porch(f,door,height,lod)
  for(let i=0;i<n;i++){
    const x=span*(i+.5),seed=id+i*123
    const floor=Math.max(...[-1,0,1].map(a=>grade(f,x+a*1.02,height)))
    const low=band-floor-.47,rise=low/3,sill=floor+Math.min(1.19,rise*.345)
    const cap=sill-.18
    const door=doors?.find(d=>Math.abs(d.center*w-x)<(span+d.width)/2)
    if(!door)stone(f,x,floor-1.52,span,cap,lod)
    else{
      // Split the cap at the jambs so it never crosses a door leaf.
      const mid=door.center*w,gap=door.width*.5+.12
      for(const [a,b] of [[i*span,Math.min((i+1)*span,mid-gap)],[Math.max(i*span,mid+gap),(i+1)*span]]){
        if(b-a>.03)stone(f,(a+b)/2,floor-1.52,b-a,cap,lod)
      }
    }
    const rusticated=id===mayak.id||id===sobornyi169
    if(rusticated){
      for(let row=0;row<7;row++){
        const course=band-5.01+row*.55
        const at=door?door.center*w:0,gap=door?door.width*.5+.18:0
        for(const [a,b] of [[i*span,door?Math.min((i+1)*span,at-gap):(i+1)*span],
          [door?Math.max(i*span,at+gap):(i+1)*span,(i+1)*span]]){
          if(b-a>.033)f.box((a+b)/2,course,b-a-.024,.521,.038,.051,row%3===0?0xa09685:0xb3a590)
        }
      }
    }
    const pilaster=!rusticated&&i%3===0
    if(lod<2&&pilaster){
      const u=i*span+.275
      f.box(u,cap,.48,band-.33-cap,.211,.22,0xdec9a8)
      f.box(u,band-.61,.749,.218,.296,.32,cream)
      f.box(u,cap,.621,.217,.277,.31,0x9b856d)
    }
    if(!lod&&i%6===4&&long)downspout(f,i*span,band-.36,height,'brown',true,cap)
    for(let j=0;j<5;j++){
      if((j===0||j===1&&id===mayak.id)&&doors?.some(d=>Math.abs(d.center*w-x)<(1.86+d.width)/2))continue
      const upper=j>=3,level=upper?band+(j-3)*3.74+.23:floor+j*rise
      const key=seed+53*j
      if(long&&j>0&&lod<2&&i%4===2&&j!==1&&hash(key+17)>.19){
        apartmentBalcony(f,x,level+.23,Math.min(2.77,span-.58),upper?3.74:rise,key,lod===0,true)
        continue
      }
      const base=upper?level+1.06:j?level+rise*.326:sill
      const h=upper?1.891:Math.min(1.93,rise*.533)
      windowLight(f,x,base,1.69,h,key,lod,!j&&hash(key+141)>.31)
      if(!lod&&j===3&&hash(key)>.73)condenser(f,x+1.237,base+.163)
    }
    if(lod===0){
      f.patina(x,band-.91,span,.574,.027,0)
      if(hash(seed)>.57)f.patina(x,cap+.1,span*.98,1.57,.026,3)
    }
  }
}

// Side cladding matters as much as the front on the walk out of the yard.
export function boxedBay(f:Face,x:number,y:number,w:number,d:number,h:number,tint:number){
  const trim=0x6f6258
  sheet(f,x,y+.018,w-.048,.85,d+.012,tint,.085)
  for(const sign of [-1,1]){
    const side=new Face(...sidePlane(f,x+w*.5*sign,d,sign),f.batches)
    sheet(side,d/2,y,d,.896,.008,tint,.085)
    side.panel(d/2,y+.884,d,h-.886,.01,trim)
    side.pane(d/2,y+.965,d-.09,h-1.052,.018,5)
    f.box(x+sign*w*.49,y,.055,h,d+.033,.066,0xd2c7b9)
    f.box(x+sign*w*.31,y-.179,.082,.184,d*.92,d*.95,trim)
  }
  for(const h of [.027,.864])f.box(x,y+h,w,.046,d+.037,.047,trim)
  f.patina(x,y-.549,w,.43,.029,0)
}

// Use the two local slab fronts, the two low 3-А footprints and the
// returns of 3 and 5 only. Their mapped uses and entrance axes stay intact.
type Family='panel'|'low'|'brick'|'sand'|'court'
const samples=new Map<number,Family>([
  [118587614,'sand'],[312042783,'panel'],
  [118587608,'low'],[118587617,'low'],
  [118587612,'brick'],[118587485,'brick']
])
export function yardFamily(id:number,hasDoors:boolean){
  if(hasDoors&&(id===118587479||id===118587482))return 'court'
  return samples.get(id)
}


export function yardFinish(f:Face,kind:Family,y:number,top:number,height:Elevation,lod:Lod){
  const w=f.length
  if(w<5||lod===2)return
  if(kind==='court'){
    f.box(w/2,y+.71,w,.09,.105,.15,0x8e8479)
    f.box(w/2,top-.45,w,.16,.20,.24,0xc0ad94)
  }
  if(kind==='brick'){
    f.panel(w/2,y-1.22,w,2.125,.067,0x943c32,f.batches.stucco,2.63,.71)
    f.box(w/2,y+.808,w,.094,.128,.151,0x8b4a43)
  }
  if(kind==='low'){
    f.box(w/2,top-.47,w+.07,.146,.262,.288,0xae8366)
    f.box(w/2,top-.341,w+.118,.083,.368,.386,cream)
    f.panel(w/2,y-.98,w,1.563,.071,0xb29e8e,f.batches.basement,1.9,.55)
  }
  if(lod)return
  if(kind!=='panel'&&kind!=='sand')downspout(f,w-.287,top,height,'sand',false)
  f.patina(w/2,top-1.11,w,.729,.031,0)
  if(kind==='panel'){
    if(w>25)downspout(f,w-.27,top,height,'grey',true)
    // A clipped cable run and junction clips break the flat side view.
    const n=Math.max(1,Math.floor(w/4.7)),pitch=w/n
    const at=(u:number)=>y+2.77-.134*Math.abs(Math.sin(Math.PI*u/pitch))
    for(let i=0;i<n;i++){
      f.box((i+.01)*pitch,y+2.697,.068,.128,.109,.129,bronze)
      for(let j=0;j<7;j++){
        const a=pitch*(i+j/7),b=pitch*(i+(j+1)/7)
        strip(f,a,at(a),b,at(b),.078,.018,metal)
      }
    }
  }
}

export function yardWindow(f:Face,kind:Family,x:number,y:number,w:number,h:number,seed:number,j:number,lod:Lod){
  if(lod)return
  const old=hash(seed+803)>.71,c=old?0x92694e:0xe7ded0
  const trim=kind==='low'?0xe7ceb0:kind==='brick'?0xbcaa96:kind==='sand'?0xc4ad91:0xaba49b
  const inset=kind==='low'?.168:.113
  f.box(x,y-.091,w+.208,.083,inset+.089,inset+.11,trim)
  f.panel(x,y-.026,w+.224,.025,inset+.094,c)
  for(const sign of [-1,1]){
    const u=x+sign*(w/2+.041)
    f.box(u,y-.019,.083,h+.096,inset,inset+.022,trim)
    f.panel(u-sign*.043,y,.031,h,inset+.005,c)
  }
  f.box(x,y+h,w+.184,.092,inset+.017,inset+.03,trim)
  const bars=j===0&&hash(seed+21)>(kind==='panel'?.55:.35)
  if(bars)windowBars(f,x,y,w,h,old?bronze:metal)
  if(j<2&&hash(seed+277)>.4)f.patina(x,y-.62,w+.156,.526,.032,seed%3)
  if(kind==='low'&&j===1){
    f.box(x,y+h+.096,w+.396,.13,.237,.26,cream)
    f.box(x,y+h+.23,w+.426,.053,.286,.303,0x82634f)
  }
}

// Extend the cast landing into two low treads. The approach remains
// continuous across the pavement, including where the lane slopes.
export function courtTreads(f:Face,x:number,y:number,height:Elevation,lod:Lod){
  const at=(d:number)=>height(f.x+f.u*x-f.v*d,f.z+f.v*x+f.u*d)
  const base=Math.min(y,at(.98),at(1.41))-.3
  f.box(x,base,2.24,y+.145-base,1.06,1.09,0x8e8477)
  f.box(x,base,2.38,y+.065-base,1.41,.4,0xa99e8e)
  if(lod===0){
    f.box(x,y+.116,2.25,.029,1.067,.08,0xb4a897)
    f.box(x,y+.038,2.39,.027,1.417,.08,0xbbb09e)
  }
}

export const raisedYard=(id:number)=>id===krut15
export function raisedYardSteps(f:Face,x:number,height:Elevation,lod:Lod){
  const s=krut15Steps
  const floor=floorAboveStairToe(f.x+x*f.u,f.z+x*f.v,f.u,f.v,height,{...s,center:x/f.length})
  const bottom=floor-riser*s.count-.24
  for(let i=0;i<s.count;i++){
    const top=floor-i*riser,d=s.landing+i*tread
    f.box(x,bottom,s.width,top-bottom,d,i?tread:d,0x91887b)
    if(!lod)f.box(x,top-.032,s.width,.032,d+.008,.08,0xc8bcaa)
  }
  // The generic doorway has its own 13 cm sill.
  return floor-.13
}
