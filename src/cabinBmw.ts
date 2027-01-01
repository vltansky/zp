import * as T from 'three'
import type {Openings} from './cabinLight.ts'
import type {Cockpit} from './cabinDash.ts'
import {flow,header,put,roofline,visors,type Cabin} from './cabinCars.ts'
import {column,doorFittings,pedals,satin,chrome,dark,black,type Tub} from './cabinBody.ts'
import {disc,label,lampRow,marks,small,wide,block,type G,type Sheet} from './cabinDials.ts'
import {bolsters,climate,dial,fascia,gaiter,hide,gloss,iconAt,icons,keyRow,redZone,regions,rimLoop,shiftPlan,signs,stitches,streetMap,text} from './cabinFascia.ts'
import type {Finish} from './cabinFinish.ts'
import {frame,knob,pad,pipe,plate,ring,sheetOf,star,type P3,type Point} from './cabinKit.ts'

// Measured with rays on assets/bmwm5.glb, see qa/vipCabins.spec.ts.
export const openings:Openings={screen:[1.025,-1.02,1.365,-.334],screenHalf:[.68,.46],rear:[1.105,1.775,1.365,1.198],rearHalf:[.62,.42],side:[.79,.985,.605,1.305],sideZ:[-.70,-.10,1.20,.80],post:[.22,.36],roof:1.42}
const mix=T.MathUtils.lerp,leather:Finish=[0x262627,.48,0,.45],soft:Finish=[0x29292a,.72,0,.35],lower:Finish=[0x303031,.68,0,.4]
// Brushed metal with a grey cast, the trim of the sports saloon.
const titan:Finish=[0x8b8c8e,.34,.6,.06],thread:readonly Finish[]=[[0x3a6fb4,.8,0,0],[0x1f2f63,.8,0,0],[0xb8392f,.8,0,0]]
const grille:Finish=[0x232426,.55,0,0]
const wheel={at:[-.35,.875,-.390] as P3,tilt:-.46,rim:.187,tube:.0165}

// Four dials in chrome rings: fuel, speed, engine speed with the oil
// temperature inside it, and the coolant.
const speed=wide(345,178,150,300,-130,130),rev=wide(680,178,150,8,-130,130)
const sheet:Sheet={speed,rev,
  draw(g){
    const grey=(x:number,y:number,r:number)=>{
      const c=g.createRadialGradient(x-r*.3,y-r*.4,r*.1,x,y,r)
      c.addColorStop(0,'#62666c');c.addColorStop(1,'#3d4046')
      disc(g,x,y,r+7,'#c9cbce');disc(g,x,y,r+3,'#17181a');g.fillStyle=c;g.beginPath();g.arc(x,y,r,0,7);g.fill()
    }
    g.fillStyle='#0e0e0f';g.fillRect(0,0,1024,384)
    for(const d of [speed,rev])grey(d.x,d.y,d.r)
    grey(118,232,76);grey(906,232,76)
    marks(g,speed,{step:20,minor:2,figure:.125,text:.68})
    const at=(n:number)=>mix(rev.from,rev.to,n/8)
    redZone(g,rev.x,rev.y,rev.r*.9,at(7),at(8));redZone(g,rev.x,rev.y,rev.r*.9,at(6.5),at(7),'#dd9a2f')
    marks(g,rev,{step:1,minor:2,figure:.17,text:.66})
    small(g,118,232,70,'',{needle:.55,red:[0,.14]});small(g,906,232,70,'',{needle:.5,red:[.88,1]})
    small(g,680,262,44,'',{needle:.62,red:[.9,1]})
    label(g,'km/h',345,108,17);label(g,'1/min',680,108,15);label(g,'x1000',680,126,13)
    label(g,'150',716,276,11);label(g,'50',644,276,11)
    for(const [x,a,b] of [[118,'0','1/1'],[906,'C','H']] as const){label(g,a,x-44,278,15);label(g,b,x+44,278,15)}
    // Fuel pump and thermometer as plain shapes.
    g.fillStyle='#ece8dc';g.fillRect(109,258,13,18);g.fillRect(125,262,3,12);g.fillRect(904,254,4,16);disc(g,906,274,6,'#ece8dc')
    block(g,270,336,150,30,'#170907',3);block(g,606,336,150,30,'#170907',3);block(g,440,344,144,24,'#170907',3)
    label(g,'047326',318,352,19,'#ff5a2a');label(g,'216.4',392,352,19,'#ff5a2a');label(g,'+18 °C',681,352,20,'#ff5a2a');label(g,'12:40',512,357,18,'#ff5a2a')
    lampRow(g,484,330,56,['#39b45a','#e7a22d','#d4402e'])
    for(const [x,s] of [[474,-1],[550,1]]){g.fillStyle='#1d5a30';g.beginPath();g.moveTo(x+s*11,62);g.lineTo(x-s*5,51);g.lineTo(x-s*5,73);g.fill()}
  },
  strip(g:G){
    streetMap(g,regions.screen,{ground:'#16233c',street:'#8e9bb0',water:'#2c5d95',ink:'#e9edf4'})
    climate(g,regions.climate,'#190a06','#ff6a33');text(g,regions.radio,'#190a06','#ff6a33','FM 101.8')
    shiftPlan(g,regions.shift);icons(g,'#f0dcc8')
  }
}

const brow=flow([[-.73,.945],[-.64,.966],[-.56,.992],[-.49,1.014],[-.42,1.018],[-.35,1.011],[-.28,1.018],[-.21,1.016],[-.13,1.004],[-.02,.994],[.10,.988],[.24,.984],[.50,.978],[.73,.962]])
const edge=(x:number)=>-.560-.030*T.MathUtils.smoothstep(x,.12,.24)-.050*Math.abs(x/.72)**5
const w=.722,x0=-.132,x1=.140

// Edges of the windscreen and of the front side glass, both as seen from the seat.
const pillars=[
  [[.705,.985,-.95],[.662,1.110,-.757],[.618,1.220,-.565],[.560,1.302,-.398],[.47,1.352,-.305],[.42,1.388,-.20]],
  [[.786,.965,-.74],[.738,1.085,-.650],[.682,1.178,-.486],[.638,1.243,-.344],[.600,1.305,-.10],[.56,1.364,.02]]
] as const satisfies readonly [readonly P3[],readonly P3[]]

const tub:Tub={openings,floor:.300,tunnel:.090,firewall:-1.02,rear:1.02,belt:.975,doorTop:.725,doorLow:.735,outer:.785,
  door:soft,insert:leather,sill:lower,carpet:[0x252526,.97,0,.9],ceiling:[0xb5b2aa,.94,0,.6],pillar:[0x9f9c95,.9,0,.4],pillarLines:pillars,rail:[0xb5b2aa,.94,0,.5],roof:roofline(1.412,openings,.055),
  seat:{x:.35,z:-.005,y:.545,width:.52,back:.60,head:true,cloth:leather,side:hide,rear:.93}}
const cabin:Cabin={
  own:{sheet,wing:[.943,1.049,-.656,.166,.091,.18],glow:1.4,needle:0xf04a22},cloth:'thread',tub,wheel,eyes:[[-.50,1.00,-.30],[.50,1.32,1.05]],
  face:{at:[-.35,.893,-.690],w:.352,h:.132,tilt:-.22},
  trim(k,prints){
    const f=fascia(k,soft,{w,glass:[1.012,-1.035],curve:.26,brow,edge,down:[[0,0],[.010,-.012],[.012,-.030],[.010,-.075],[.012,-.128],[.006,-.140],[-.004,-.150],[-.004,-.190],[-.010,-.280],[-.030,-.335],[-.060,-.362],[-.20,-.375]]})
    f.wall(soft,x1+.004,w);f.dials(-.575,x0+.002,.795,cabin.face)
    f.knees(lower,x0-.002,.806,.580)
    // One strip of metal runs from the stack across to the door.
    k.add(titan,sheetOf(f.band(x1+.010,w-.004,.862,.902),44,12))
    k.add(satin,frame(.445,.150,.0022,.004,.030),f.spot(.428,.740,.0005))
    k.add(titan,pad(.090,.016,.010,.006,.02),f.spot(.428,.806,.004))
    const air=f.spot(.655,.922,.002);k.vent(.094,.046,5,air,{frame:satin,slat:grille,upright:false,bars:1})

    // The stack turns to the driver by about eight degrees.
    const on=f.stack(satin,lower,{x:.004,half:.136,foot:.505,head:.985,lean:.14,face:-.556,turn:-.14})
    for(const s of [-1,1])k.vent(.118,.066,6,on(s*.062,.933,.003),{frame:satin,slat:grille,upright:true,bars:2})
    k.add(chrome,knob(.006,.010,16),on(0,.933,.008))
    // Wide colour monitor between two columns of keys.
    k.add(gloss,plate(.262,.108,.008,.008),on(0,.836,.001))
    k.add(titan,frame(.266,.112,.0026,.006,.009),on(0,.836,.002))
    put(prints,.166,.086,regions.screen,on(0,.840,.0098))
    for(const s of [-1,1]){
      keyRow(k,prints,s<0?[signs.menu,signs.phone,signs.note]:[signs.left,signs.right,signs.flag],[.034,.017],i=>on(s*.108,.873-i*.0195,.005))
      dial(k,satin,.0125,.020,on(s*.108,.800,.009))
    }
    // Tape slot and radio keys, then the climate panel.
    k.add(satin,plate(.262,.062,.006,.005),on(0,.742,.001));put(prints,.120,.022,regions.radio,on(0,.756,.0078))
    keyRow(k,prints,[-1,-1,-1,-1,-1,-1],[.024,.012],i=>on(-.0675+i*.027,.731,.005))
    for(const s of [-1,1])dial(k,titan,.0125,.018,on(s*.108,.742,.006))
    k.add(satin,plate(.262,.086,.006,.005),on(0,.662,.001));put(prints,.128,.026,regions.climate,on(0,.684,.0078))
    keyRow(k,prints,[signs.auto,signs.car,signs.fan,signs.snow,signs.rear,signs.seat],[.032,.018],i=>on(-.0875+i*.035,.654,.005))
    keyRow(k,prints,[signs.minus,signs.plus,-1,-1,signs.minus,signs.plus],[.032,.014],i=>on(-.0875+i*.035,.634,.005))
    for(const s of [-1,1])keyRow(k,prints,[signs.seat],[.034,.018],()=>on(s*.108,.684,.005))
    // Open tray with a dark mouth under the climate panel.
    k.add(dark,plate(.226,.062,.002,.010),on(0,.571,.0005));k.add(titan,frame(.238,.074,.004,.010,.014),on(0,.571,.001))

    const [mx,mz]=f.end(soft,-.573,.735)
    k.vent(.098,.060,6,[mx,.893,mz+.004,-.06,-.12],{frame:satin,slat:grille,upright:false,bars:1})
    dial(k,titan,.021,.020,[mx,.800,mz+.006,-.06,-.1]);k.add(titan,pad(.005,.036,.012,.002,.01),[mx,.800,mz+.016,-.06,-.1])
    put(prints,.013,.017,iconAt(signs.lamp),[mx+.032,.828,mz+.006,-.06,-.1])
    k.add(titan,plate(.135,.014,.004,.004),[mx,.850,mz+.003,-.06,-.06])

    column(k,wheel.at,wheel.tilt,satin);pedals(k,tub,-.35)
    // Console: metal plate round the lever, tray lid, hand brake, arm rest.
    const top=(z:number)=>mix(.492,.448,T.MathUtils.smoothstep(z,-.50,-.10))
    k.add(lower,sheetOf((u,v)=>{const z=mix(.16,-.62,v);return [mix(-.112,.118,u),top(z)-.018*Math.abs(u*2-1)**8,z]},16,20))
    for(const [x,s] of [[-.112,-1],[.118,1]])k.add(lower,sheetOf((u,v)=>{const z=mix(.16,-.62,s<0?1-u:u);return [x,mix(.30,top(z)-.018,v),z]},20,5))
    const flat=(x:number,z:number,out=0):[number,number,number,number]=>[x,top(z)+out,z,-Math.PI/2+.055*(z<-.1&&z>-.5?1:0)+.02]
    k.add(titan,plate(.176,.262,.006,.022),flat(.003,-.300,.003))
    k.add(satin,frame(.104,.118,.007,.008,.020),flat(.003,-.265,.006))
    gaiter(k,leather,[.003,top(-.265)+.004,-.265],.098,.112,.105,-.012)
    const gear:P3=[.003,top(-.265)+.118,-.280]
    k.add(chrome,knob(.0125,.018,20),[gear[0],gear[1]-.012,gear[2]+.003,-Math.PI/2+.1])
    k.add(leather,new T.SphereGeometry(.0245,24,16).scale(.95,1.15,1.02),[gear[0],gear[1]+.014,gear[2]])
    k.add(chrome,knob(.0165,.006,24),[gear[0],gear[1]+.0395,gear[2]-.001,-Math.PI/2+.08])
    put(prints,.023,.023,regions.shift,[gear[0],gear[1]+.0432,gear[2]-.001,-Math.PI/2+.08])
    keyRow(k,prints,[signs.lock,signs.hazard,signs.car],[.040,.020],i=>flat(-.045+i*.048,-.385,.007))
    k.add(satin,plate(.150,.030,.008,.008),flat(.003,-.415,.005))
    // The brake lever lies beside the driver, in leather like the knob.
    k.add(leather,pipe([[-.052,.470,-.10],[-.052,.500,-.06],[-.052,.520,-.02],[-.052,.545,.10]].reverse() as unknown as P3[],.0155,14))
    k.add(chrome,knob(.0085,.014,16),[-.052,.463,-.112,-.45]);k.add(satin,plate(.050,.170,.008,.02),[-.052,top(-.05)+.003,-.05,-Math.PI/2])
    k.add(hide,pad(.150,.085,.300,.028,.03),[.022,.555,.245,.02]);k.add(lower,pad(.170,.18,.290,.02,.04),[.015,.43,.245])
    k.add(satin,pad(.052,.016,.10,.006,.02),[.044,top(-.05)+.004,-.05]);k.add(dark,plate(.050,.090,.002,.02),[.052,top(-.10)+.009,-.07,-Math.PI/2])

    doorFittings(k,tub,{pull:[.745,.09,.27],handle:[.925,-.30],speaker:true,pocket:true,metal:titan})
    k.pair(titan,sheetOf((u,v)=>{const z=mix(.34,-.60,u);return [.7195-.0045*Math.sin(Math.PI*v),.846+.034*v+.014*T.MathUtils.smoothstep(-z,.3,.6),z]},30,6))
    k.pair(leather,plate(.48,.120,.014,.05).rotateY(-Math.PI/2).translate(.727,.775,.06))
    header(k,tub,.54,1.350,-.318);visors(k,tub,[0xb5b2aa,.9,0,.5])
    bolsters(k,hide,tub.seat,[0x9da0a3,.7,0,0])
  },
  spokes(k){
    const {rim,tube}=wheel
    rimLoop(k,leather,rim,tube);for(const [a,b] of [[.35,Math.PI-.35],[Math.PI+.35,Math.PI*1.5-.2],[Math.PI*1.5+.2,Math.PI*2-.35]])stitches(k,thread,rim,tube,a,b,42)
    // Thumb rests at ten and two.
    for(const s of [-1,1])k.add(leather,new T.SphereGeometry(.0165,18,12).scale(1.05,1.9,1.05),[s*(rim-.007)*Math.cos(.28),(rim-.007)*Math.sin(.28),0,0,0,s*.28])
    k.add(satin,star([[0,.30],[.46,.30],[.62,.22],[.93,.20],[1,-.04],[.72,-.16],[.56,-.34],[.42,-.55],[.17,-.72],[.13,-.97],[0,-1]] as Point[],rim,{lift:.014,dish:-.004,depth:.024,round:.010}))
    // Airbag pad, smaller than on a family car.
    k.add(leather,pad(.158,.128,.050,.052,.012,p=>{p.x*=1-.9*Math.max(0,-p.y-.01);p.z*=1-5*p.x*p.x}),[0,-.006,.008])
    k.add(titan,ring(.0185,.0017,8,32),[0,-.002,.0335]);k.add(gloss,knob(.0172,.004,32),[0,-.002,.0325]);k.add(chrome,pipe([[-.009,-.006,.0358],[0,.005,.0358],[.009,-.006,.0358]],.0014,6))
    for(const s of [-1,1]){
      k.add(titan,pad(.040,.030,.012,.006,.01),[s*.117,.004,.018,0,s*.1])
      for(const q of [-1,1])k.add(black,pad(.032,.011,.008,.003,.01),[s*.117,.004+q*.0068,.0235,0,s*.1])
    }
    k.add(titan,pad(.022,.052,.010,.006,.01),[0,-.122,.011])
  }
}
export const cockpit:Cockpit={eye:[-.35,1.165,.075],sill:[1.025,-1.02],brow:[1.365,-.334],half:[.70,.515],bow:.26,roof:1.412,side:.70,cabin}
