import type {Mouth} from './courtyardArch.ts'
import {steelStair,steelPiers,steelCeiling} from './courtyardArchPlan.ts'
import {arch,curve} from './april.ts'
import {Bond} from './bond.ts'
import {pediment} from './facades.ts'
import {balcony,condenser,opening,strip} from './fittings.ts'
import type {Face,Vertex} from './masonry.ts'
import {poster} from './chainFront.ts'
import {type citrusPair,interiors} from './retail.ts'
import {displayGlass} from './shopGlass.ts'
import type {Frontage} from './storefronts.ts'
import type {Elevation} from './types.ts'

type Lod=0|1|2
const granite=0x91594d,stone=0xd5a782,cap=0xe6c5a2,shade=0x755548,metal=0x493936

function shaft(f:Face,x:number,y:number,h:number,d:number,r:number,lod:Lod){
  const n=lod===0?20:10
  function drum(a:number,b:number,r1:number,r2:number,tint:number){
    const p=(i:number,k:number,s:number):Vertex=>[x+r*s*Math.sin(i*2*Math.PI/n),y+k,d+r*s*Math.cos(i*2*Math.PI/n)]
    for(let i=0;i<n;i++)f.poly(p(i,a,r1),p(i+1,a,r1),p(i+1,b,r2),p(i,b,r2),tint)
  }
  drum(0,r*.38,1.21,1,cap)
  drum(r*.38,h-r*1.57,1,.85,0xc79e82)
  drum(h-r*1.57,h-r*1.43,.95,.95,cap)
  drum(h-r*1.43,h-r*.39,.87,1.29,0xc3a487)
  f.box(x,y+h-r*.39,2.69*r,r*.39,d+r*1.35,r*2.7,cap,true)
  if(lod!==0)return
  drum(.05,.11,1.27,1.27,shade)
  if(r>.4)for(let i=1;i<h-1;i++){
    const s=1.009-.15*(i-r*.38)/(h-1.95*r)
    drum(i,i+.018,s,s,0x967662)
  }
  for(let i=-4;i<=4;i++){
    const a=i*.34
    strip(f,x+r*.94*Math.sin(a),y+h-r*1.41,x+r*1.29*Math.sin(a),y+h-r*.46,d+r*1.29*Math.cos(a),r*.16,shade)
    curve(f,x+r*1.17*Math.sin(a),y+h-.74*r,.154*r,d+r*1.28*Math.cos(a),.064,cap,0,Math.PI*2)
  }
}

function cornice(f:Face,x:number,y:number,w:number,d:number,lod:Lod){
  f.box(x,y,w,.18,d-.26,d-.2,shade,true)
  f.box(x,y+.16,w+.08,.29,d-.08,d,cap,true)
  f.box(x,y+.45,w+.18,.094,d,d+.04,metal,true)
  if(lod===2)return
  const n=Math.round(w/.87)
  for(let i=0;i<n;i++){
    const u=x+w*((i+.5)/n-.5)
    f.box(u,y-.32,.275,.45,d-.18,d-.13,0xb29175,true)
    if(!lod)f.box(u,y-.13,.35,.21,d-.114,d-.05,cap,true)
  }
}

function studio(f:Face,x:number,y:number,right:boolean,lod:Lod,grade:Elevation){
  const {landing,tread,count,half}=steelStair
  const ground=grade(f.x+f.u*x-f.v*3.6,f.z+f.v*x+f.u*3.6)
  const height=(y-ground)/count
  for(let i=0;i<count;i++){
    const d=landing+tread*i,h=y-height*i
    f.box(x,ground-.31,half*2,h-ground+.31,d,d+.02,0x653e37)
    f.box(x,h-.048,half*2+.06,.049,d+.025,d+.05,0xb89884)
  }
  f.box(x,y,2.23,2.96,.19,.23,metal)
  displayGlass(f,x,y+.13,1.92,2.56,right?4:2)
  for(const k of [-1,0,1])f.box(x+k*.939,y,.091,2.79,.314,.11,metal)
  f.box(x,y+2.28,1.89,.1,.32,.09,metal)
  f.box(x-.16,y+.84,.048,.51,.41,.14,cap)
  const sign=y+2.74
  f.box(x,sign,2.55,right?1.43:.66,.67,.69,right?0x392e2b:0x293038,true)
  if(right){
    f.text('ФОТО',x+.12,sign+.724,.839,.685,0xfa4946,true)
    f.text('КСЕРОКОПИЯ',x,sign+.36,.4,.685,0xfff4e0,true)
    f.text('КАНЦТОВАРЫ',x,sign+.008,.395,.685,0xf74438,true)
  }else{
    f.text('ART',x-.76,sign+.091,.51,.685,0xffbd27,true)
    f.text('SERVICE',x+.331,sign+.1,.365,.685,0xd0d5d9)
  }
  opening(f,x,y+4.25,1.63,2.03,right?7:4,!lod)
  opening(f,x,y+7.93,1.64,1.87,right?5:9,!lod)
  if(lod===2)return
  curve(f,x,y+7.02,1.09,.16,.063,shade,.18*Math.PI,.82*Math.PI)
  f.box(x,y+7.49,2.15,.087,.22,.23,cap)
  if(!lod)for(const s of [-1,1]){
    f.box(x+s*1.153,y+.37,.055,.064,1.31,1.34,metal,true)
    f.box(x+s*1.153,y,.045,.43,1.27,.048,metal,true)
  }
}

// The narrow upper loggia and its tympanum rise above the eaves of both
// wings. Keep the silhouette in all LODs, including the far bank of the road.
function crown(f:Face,x:number,y:number,top:number,lod:Lod){
  const spring=top-.57,eave=top+3.02
  const face=f.batches.paint,first=face.positions.length/3
  f.panel(x,top-.16,20.4,eave-top+.16,.035,stone,face,3.64,.95)
  if(lod<2)(face.bond??=new Bond()).ashlar(first,20.4,eave-top+.16)
  f.box(x,top-.16,20.4,eave-top+.16,.016,6.45,stone,true)
  cornice(f,x,eave-.36,20.77,.73,lod)
  pediment(f,x,eave,13.79,2.82,.79,0xd6aa86)
  for(const s of [-1,1]){
    const end=x+s*6.88
    strip(f,end,eave-.02,x,eave+2.8,1.01,.155,shade)
    strip(f,end,eave+.247,x,eave+3.07,1.02,.076,metal)
    for(const k of [4.54,7.62,8.99]){
      const u=x+s*k
      f.roomWindow(u,top-.42,k<6?1.58:1.08,1.78,.086,k<6?2:8)
      if(!lod)f.box(u,top-.51,k<6?1.78:1.19,.13,.28,.31,cap)
    }
    f.box(x+s*8.31,top+1.37,2.91,.22,.41,.44,0xa58369)
    opening(f,x+s*4.54,top-3.83,1.64,1.93,3,!lod)
    opening(f,x+s*4.54,y+.14,1.87,2.29,8,!lod)
    balcony(f,x+s*4.54,y+.14,2.81,51+s,lod===0,true)
  }
  f.box(x,eave-.52,11.42,.642,.822,.83,0xd1ae91,true)
  if(lod===0)for(const s of [-1,1])for(let i=0;i<24;i++){
    const t=(i+.53)/24
    f.box(x+6.67*t*s,eave+2.58-t*2.73,.113,.124,.97,.21,0xb18f72,true)
  }
  const circle=eave+1.08
  curve(f,x,circle,.611,1.031,.178,shade,0,Math.PI*2)
  curve(f,x,circle,.468,1.042,.121,cap,0,Math.PI*2)
  curve(f,x,circle,.29,1.073,.392,0xa38466,0,Math.PI*2)
  f.box(x,y,6.09,spring-y,.12,.19,0x95725c)
  for(let i=0;i<24;i++){
    const p=(k:number,d:number):Vertex=>[x+3.045*Math.cos(k*Math.PI/24),spring+3.045*Math.sin(k*Math.PI/24),d]
    f.poly([x,spring,.118],p(i,.118),p(i+1,.118),[x,spring,.118],0x8d6d54)
    f.poly(p(i,.122),p(i,1.09),p(i+1,1.09),p(i+1,.122),0x715748)
  }
  curve(f,x,spring,3.04,1.13,.31,0xb79576)
  curve(f,x,spring,3.18,1.17,.09,cap)
  f.box(x,spring+.09,2.23,2.14,.132,.154,0xad856d)
  f.roomWindow(x,spring+.16,1.67,1.77,.146,2)
  f.roomWindow(x,y+3.22,1.61,1.84,.149,6)
  f.roomWindow(x,y+.12,2.88,2.41,.312,8)
  for(const s of [-1,1]){
    const u=x+s*2.94
    shaft(f,x+s*1.88,y,spring-y-.35,.99,.27,lod)
    f.box(u,y,.54,spring-y,1.12,1.16,0xb58c6f,true)
    f.box(u,spring-.69,.79,.43,1.29,1.32,cap,true)
    if(!lod)for(let i=-2;i<=2;i++)f.box(u+i*.097,y+.18,.031,spring-y-.92,1.156,.06,shade)
  }
  f.box(x,spring-.34,6.71,.31,1.49,1.54,cap,true)
  f.box(x,spring-.05,6.84,.11,1.54,1.62,metal,true)
  f.box(x,y+2.57,3.28,.165,1.07,1.12,0x6b5042,true)
}

function display(f:Face,x:number,y:number,top:number,w:number,i:number,lod:Lod){
  const line=Math.min(y+3.51,top-.74),sill=y+.61
  const sign=i%9<3?0x373440:i%9<6?0x75614e:0x725044
  const shop=(Math.floor(i/3)*3+(x>80?4:3))%8
  f.box(x,y-.54,w,top-y+.54,.197,.22,granite)
  f.panel(x,y+.026,w-.03,.504,.205,0x895446,f.batches.basement,2.38,.66)
  const door=i%3===1&&w>2.7
  if(door){
    const span=(w-.285)/2
    displayGlass(f,x-span/2,y+.14,span,line-y-.14,shop)
    displayGlass(f,x+span/2,sill,span,line-sill,shop)
  }else displayGlass(f,x,sill,w-.285,line-sill,shop)
  f.box(x,line,w,top-line,.218,.24,0xbf9678)
  if(lod<2){
    const paint=f.batches.paint,first=paint.positions.length/3
    f.panel(x,line,w,top-line,.224,0xe4b387,paint,3.64,.95)
    ;(paint.bond??=new Bond()).ashlar(first,w,top-line)
    f.box(x,top-.13,w,.128,.43,.46,0xab8162,true)
    f.box(x-w/2+.16,line,.28,top-line,.327,.156,0xb48b6c,true)
  }
  const band=Math.min(1.19,top-line)
  f.box(x,line,w,band,.447,.282,sign,true)
  if(!lod&&i%3===1&&w>2.74&&band>.81){
    // Unlettered sign strips retain their spans where no tenant is known.
    f.box(x,line+band*.16,w*.69,band*.67,.468,.038,0x544039)
    f.box(x,line+band*.19,w*.67,band*.61,.483,.025,sign)
  }
  if(lod===2)return
  f.box(x,line-.054,w,.073,.509,.301,metal,true)
  f.box(x,line+band-.043,w,.058,.469,.256,0xb69d86,true)
  f.box(x+(door?(w-.285)*.25:0),sill-.091,door?(w-.224)*.5:w-.224,.099,.383,.402,0xb3947e)
  for(const k of [-1,0,1])f.box(x+k*(w-.285)/2,sill,k?.098:.059,line-sill,.332,.081,metal)
  f.box(x,line-.724,w-.266,.081,.334,.082,metal)
  if(door){
    for(const k of [-1,0])f.box(x+k*(w-.285)/2,y+.11,.093,.54,.33,.096,metal)
    f.box(x-.165,sill+.22,.051,.71,.46,.178,cap,true)
  }
}

// The two mapped bays retain their centres and share the middle pane.
// Their single sign and plinth also reserve the gap from wing infill.
export function citrusFront(f:Face,pair:NonNullable<ReturnType<typeof citrusPair>>,grade:Elevation,lod:Lod){
  const {a,b,center:x,width:w}=pair
  const y=grade(f.x+x*f.u,f.z+x*f.v)
  const line=y+3.45,frame=0x604d42,orange=0xf34c12
  f.box(x,y-.8,w,5.38,.215,.26,granite)
  f.panel(x,y-.6,w,1.08,.265,0x884738,f.batches.basement,2.4,.76)
  const gap=b.center-a.center-a.width/2-b.width/2
  for(const [i,unit] of [a,{center:x,width:gap},b].entries()){
    const u=unit.center,door=i===1
    const base=y+(door?.14:.48)
    displayGlass(f,u,base,unit.width,line-base,interiors.indexOf('devices'),[i,3,w])
    for(const s of [-1,1])f.box(u+s*(unit.width-.06)/2,base,.06,line-base,.357,.11,frame)
    f.box(u,base,unit.width,.065,.361,.135,frame)
    f.box(u,y+2.67,unit.width,.067,.349,.094,frame)
    f.box(u,base,.062,line-base,.349,.092,frame)
    if(door){
      f.box(u,y-.39,unit.width,.53,.836,.65,granite)
      if(!lod)for(const s of [-1,1])f.box(u+s*.119,y+.91,.036,.72,.425,.067,0xa09990)
    }else if(!lod){
      f.box(u,y+.405,unit.width,.074,.41,.168,0xb29580)
      poster(f,i===0?'headset':'phone',u+(i===0?.85:-.85),y+.78,1.07,1.68)
    }
  }
  f.box(x,line,w,1.13,.49,.29,0xf5ecd9)
  f.box(x,line-.047,w,.052,.505,.26,frame)
  for(const side of [-1,1]){
    f.box(x,line+.545+side*.428,3.14,.052,.583,.105,orange)
    f.box(x+side*1.545,line+.14,.052,.81,.583,.105,orange)
  }
  f.text('ЦИТРУС',x,line+.176,.729,.591,orange,true)
}

function wing(f:Face,x:number,s:number,top:number,grade:Elevation,shops:Frontage[],lod:Lod){
  const length=(s>0?f.length-x:x)-10.18,centre=x+s*(10.18+length/2)
  const n=Math.round(length/3.58),bay=length/n
  cornice(f,centre,top-.53,length,.89,lod)
  const line=top-7.59
  f.box(centre,line,length,.28,.34,.37,0xb38669)
  f.box(centre,line+.25,length,.086,.43,.49,cap)
  for(let i=0;i<n;i++){
    const u=x+s*(10.18+(i+.5)*bay),seed=837+i*17+s
    const street=grade(f.x+u*f.u,f.z+u*f.v)
    for(let j=0;j<4;j++){
      const y=top-3.62-j*3.51
      if(j===3&&i%7>=1&&i%7<=4){
        arch(f,u,y-.52,bay-.64,1.51,seed,lod)
        if(!lod&&i%7===4)condenser(f,u+.91,y-.357,true)
        curve(f,u,y+.99,bay*.5-.117,.19,.165,shade)
        curve(f,u,y+.99,bay*.5-.019,.205,.076,cap)
      }else{
        opening(f,u,y,1.59,1.93,seed+j,!lod)
        if(i%7===6&&j>0&&j<3)balcony(f,u,y-.24,2.58,seed+j,lod===0,j===2)
        else if(!lod&&(seed+j*3)%8===2)condenser(f,u+1.242,y+.33,true)
      }
    }
    if(!lod&&i%7===0)f.box(u+.48*bay,street,.127,top-street-.56,.626,.18,0x675248,true)
  }
  // Subdivide only vacant intervals. The named stores own their frontage,
  // doors, chain styling and interior projection at their surveyed positions.
  const end=centre+length/2
  let left=centre-length/2
  const gap=(right:number)=>{
    const count=Math.max(1,Math.round((right-left)/3.87)),w=(right-left)/count
    if(w<1.4)return
    for(let i=0;i<count;i++){
      const m=left+(i+.5)*w,ground=grade(f.x+m*f.u,f.z+m*f.v)
      display(f,m,ground,top-15.08,w,i+3,lod)
    }
  }
  for(const shop of shops.slice().sort((a,b)=>a.center-b.center)){
    if(shop.center<left||shop.center>end)continue
    gap(shop.center-shop.width/2)
    left=shop.center+shop.width/2
  }
  gap(end)
}

export function steelFront(f:Face,m:Mouth,top:number,lod:Lod,grade:Elevation,shops:Frontage[]){
  const x=m.x,base=m.ceiling-steelCeiling,y=base+1.02,lintel=base+11.91
  for(const s of [-1,1]){
    wing(f,x,s,top,grade,shops,lod)
    studio(f,x+s*steelStair.centre,y,s>0,lod,grade)
    for(const offset of steelPiers){
      const u=x+s*offset
      f.box(u,base-1,1.4,2.02,1.94,1.98,0x814c46,true)
      if(!lod){
        f.panel(u,y-1.76,1.398,1.59,1.945,0x98534a,f.batches.basement,2.47,.72)
        f.patina(u,y-1.49,1.392,.76,1.95,1)
        f.box(u,y-.309,1.417,.059,1.965,1.98,0x603b34)
      }
      f.box(u,y-.18,1.49,.181,1.99,2.04,0xb7806a,true)
      shaft(f,u,y,lintel-y,1.23,.551,lod)
    }
    const u=x+s*8.91
    display(f,u,grade(f.x+f.u*u,f.z+f.v*u),top-15.08,2.51,4,lod)
    for(let j=0;j<4;j++)opening(f,u,top-3.62-j*3.51,1.38,1.93,13+j,!lod)
    const pilaster=x+s*10.17
    f.box(pilaster,base-.66,.696,12.49,.452,.46,0xba8f6e)
    f.box(pilaster,base-.66,.934,2.06,.57,.59,granite)
    f.box(pilaster,lintel-.68,1.09,.68,.701,.73,cap,true)
    f.box(pilaster,lintel-1.01,.94,.329,.624,.66,shade,true)
    f.box(pilaster,lintel,1.41,.24,.79,.83,shade,true)
    f.box(x+s*9.07,lintel+.24,3.6,.325,.723,.77,cap,true)
    if(!lod)for(let i=-2;i<=2;i++)f.box(pilaster+i*.126,base+1.42,.05,9.73,.482,.051,0x8b674f)
  }
  f.box(x,lintel,15.28,.74,2.08,2.11,0xa17c60,true)
  f.box(x,lintel+.68,15.65,.25,2.22,2.25,shade,true)
  cornice(f,x,lintel+.92,15.93,2.42,lod)
  if(lod<2){
    const title='ТРУДЯЩИМСЯ КОКСОХИМЗАВОДА'
    for(const [i,c] of [...title].entries()){
      const u=x+(i-(title.length-1)/2)*.534
      f.text(c,u+.027,lintel+.031,.618,2.087,shade)
      f.text(c,u,lintel+.058,.618,2.096,0xe0c5a6)
    }
    f.box(x,lintel-.08,15.28,.092,1.04,.114,0xb88e72,true)
    f.box(x,lintel-.08,15.28,.092,2.03,.114,0xb88e72,true)
    for(let k=-8;k<=8;k++)f.box(x+k*.892,lintel-.079,.113,.086,2.06,2.11,cap,true)
  }
  crown(f,x,lintel+1.47,top,lod)
}
