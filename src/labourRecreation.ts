import {RoundedBoxGeometry} from 'three/addons/geometries/RoundedBoxGeometry.js'
import {fall,flaking,forged} from './parkFinish.ts'
import {painted} from './playMaterials.ts'
import * as T from 'three'
import type {World} from './geography.ts'
import type {Site} from './landmarks.ts'
import {equipment,type Equipment} from './labourRecreationPlan.ts'

const red=0xd9382e,blue=0x275cba,yellow=0xffc934,green=0x189360,ink=0x263642,white=0xfff6df
const steel=0x647579,wood=0xb98a53,orange=0xed7934,sea=0x37b5ce
const sides=[-1,1],tau=Math.PI*2
const globe=new T.SphereGeometry(.5,12,8)
const disk=new T.CylinderGeometry(.5,.5,1,24)
const roof=new T.ConeGeometry(.71,1,4).rotateY(Math.PI/4)
const ring=new T.TorusGeometry(.5,.031,6,32).rotateX(Math.PI/2)
const tube=new T.CylinderGeometry(.5,.5,1,24,1,true).rotateZ(Math.PI/2)
const hollow=new T.MeshStandardMaterial({side:T.DoubleSide,roughness:.62})
const face=new T.PlaneGeometry()
const turn=(angle:number)=>new T.Quaternion().setFromAxisAngle(new T.Vector3(1,0,0),angle)

function panel(s:Site,x:number,y:number,z:number,w:number,h:number,paint:(g:CanvasRenderingContext2D)=>void){
  const canvas=document.createElement('canvas')
  canvas.height=256;canvas.width=Math.round(256*w/h)
  const g=canvas.getContext('2d')!
  g.scale(canvas.width/256,1)
  paint(g)
  const map=new T.CanvasTexture(canvas)
  map.colorSpace=T.SRGBColorSpace
  s.put(x,y,z,w,h,1,0xffffff,face,new T.MeshStandardMaterial({map,alphaTest:.45,side:T.DoubleSide}))
}

function mural(s:Site){
  s.put(0,.87,0,9,2,.19,0x80cce6)
  panel(s,0,.96,.1,8.94,1.74,g=>{
    g.scale(.2,1)
    const oval=(x:number,y:number,a:number,b:number,c:string)=>{
      g.fillStyle=c;g.beginPath();g.ellipse(x,y,a,b,0,0,tau);g.fill()
    }
    g.fillStyle='#86cfeb';g.fillRect(0,0,1280,256)
    for(let i=0;i<5;i++)for(const d of [-35,0,35])oval(104+i*260+d,46,32,d?14:24,'#fffbe9')
    oval(640,253,840,56,'#81b74e')
    for(let i=0;i<4;i++){
      const x=180+i*308,c=['#d58442','#fff3d3','#ac8075','#8898a9'][i]
      oval(x,169,58,63,c)
      for(const d of sides){
        oval(x+32*d,78,16,i===1?66:25,c)
        oval(x+33*d,216,25,13,c)
      }
      oval(x,113,55,48,c)
      for(const d of sides){oval(x+16*d,111,10,13,'white');oval(x+16*d,114,6,8,'#25334a')}
      oval(x,140,25,15,'#fff3d4');oval(x,131,10,7,'#373439')
    }
    for(let i=0;i<31;i++){
      const x=i*43,y=214+Math.sin(i*4)*13
      for(let k=0;k<5;k++)oval(x+10*Math.cos(k*tau/5),y+10*Math.sin(k*tau/5),7,7,i%2?'#e9485d':'#ffffff')
      oval(x,y,6,6,'#ffc335')
    }
  })
}

function fort(s:Site){
  for(const side of sides){
    const x=side*2
    s.put(x,2.91,0,2.42,.52,2.42,red,roof)
    s.put(x,2.64,0,2.35,.09,2.35,0xad292d)
    s.put(x,1.01,0,1.95,.14,1.95,yellow)
    for(const a of sides)for(const b of sides)s.bar(x+a*.87,-.23,b*.87,x+a*.87,2.65,b*.87,.101,blue)
    for(const z of sides){
      if(x<0&&z>0)continue
      s.bar(x-.88,1.85,z*.87,x+.88,1.85,z*.87,.067,red)
      for(let i=-4;i<=4;i++)s.bar(x+i*.19,1,z*.87,x+i*.19,1.83,z*.87,.035,green)
    }
    for(let i=0;i<5;i++)s.bar(x+side*.87,.23+i*.21,-.86,x+side*.87,.23+i*.21,.86,.064,red)
  }
  for(let i=-6;i<=6;i++){
    const x=i*.17,y=.85+x*x*.14
    s.put(x,y,0,.16,.09,1.31,wood)
    for(const d of sides){
      s.bar(x,y,d*.63,x,y+.75,d*.63,.032,blue)
      s.put(x,y+.75,d*.63,.18,.067,.07,yellow)
    }
  }
}

function butterflies(s:Site){
  s.bar(-2,2.26,0,2,2.26,0,.095,blue)
  for(const x of [-1.9,0,1.9]){
    for(const d of sides){
      s.bar(x,-.12,d*.82,x,2.3,0,.1,green)
      s.put(x,.22,d*.74,.24,.56,.28,green,globe)
      s.put(x,2.18,d*.24,.13,.76,.47,blue,globe)
      s.put(x,1.73,d*.22,.13,.49,.39,0x8047a8,globe)
      for(const a of sides)s.put(x+a*.055,2.18,d*.27,.04,.33,.23,sea,globe)
    }
    s.put(x,1.98,0,.21,.83,.19,yellow,globe)
  }
  for(const x of [-.95,.95]){
    for(const d of sides)s.bar(x+d*.31,2.26,0,x+d*.31,.48,0,.026,ink)
    s.put(x,.46,0,.71,.08,.45,red)
    s.put(x,.68,-.2,.69,.4,.06,yellow)
  }
}

function rocker(s:Site){
  for(const z of sides)for(const x of sides)s.bar(0,.62,z*.17,x*.37,-.05,z*.17,.065,blue)
  s.bar(-1.5,.94,0,1.5,.3,0,.091,yellow)
  for(const d of sides){
    const y=.62-d*.26
    s.put(d*1.24,y+.04,0,.57,.075,.47,red)
    s.put(d*1.5,y+.24,0,.06,.45,.47,red)
    s.bar(d*.91,y,0,d*.91,y+.39,0,.047,blue)
    s.bar(d*.91,y+.39,-.26,d*.91,y+.39,.26,.05,blue)
    s.put(d*1.34,y-.14,0,.25,.23,.25,ink,disk)
  }
}

function car(s:Site,x:number){
  const color=x%2?red:0xf4a528
  s.put(0,.24,0,1,.27,1.57,color,globe)
  s.put(0,.43,.49,.95,.23,.57,color,globe)
  s.put(0,.42,-.22,.69,.18,.6,ink)
  s.put(0,.6,-.47,.68,.47,.15,ink,globe)
  for(const a of sides){
    s.put(a*.435,.36,-.12,.13,.35,.94,color,globe)
    s.put(a*.25,.36,.696,.16,.105,.08,white,globe)
    for(const z of [-.46,.46]){
      s.bar(a*.36,.18,z,a*.51,.18,z,.36,ink)
      s.bar(a*.51,.18,z,a*.525,.18,z,.18,white)
    }
  }
  s.bar(0,.37,.27,0,.65,.14,.045,ink)
  s.put(0,.65,.14,.29,.65,.29,ink,ring,undefined,0,turn(-.65))
}

function sign(s:Site,stop:boolean){
  s.bar(0,-.06,0,0,1.53,0,.053,steel)
  s.put(0,.05,0,.31,.13,.31,ink,disk)
  panel(s,0,1.39,.036,.62,.62,g=>{
    if(stop){
      for(const r of [126,114]){
        g.beginPath()
        for(let i=0;i<8;i++)g.lineTo(128+r*Math.cos((i+.5)*tau/8),128+r*Math.sin((i+.5)*tau/8))
        g.closePath();g.fillStyle=r===126?'white':'#cc241b';g.fill()
      }
      g.font='bold 67px Arial';g.fillStyle='white';g.textAlign='center';g.fillText('STOP',128,151)
    }else{
      g.fillStyle='#1868c4';g.fillRect(0,0,256,256)
      g.fillStyle='white';g.beginPath();g.moveTo(128,11);g.lineTo(245,232);g.lineTo(11,232);g.fill()
      g.fillStyle='black';g.beginPath();g.arc(130,92,13,0,tau);g.fill()
      g.lineWidth=13;g.lineCap='round';g.beginPath()
      g.moveTo(130,112);g.lineTo(119,155);g.lineTo(86,192);g.moveTo(119,155);g.lineTo(155,191)
      g.moveTo(92,145);g.lineTo(130,112);g.lineTo(163,145);g.stroke()
      for(let i=0;i<5;i++)g.fillRect(54+i*32,207,21,10)
    }
  })
}

function sports(s:Site,kind:Equipment){
  if(kind==='bars'){
    for(let i=-1;i<=1;i++){
      const h=i===1?1.74:2.32
      s.bar(i*1.73,-.22,0,i*1.73,h,0,.092,blue)
      if(i)s.bar(0,h-.08,0,i*1.73,h-.08,0,.045,yellow)
    }
  }else if(kind==='rails'){
    for(const side of sides){
      const x=side*.41
      for(const d of sides)s.bar(x,-.15,d*1.18,x,1.21,d*1.18,.074,blue)
      s.bar(x,1.21,-1.45,x,1.21,1.45,.062,yellow)
    }
  }else if(kind==='ladder'){
    for(const side of sides){
      for(const d of sides)s.bar(d*1.62,-.24,side*.6,d*1.62,2.26,side*.6,.089,blue)
      s.bar(-1.62,2.24,side*.6,1.62,2.24,side*.6,.075,blue)
    }
    for(let i=-5;i<=5;i++)s.bar(i*.32,2.24,-.6,i*.32,2.24,.6,.042,yellow)
  }else if(kind==='vault'){
    for(let i=-1;i<=1;i++){
      const h=1.29-i*.32
      s.put(0,h/2-.08,i,1.33,h,1,0xa19588)
      s.put(0,h-.05,i,1.38,.1,1,orange)
    }
  }else{
    s.bar(0,-.07,0,0,3.51,0,.144,steel)
    s.bar(0,2.1,0,0,3.2,1.16,.074,steel)
    s.bar(0,3.47,0,0,3.47,1.21,.102,steel)
    s.put(0,3.37,1.23,1.8,1.09,.09,white)
    for(const d of sides){
      s.put(d*.308,3.23,1.28,.04,.46,.02,red)
      s.put(0,3.23+d*.216,1.28,.65,.04,.02,red)
    }
    s.put(0,3.05,1.535,.47,.48,.47,orange,ring)
    for(let i=0;i<12;i++){
      const a=i*tau/12
      s.bar(.23*Math.cos(a),3.05,1.535+.23*Math.sin(a),.154*Math.cos(a),2.68,1.535+.154*Math.sin(a),.012,white)
    }
  }
}

const slat=new RoundedBoxGeometry(1,1,1,1,.035)
const basketHoop=new T.TorusGeometry(.192,.013,6,28).rotateX(Math.PI/2)
const patina=0x326850
function parkSeat(s:Site){
  for(const d of sides){
    s.put(d*.286,.428,0,.031,.065,2.15,patina,undefined,forged)
    s.put(0,.424,d*1.06,.58,.063,.032,patina,undefined,forged)
    for(const a of sides)s.put(d*.24,.159,a*.82,.055,.56,.057,patina,undefined,forged)
    s.put(0,.105,d*.82,.51,.054,.055,patina,undefined,forged)
  }
  for(let i=-7;i<=7;i++){
    if(i===3||i===4)continue
    const z=i*.14
    s.put(0,.447,z,.55,.045,.114,i%3?0xffffff:0xb9cdaa,slat,flaking)
    for(const x of [-.235,.235])s.put(x,.472,z,.021,.009,.021,steel,globe,forged)
  }
}
function parkBasket(s:Site){
  for(const d of sides){
    s.bar(d*.225,-.118,0,d*.225,.806,0,.033,patina)
    s.put(d*.21,.575,0,.085,.053,.053,steel,globe,forged)
  }
  for(const y of [.234,.497,.758])s.put(0,y,0,1,1,1,patina,basketHoop,forged)
  for(let i=0;i<24;i++){
    const a=i*tau/24
    for(const d of sides)s.bar(.187*Math.sin(a),.232,.187*Math.cos(a),
      .187*Math.sin(a+d*.76),.762,.187*Math.cos(a+d*.76),.007,patina)
  }
  s.put(0,.232,0,.38,.027,.38,patina,disk,forged)
  for(let i=0;i<10;i++){
    const a=i*2.4
    s.put(.079*Math.sin(a),.31+i*.047,.079*Math.cos(a),.129,.18,.119,[ink,white,0x9b4234,0xadb198][i%4],slat,undefined,a,turn(a))
  }
  s.put(.024,.792,0,.099,.246,.099,0x537e64,disk,undefined,0,turn(-.57))
  s.put(.024,.791,0,.102,.081,.102,0xb64932,disk,undefined,0,turn(-.57))
  s.put(.024,.91,-.074,.042,.073,.042,green,disk,undefined,0,turn(-.57))
}

function lower(s:Site,kind:Equipment,x:number){
  if(kind==='tunnel'){
    s.put(0,.76,0,2.25,.99,.99,sea,tube,hollow)
    for(const d of sides){
      const x=d*1.07,c=d<0?green:yellow
      for(const z of sides)s.bar(x,-.12,z*.59,x,.82,z*.59,.092,c)
      for(let i=0;i<12;i++){
        const a=i*tau/24,b=(i+1)*tau/24
        s.bar(x,.82+.59*Math.sin(a),.59*Math.cos(a),x,.82+.59*Math.sin(b),.59*Math.cos(b),.09,c)
      }
    }
  }else if(kind==='fence'){
    for(let i=-8;i<=8;i++)s.bar(i*.37,-.12,0,i*.37,.67,0,.032,0x304839)
    for(const h of [.16,.64])s.bar(-3,h,0,3,h,0,.042,0x304839)
  }else if(kind==='light'){
    s.bar(0,-.09,0,0,3.88,0,.104,white)
    s.put(0,3.88,0,.55,.1,.53,white)
    s.put(0,4.26,0,.41,.69,.41,0xe9edda)
    for(const d of sides)s.put(d*.22,4.23,0,.055,.66,.46,white)
    s.put(0,4.63,0,.59,.092,.59,white)
  }else if(kind==='bench'){
    if(x===507)parkSeat(s)
    else{
      for(const z of [-.83,.83])s.put(0,.17,z,.62,.51,.18,0x85827b)
      for(let i=-1;i<=1;i++)s.put(i*.177,.466,0,.165,.072,2.15,i?0x856444:0x987859)
      for(const z of [-.83,.83])s.bar(-.27,.39,z,-.34,.98,z,.047,steel)
      s.put(-.31,.8,-.34,.077,.123,1.29,0x846444)
      s.put(-.34,.94,0,.077,.106,2.12,0x67584a)
      for(const z of [-.83,.83])for(const x of [-.18,.18])s.put(x,.51,z,.028,.012,.028,steel,globe)
    }
    // A branch-covered drain beside the older walk. Keep the surface walkable.
    s.put(.18,.01,2.98,.99,.082,.99,0x827b6d,disk)
    s.put(.18,.06,2.98,.75,.023,.75,0x252722,disk)
    for(let i=-2;i<=2;i++){
      const u=.18+i*.12
      s.bar(u-.27,.095,2.45,u+.26,.11,3.53,.054,0x695037)
      s.bar(u,.1,2.97,u-.26,.14,3.33,.029,0x78573a)
    }
  }else{
    if(x===507)return parkBasket(s)
    s.put(0,.36,0,.5,.79,.5,0x776f61)
    s.put(0,.76,0,.41,.025,.41,ink)
    for(let i=0;i<6;i++)s.put(Math.sin(i)*.13,.79,Math.cos(i)*.14,.115,.13,.1,i%2?white:0x8b986e,globe)
  }
}

// The spring and flower cheeks are visible from opposite angles in
// ReporterUA frames 4591 and 4569. The seat is fixed like the other rides.
function flowerRide(s:Site){
  const coil=(i:number)=>[.11*Math.cos(i*tau/12),.035+i*.0059,.11*Math.sin(i*tau/12)]
  for(let i=0;i<72;i++){
    const [a,b,c]=coil(i),[d,e,f]=coil(i+1)
    s.bar(a,b,c,d,e,f,.036,blue)
  }
  s.put(0,.005,0,.35,.072,.35,steel,disk)
  s.put(0,.48,0,.46,.059,.42,blue,slat)
  s.put(0,.69,-.2,.44,.45,.046,blue,slat)
  s.bar(-.31,.706,.175,.31,.706,.175,.041,red)
  for(const d of sides){
    s.put(d*.232,.72,0,.034,.58,.6,green,globe)
    for(let i=0;i<8;i++){
      const a=i*tau/8
      s.put(d*.263,.72+.199*Math.cos(a),.199*Math.sin(a),.038,.233,.12,red,globe,undefined,0,turn(a))
    }
    s.put(d*.282,.72,0,.033,.242,.242,yellow,globe)
    for(const h of [.68,.76])s.put(d*.302,h,0,.015,.015,.015,steel,globe)
  }
}

function draw(s:Site,kind:Equipment,x:number){
  switch(kind){
    case 'flowerRide':return flowerRide(s)
    case 'mural':return mural(s)
    case 'fort':return fort(s)
    case 'slide':
      s.put(0,.54,0,.95,.1,3.38,0xc4ccca,undefined,undefined,0,turn(.314))
      for(const d of sides)s.bar(d*.47,1.21,-1.6,d*.47,.19,1.6,.11,green)
      return
    case 'butterflies':return butterflies(s)
    case 'rocker':return rocker(s)
    case 'car':return car(s,x)
    case 'crossing':case 'stop':return sign(s,kind==='stop')
    case 'basket':case 'basketBack':case 'ladder':case 'rails':case 'bars':case 'vault':return sports(s,kind)
    default:return lower(s,kind,x)
  }
}

export function drawRecreation(w:World,make:()=>Site,group:T.Group){
  // Separate the clusters so the downhill courts can be culled independently.
  const clusters=new Map<number,Site>()
  for(const [kind,x,z] of equipment){
    const key=Math.floor(z/128)
    if(!clusters.has(key))clusters.set(key,make())
    const s=clusters.get(key)!
    s.coating=painted
    s.at(x,w.ground(x,z),z,kind==='basketBack'||kind==='bench'&&x>510?Math.PI:0)
    draw(s,kind,x)
    if(kind==='bench')fall(s,w,x,z,1.42,2.64,168)
  }
  for(const s of clusters.values())s.finish(group)
}
