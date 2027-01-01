import * as T from 'three'
import type {Openings} from './cabinLight.ts'
import type {Cockpit} from './cabinDash.ts'
import {flow,header,put,roofline,visors,type Cabin} from './cabinCars.ts'
import {column,doorFittings,pedals,satin,chrome,dark,black,type Tub} from './cabinBody.ts'
import {block,disc,label,lampRow,marks,small,wide,type G,type Sheet} from './cabinDials.ts'
import {bolsters,carbon,climate,dial,fascia,gaiter,gloss,hide,iconAt,icons,keyRow,redZone,regions,rimLoop,signs,stitches,streetMap,text} from './cabinFascia.ts'
import type {Finish} from './cabinFinish.ts'
import {frame,knob,pad,pipe,plate,ring,sheetOf,star,type P3,type Placed,type Point} from './cabinKit.ts'

// Measured with rays on assets/audirs6.glb, see qa/vipCabins.spec.ts.
export const openings:Openings={screen:[.99,-1.10,1.362,-.376],screenHalf:[.735,.47],rear:[1.10,1.904,1.365,1.338],rearHalf:[.64,.46],side:[.825,1.01,.634,1.345],sideZ:[-.74,-.03,1.48,.74],post:[.14,.25],roof:1.435}
const mix=T.MathUtils.lerp,leather:Finish=[0x222223,.46,0,.45],soft:Finish=[0x262627,.74,0,.3],lower:Finish=[0x2a2a2b,.68,0,.35]
// Matt aluminium of the surrounds and keys.
const silver:Finish=[0xa3a5a8,.30,.65,.04],lining:Finish=[0x58585b,.94,0,.5],thread:Finish=[0x9a9da1,.8,0,0]
const grille:Finish=[0x1d1e20,.55,0,0]
const wheel={at:[-.35,.880,-.430] as P3,tilt:-.44,rim:.184,tube:.0168}

// Engine speed on the left, speed on the right, a colour display between them
// with the coolant and the fuel below it.
const rev=wide(206,188,172,8,-130,130),speed=wide(818,188,172,300,-130,130)
const sheet:Sheet={speed,rev,
  draw(g){
    g.fillStyle='#08080a';g.fillRect(0,0,1024,384)
    for(const d of [rev,speed]){disc(g,d.x,d.y,d.r+9,'#b9bcc0');disc(g,d.x,d.y,d.r+3,'#111214');disc(g,d.x,d.y,d.r,'#0c0c0e')}
    const at=(n:number)=>mix(rev.from,rev.to,n/8)
    redZone(g,rev.x,rev.y,rev.r*.92,at(6.8),at(8),'#d22a20',.07)
    marks(g,rev,{step:1,minor:5,figure:.17,text:.66});marks(g,speed,{step:20,minor:2,figure:.115,text:.69})
    label(g,'1/min x 1000',rev.x,126,14);label(g,'km/h',speed.x,126,17)
    // Display: speed in digits, gear and range.
    g.fillStyle='#b9bcc0';g.beginPath();g.roundRect(405,40,214,226,12);g.fill()
    g.fillStyle='#0a0d12';g.beginPath();g.roundRect(409,44,206,218,10);g.fill()
    g.fillStyle='#7f1a14';g.fillRect(421,82,182,2);g.fillRect(421,214,182,2)
    label(g,'12:40',456,64,20);label(g,'+18 °C',566,64,20);label(g,'D4',512,138,58);label(g,'412 km',512,190,24);label(g,'047326',470,240,18);label(g,'216.4',566,240,18)
    small(g,450,334,46,'',{needle:.5,red:[.9,1]});small(g,574,334,46,'',{needle:.65,red:[0,.14]})
    // Thermometer and fuel pump as plain shapes.
    g.fillStyle='#ece8dc';g.fillRect(448,346,4,13);disc(g,450,362,5,'#ece8dc');g.fillRect(567,346,11,17);g.fillRect(580,350,3,11)
    block(g,166,304,80,24,'#160606',3);label(g,'RPM',206,317,15,'#e04a38')
    lampRow(g,774,316,44,['#39b45a','#e7a22d','#d4402e'])
    for(const [x,s] of [[424,-1],[600,1]]){g.fillStyle='#1d5a30';g.beginPath();g.moveTo(x+s*10,20);g.lineTo(x-s*5,10);g.lineTo(x-s*5,30);g.fill()}
  },
  strip(g:G){
    streetMap(g,regions.screen,{ground:'#191b1f',street:'#9a9ca0',water:'#2b4a6e',ink:'#f0f0f0'})
    climate(g,regions.climate,'#140505','#ff4a38');text(g,regions.radio,'#140505','#ff4a38','FM 101.8')
    const [x,y,w,h]=regions.shift
    g.fillStyle='#101012';g.fillRect(x,y,w,h);[...'PRNDS'].forEach((c,i)=>label(g,c,x+w/2,y+7+i*11.5,12,c==='D'?'#ff4a38':'#ece8dc'))
    icons(g,'#f4e6e2')
  }
}

// One arched hood covers the dials and the screen in the middle.
const brow=flow([[-.77,.948],[-.66,.968],[-.58,.994],[-.50,1.022],[-.42,1.034],[-.32,1.036],[-.20,1.030],[-.08,1.022],[.04,1.014],[.13,1.002],[.20,.982],[.30,.970],[.52,.960],[.77,.944]])
const edge=(x:number)=>-.600-.035*T.MathUtils.smoothstep(x,.14,.28)-.050*Math.abs(x/.76)**5
const w=.758,x0=-.138,x1=.152

// Edges of the windscreen and of the front side glass, both as seen from the seat.
const pillars=[
  [[.765,.965,-1.03],[.715,1.085,-.842],[.655,1.212,-.625],[.607,1.302,-.447],[.540,1.350,-.352],[.43,1.400,-.22]],
  [[.822,.985,-.80],[.776,1.118,-.683],[.718,1.215,-.497],[.668,1.296,-.281],[.628,1.348,-.06],[.57,1.394,.06]]
] as const satisfies readonly [readonly P3[],readonly P3[]]

const tub:Tub={openings,floor:.310,tunnel:.110,firewall:-1.05,rear:1.08,belt:1.0,doorTop:.752,doorLow:.765,outer:.815,
  door:soft,insert:leather,sill:lower,carpet:[0x202021,.97,0,.9],ceiling:lining,pillar:[0x515154,.9,0,.4],pillarLines:pillars,rail:lining,roof:roofline(1.424,openings,.050),
  seat:{x:.365,z:-.015,y:.555,width:.53,back:.60,head:true,cloth:leather,side:hide,rear:.99}}
const cabin:Cabin={
  own:{sheet,wing:[.922,1.070,-.717,.156,.092,.18],glow:1.7,needle:0xe8281c},cloth:'thread',tub,wheel,eyes:[[-.50,1.00,-.30],[.50,1.32,1.05]],
  face:{at:[-.35,.908,-.735],w:.362,h:.136,tilt:-.22},
  trim(k,prints){
    const f=fascia(k,soft,{w,glass:[.976,-1.115],curve:.14,brow,edge,down:[[0,0],[.011,-.012],[.014,-.030],[.011,-.060],[.016,-.100],[.018,-.120],[.006,-.132],[.004,-.180],[-.006,-.285],[-.026,-.345],[-.060,-.376],[-.20,-.39]]})
    f.wall(soft,x1+.004,w);f.dials(-.580,x0+.002,.800,cabin.face)
    f.knees(lower,x0-.002,.812,.590)
    // Woven inlay in a thin bright outline, ended by the side vent.
    const inlay=(a:number,b:number,low:number,high:number)=>{
      const at=f.band(a,b,low,high,.0035)
      carbon(k,at,72,12)
      for(const v of [.03,.97])k.add(chrome,pipe(Array.from({length:22},(_,i)=>at(mix(.01,.99,i/21),v)).map(([x,y,z])=>[x,y,z+.0015] as P3),.0016,6))
    }
    inlay(x1+.012,.575,.806,.858)
    k.add(satin,frame(.445,.150,.0022,.004,.030),f.spot(.435,.700,.0005));k.add(silver,pad(.070,.014,.010,.006,.02),f.spot(.435,.752,.004))
    k.vent(.100,.058,5,f.spot(.640,.868,.009),{frame:silver,slat:grille,upright:false,bars:2})

    const on=f.stack(satin,lower,{x:.007,half:.143,foot:.575,head:1.006,lean:.17,face:-.598,turn:-.07})
    // The screen sits high under the hood in a panel of black lacquer.
    k.add(gloss,plate(.272,.116,.008,.010),on(0,.940,.001))
    k.add(silver,frame(.276,.120,.0022,.005,.011),on(0,.940,.002))
    put(prints,.162,.092,regions.screen,on(0,.941,.0098))
    for(const s of [-1,1])keyRow(k,prints,s<0?[signs.note,signs.phone,signs.menu]:[signs.flag,signs.car,signs.lamp],[.040,.022],i=>on(s*.109,.969-i*.028,.005))
    for(const s of [-1,1])k.vent(.126,.062,5,on(s*.068,.840,.003),{frame:silver,slat:grille,upright:false,bars:2})
    k.add(silver,knob(.006,.010,16),on(0,.840,.008))
    // Switches with the red hazard key in the middle.
    keyRow(k,prints,[signs.seat,signs.car,signs.hazard,signs.rear,signs.seat],[.048,.019],i=>on(-.104+i*.052,.789,.004))
    // Climate panel: a knob at each end, the display and two rows of keys.
    k.add(silver,plate(.272,.084,.006,.008),on(0,.726,.001))
    k.add(gloss,plate(.146,.032,.003,.004),on(0,.747,.0065));put(prints,.132,.026,regions.climate,on(0,.747,.0108))
    for(const s of [-1,1]){dial(k,chrome,.0235,.024,on(s*.104,.730,.010));k.add(silver,pad(.004,.014,.003,.001,.01),on(s*.104,.741,.0225))}
    keyRow(k,prints,[signs.auto,signs.fan,signs.snow,signs.rear],[.032,.015],i=>on(-.054+i*.036,.716,.006));keyRow(k,prints,[signs.minus,signs.plus,signs.minus,signs.plus],[.032,.013],i=>on(-.054+i*.036,.698,.006))
    // Disc slot and a lidded tray in the same weave.
    k.add(satin,plate(.266,.040,.006,.005),on(0,.655,.001));k.add(dark,plate(.130,.004,.002,.001),on(0,.663,.0065));put(prints,.060,.015,regions.radio,on(0,.648,.0078))
    carbon(k,(u,v)=>on(mix(-.128,.128,u),mix(.588,.628,v),.002).slice(0,3) as unknown as P3,48,8)
    k.add(silver,frame(.262,.046,.0024,.005,.005),on(0,.608,.001))

    const [mx,mz]=f.end(soft,-.578,.745)
    k.vent(.118,.062,5,[mx,.890,mz+.004,-.06,-.10],{frame:silver,slat:grille,upright:false,bars:2})
    dial(k,silver,.022,.020,[mx,.800,mz+.006,-.06,-.1]);k.add(silver,pad(.005,.036,.012,.002,.01),[mx,.800,mz+.016,-.06,-.1])
    put(prints,.013,.017,iconAt(signs.lamp),[mx+.034,.828,mz+.006,-.06,-.1])

    column(k,wheel.at,wheel.tilt,satin);pedals(k,tub,-.35)
    // Broad console: woven plate, selector, the round controller and its keys.
    const top=(z:number)=>mix(.560,.500,T.MathUtils.smoothstep(z,-.56,-.06)),lean=(z:number)=>Math.atan((top(z-.01)-top(z+.01))/.02)
    const flat=(x:number,z:number,out=0):Placed=>[x,top(z)+out,z,-Math.PI/2+lean(z)]
    k.add(lower,sheetOf((u,v)=>{const z=mix(.12,-.70,v);return [mix(-.127,.139,u),top(z)-.020*Math.abs(u*2-1)**8,z]},16,24))
    for(const [x,s] of [[-.127,-1],[.139,1]])k.add(lower,sheetOf((u,v)=>{const z=mix(.12,-.70,s<0?1-u:u);return [x,mix(.31,top(z)-.020,v),z]},22,5))
    carbon(k,(u,v)=>{const z=mix(.000,-.545,v);return [mix(-.100,.112,u),top(z)+.0035,z]},36,92)
    for(const x of [-.101,.113])k.add(silver,pipe(Array.from({length:12},(_,i)=>{const z=mix(.002,-.547,i/11);return [x,top(z)+.003,z] as P3}),.0026,8))
    for(const z of [.002,-.547])k.add(silver,pipe([[-.101,top(z)+.003,z],[.113,top(z)+.003,z]],.0026,8))
    k.add(silver,frame(.098,.150,.007,.009,.022),flat(.006,-.385,.006));k.add(satin,plate(.092,.144,.002,.02),flat(.006,-.385,.006))
    gaiter(k,leather,[.006,top(-.375)+.006,-.375],.072,.100,.074,-.006)
    const gear:P3=[.006,top(-.375)+.100,-.381]
    k.add(silver,knob(.0115,.030,20),[gear[0],gear[1]-.018,gear[2]+.002,-Math.PI/2+.08])
    k.add(leather,pad(.046,.040,.078,.018,.01),[gear[0],gear[1]+.012,gear[2]-.002,.10]);k.add(silver,pad(.022,.006,.052,.0028,.01),[gear[0],gear[1]+.0325,gear[2]-.002,.10])
    put(prints,.018,.040,regions.shift,flat(.071,-.385,.0052))
    // Start button before the selector, brake switch behind it.
    k.add(silver,ring(.0165,.0022,8,32),flat(-.071,-.420,.006));k.add(black,knob(.0155,.010,28),flat(-.071,-.420,.006));put(prints,.020,.022,iconAt(signs.start),flat(-.071,-.420,.0118))
    k.add(silver,pad(.030,.040,.014,.005,.01),flat(-.071,-.350,.008));put(prints,.018,.020,iconAt(signs.brake),flat(-.071,-.350,.0155))
    const hub=(x:number,z:number,out=0)=>flat(.006+x,-.165+z,out)
    k.add(satin,plate(.178,.150,.006,.030),hub(0,0,.003));k.add(silver,frame(.182,.154,.003,.008,.032),hub(0,0,.002))
    k.add(silver,ring(.0305,.0024,8,40),hub(0,0,.010));k.add(gloss,knob(.029,.022,40,.94),hub(0,0,.016));k.add(silver,ring(.0225,.0012,6,36),hub(0,0,.0275))
    for(const s of [-1,1]){
      for(const q of [-1,1])k.add(silver,pad(.034,.016,.010,.005,.01),hub(s*.030,q*.046,.009))
      const row=s<0?[signs.note,signs.menu,signs.phone]:[signs.flag,signs.car,signs.auto]
      row.forEach((n,i)=>{const at=hub(s*.066,-.036+i*.036,.009);k.add(silver,pad(.032,.026,.010,.005,.01),at);put(prints,.014,.018,iconAt(n),hub(s*.066,-.036+i*.036,.0148))})
    }
    dial(k,silver,.011,.014,hub(.066,.064,.010))
    k.add(hide,pad(.170,.070,.300,.026,.03),[.006,.580,.215,.02]);k.add(lower,pad(.186,.20,.290,.02,.04),[.006,.445,.215])
    for(const x of [-.060,.072])k.add(thread,pipe([[x,.6155,.09],[x,.6165,.215],[x,.6135,.34]],.0012,5))

    doorFittings(k,tub,{pull:[.765,.09,.27],handle:[.945,-.32],speaker:true,pocket:true,metal:silver})
    // The weave goes on along the doors.
    const strip=(u:number,v:number):P3=>{const z=mix(-.62,.34,u);return [.7455-.0045*Math.sin(Math.PI*v),.838+.044*v+.010*T.MathUtils.smoothstep(-z,.3,.6),z]}
    carbon(k,(u,v)=>strip(1-u,v),96,8);carbon(k,(u,v)=>{const [x,y,z]=strip(u,v);return [-x,y,z]},96,8)
    for(const v of [0,1])k.pair(chrome,pipe(Array.from({length:12},(_,i)=>{const [x,y,z]=strip(i/11,v);return [x-.001,y,z] as P3}),.0016,6))
    k.pair(leather,plate(.48,.120,.014,.05).rotateY(-Math.PI/2).translate(.754,.785,.04))
    header(k,tub,.55,1.347,-.356);visors(k,tub,[0x5c5c5f,.9,0,.4])
    bolsters(k,hide,tub.seat,thread)
  },
  spokes(k){
    const {rim,tube}=wheel
    rimLoop(k,leather,rim,tube,.84);for(const [a,b] of [[.30,Math.PI-.30],[Math.PI+.25,Math.PI*1.5-.72],[Math.PI*1.5+.72,Math.PI*2-.25]])stitches(k,[thread],rim,tube,a,b,40)
    for(const s of [-1,1])k.add(leather,new T.SphereGeometry(.0165,18,12).scale(1.05,1.9,1.05),[s*(rim-.007)*Math.cos(.30),(rim-.007)*Math.sin(.30),0,0,0,s*.30])
    // Two level spokes and a forked lower one, faced in aluminium.
    k.add(satin,star([[0,.26],[.40,.24],[.60,.17],[.95,.15],[1,-.03],[.70,-.17],[.44,-.30],[.30,-.50],[.25,-.72],[.24,-.84],[0,-.84]] as Point[],rim,{lift:.014,dish:-.004,depth:.022,round:.010,rays:120}))
    for(const s of [-1,1]){
      k.add(silver,pad(.062,.030,.010,.005,.012),[s*.122,-.001,.018,0,s*.12])
      dial(k,satin,.0095,.014,[s*.108,.000,.026,0,s*.1]);for(const q of [-1,1])k.add(black,pad(.022,.010,.006,.003,.01),[s*.134,-.001+q*.0068,.0235,0,s*.12])
      k.add(silver,pad(.010,.060,.008,.0035,.012),[s*.032,-.112,.012,-.06,0,-s*.05])
    }
    // The pad is round: its square outline is drawn in to a circle.
    k.add(leather,pad(.146,.138,.048,.060,.010,p=>{const u=(p.x/.073)**2,v=(p.y/.069)**2;p.x*=Math.sqrt(1-v/2);p.y*=Math.sqrt(1-u/2);p.z*=1-.14*(u+v)}),[0,-.004,.010])
    k.add(silver,ring(.0195,.0018,8,36),[0,-.004,.0345]);k.add(gloss,knob(.0182,.004,32),[0,-.004,.0335]);k.add(silver,pipe([[-.009,-.008,.0365],[0,.003,.0365],[.009,-.008,.0365]],.0014,6))
  }
}
export const cockpit:Cockpit={eye:[-.35,1.175,.05],sill:[.99,-1.10],brow:[1.362,-.376],half:[.785,.56],bow:.14,roof:1.424,side:.74,cabin}
