import * as T from 'three'
import type {ClothStyle,Finish} from './cabinFinish.ts'
import {faces,print,printed,type Face,type FaceStyle,type Sheet} from './cabinDials.ts'
import {box,frame,Kit,knob,pad,pipe,plate,pull,ring,sheetOf,star,type P3,type Placed,type Point} from './cabinKit.ts'
import {black,chrome,column,dark,doorFittings,levers,pedals,rimOf,rubber,satin,seats,steel,tub,type Tub} from './cabinBody.ts'
import type {Openings} from './cabinLight.ts'

// The seven cabins. Shapes and layouts follow photos of real cars, the windows
// follow each body, measured by rays from the driver's seat. What is measured,
// taken by eye or invented is listed in docs/car-cabins.md.
const mix=T.MathUtils.lerp
// Wing mirror as x, y, z, width, height and turn; `glow` lights the dials.
type Own={sheet:Sheet;wing:readonly [number,number,number,number,number,number];glow:number;needle:number}
const faceOf=(c:Cabin):Face=>c.own?.sheet??faces[c.style!]
export type Cabin={
  // A garage car names its dials; a car with a module of its own brings them.
  style?:FaceStyle;own?:Own;cloth:ClothStyle;tub:Tub
  // Centre of the steering wheel and its lean, and the instrument face:
  // centre, size and tilt.
  wheel:{at:P3;tilt:number;rim:number;tube:number};face:{at:P3;w:number;h:number;tilt:number}
  trim(k:Kit,prints:T.BufferGeometry[]):void
  spokes(k:Kit):void
  // Two corners of the space that holds every rider's eyes. A cabin that gives
  // them is built without the faces nobody can see.
  eyes?:readonly [P3,P3]
}
// Printed parts that cabinLive.ts brings to life find their place here.
export type Live={kind:'radio'|'clock';w:number;h:number;at:T.Matrix4}
export const put=(prints:T.BufferGeometry[],w:number,h:number,region:readonly number[],[x,y,z,tilt=0,turn=0]:Placed)=>{
  const card=print(w,h,region),spot=new T.Matrix4().makeRotationFromEuler(new T.Euler(tilt,turn,0,'YXZ')).setPosition(x,y,z)
  const live=region===printed.radio?'radio':region===printed.clock?'clock':undefined
  if(live)card.userData.live={kind:live,w,h,at:spot} satisfies Live
  prints.push(card.applyMatrix4(spot))
}

// The box that shades the dials: a hood, two cheeks and a lower lip around an
// opening that leans from `top` [z, y] to `low`.
function binnacle(k:Kit,finish:Finish,{x0,x1,top,low,back,wall=.02,hood=.018,over=0}:{x0:number;x1:number;top:Point;low:Point;back:number;wall?:number;hood?:number;over?:number}){
  const [zt,yt]=top,[zl,yl]=low
  k.add(finish,pull([[back,yt-.03],[back+.05,yt+hood-.004],[zt-.05,yt+hood+.004],[zt+over,yt+hood-.004],[zt+over,yt-.004],[zt-.03,yt],[back+.04,yt-.03]],x0,x1,{radius:.016,edge:.012}))
  for(const [a,b] of [[x0,x0+wall],[x1-wall,x1]])
    k.add(finish,pull([[back,yl-.02],[back,yt-.02],[back+.05,yt+hood*.6],[zt,yt+hood*.6],[zl,yl],[zl-.015,yl-.02]],a,b,{radius:.010,edge:.008}))
  k.add(finish,pull([[back,yl-.02],[back,yl+.004],[zl-.03,yl+.004],[zl,yl+.002],[zl-.012,yl-.022]],x0,x1,{radius:.005,edge:.005}))
  k.add(satin,box(x1-x0-wall,yt-yl+.03,.004).translate((x0+x1)/2,(yt+yl)/2,back+.02))
}
// A dashboard pad stops at the box with the dials and goes on behind it.
function around(k:Kit,finish:Finish,line:readonly Point[],[a,b,c,d]:readonly [number,number,number,number],back:number,shape:Parameters<typeof pull>[3]){
  k.add(finish,pull(line,a,b,shape)).add(finish,pull(line,c,d,shape))
  const top=Math.max(...line.map(([,y])=>y)),z=line[0][0]
  k.add(finish,box(c-b,.05,back+.05-z).translate((b+c)/2,top-.032,(back+.05+z)/2))
}
// The mean slope of an opening, for whatever is set into it.
export const slope=([zt,yt]:Point,[zl,yl]:Point)=>-Math.atan2(zl-zt,yt-yl)
const button=(k:Kit,w:number,h:number,at:Placed)=>{k.add(satin,frame(w+.006,h+.006,.004,.005,.003),at);k.add(black,pad(w-.002,h-.002,.012,.003,.02),at)}
export const roofline=(crown:number,o:Openings,drop=.05,rise=.62)=>(x:number,z:number)=>{
  const front=o.screen[2]+.006+(z-o.screen[3])*rise,back=o.rear[2]+.01+(o.rear[3]-z)*.42
  return Math.min(crown,front,back)-drop*Math.pow(Math.abs(x)/o.side[2],2.6)
}
// The lining rolls over the frame of the windscreen down to its rubber.
export const header=(k:Kit,t:Tub,half:number,low:number,front:number)=>k.add(t.ceiling,sheetOf((u,v)=>{
  const q=u*2-1,x=q*half,end=Math.max(t.openings.screen[3]+.05,front+.045),z=mix(front+.03*q*q,end,v),edge=low-.014*q*q
  return [x,mix(edge,t.roof(x,end)-.003,Math.sin(v*Math.PI/2)),z]
},20,6))
export const visors=(k:Kit,t:Tub,finish:Finish,drop=.012)=>{
  const z=t.openings.screen[3]+.075
  for(const s of [-1,1]){
    k.add(finish,pad(.36,.13,.017,.008,.04),[s*.31,t.roof(.31,z)-drop-.006,z,-Math.PI/2+.34])
  }
}

const weave:Finish=[0xffffff,.95,0,.05,1]
const tavria:Cabin={
  style:'tavria',cloth:'weave',
  wheel:{at:[-.33,.842,-.335],tilt:-.46,rim:.183,tube:.0145},
  face:{at:[-.33,.877,-.565],w:.335,h:.126,tilt:-.20},
  tub:(()=>{
    const openings:Openings={screen:[.915,-.80,1.335,-.22],screenHalf:[.655,.52],rear:[1.0,1.65,1.27,1.25],rearHalf:[.55,.48],side:[.70,.905,.54,1.27],sideZ:[-.40,-.07,1.38,1.08],post:[.47,.54],roof:1.385}
    return {openings,floor:.335,tunnel:.055,firewall:-.80,rear:.86,belt:.90,doorTop:.655,doorLow:.70,outer:.70,
      door:black,insert:[0x2f2f30,.9,0,.5],sill:satin,carpet:[0x302f2e,.97,0,.9],ceiling:[0xb5b0a4,.9,0,.35],pillar:[0x38373a,.62,0,.6],pillarSpan:.74,roof:roofline(1.372,openings),
      seat:{x:.33,z:.02,y:.565,width:.47,back:.50,head:true,cloth:weave,side:[0x303031,.55,0,.9],rear:.78}}
  })(),
  trim(k,prints){
    const w=.652,edge=(z:number,y:number):Point=>[z,y]
    // Long pad with a slanted face for the vents.
    around(k,black,[edge(-.80,.80),edge(-.795,.888),edge(-.66,.902),edge(-.535,.886),edge(-.488,.812),edge(-.505,.79),edge(-.56,.782)],[-w,-0.525,-0.135,w],-0.73,{radius:.022,edge:.004,bend:(x,y,z)=>[x,y-.012*(x/w)**2*(y>.85?1:0),z-.028*(x/w)**4]})
    // Defroster slots along the glass.
    for(const s of [-1,1])for(let i=0;i<11;i++)k.add(dark,box(.032,.004,.012),[s*(.07+i*.047),.9015-.012*((.07+i*.047)/w)**2,-.70,-.1])
    const top:Point=[-.505,.956],low:Point=[-.462,.806]
    binnacle(k,black,{x0:-.535,x1:-.125,top,low,back:-.73,wall:.027,hood:.02,over:.012})
    k.add(satin,frame(.352,.142,.011,.012,.012),[-.33,.878,-.561,-.20])
    // Lower body: knee panel, console, glovebox.
    const lower:Point[]=[[-.80,.79],[-.525,.79],[-.505,.755],[-.515,.66],[-.56,.58],[-.80,.56]]
    k.add(black,pull(lower,-w,-.128,{radius:.016,edge:.004}))
    k.add(black,pull([[-.80,.79],[-.50,.79],[-.49,.775],[-.505,.56],[-.55,.50],[-.80,.48]],-.13,-.108,{radius:.01}))
    k.add(black,pull([[-.80,.79],[-.50,.79],[-.49,.775],[-.505,.56],[-.55,.50],[-.80,.48]],.152,.174,{radius:.01}))
    for(const y of [.703,.628])k.add(black,pull([[-.80,y-.008],[-.80,y+.008],[-.505,y+.008],[-.488,y+.002],[-.495,y-.012]],-.11,.156,{radius:.005,edge:.001}))
    k.add(satin,box(.262,.31,.01).translate(.022,.64,-.62))
    k.add(black,pull([[-.80,.785],[-.545,.785],[-.518,.76],[-.522,.655],[-.55,.60],[-.80,.58]],.176,w,{radius:.02,edge:.004}))
    // Seam and latch of the glovebox lid.
    k.add(dark,frame(.40,.155,.0022,.002,.012),[.415,.704,-.516,.04])
    k.add(satin,frame(.088,.046,.006,.009,.006),[.40,.722,-.517,.04]);k.add(satin,pad(.07,.024,.012,.005,.012),[.40,.716,-.513,.04])
    const face=slope([-.535,.886],[-.488,.812]),vent={frame:satin,slat:[0x282828,.6,0,0] as Finish}
    k.vent(.128,.054,11,[-.592,.848,-.519,face],vent)
    for(const x of [-.045,.098])k.vent(.132,.054,11,[x,.849,-.509,face],vent)
    k.vent(.118,.054,10,[.583,.848,-.520,face],vent)
    put(prints,.225,.05,printed.heater,[.022,.748,-.500,-.08]);k.add(satin,frame(.236,.058,.005,.008,.006),[.022,.748,-.503,-.08])
    for(let i=0;i<3;i++)k.add(satin,pad(.012,.011,.022,.003,.012),[-.02+i*.036,.759-i*.0145,-.492,-.08])
    put(prints,.178,.052,printed.radio,[.022,.665,-.498,-.03]);k.add(satin,frame(.188,.060,.006,.010,.005),[.022,.665,-.503,-.03])
    for(const s of [-1,1])k.add(chrome,knob(.0085,.014,16),[.022+s*.072,.665,-.497])
    for(let i=0;i<4;i++){button(k,.021,.021,[-.625+i*.031,.745,-.503]);put(prints,.013,.013,[printed.switches[0]+i*47,452,45,60],[-.625+i*.031,.745,-.4895])}
    column(k,[-.33,.842,-.335],-.46,black)
    pedals(k,this.tub,-.33)
    levers(k,this.tub,{z:-.27,top:.66,lean:.11})
    doorFittings(k,this.tub,{pull:[.73,.10,.26],handle:[.815,-.16],winder:[.66,-.20],speaker:true})
    visors(k,this.tub,[0x8d8a82,.85,0,.7])
  },
  spokes(k){
    // A broad pad that flows into four thick spokes, as on the later cars.
    rimOf(k,{rim:.183,tube:.0145,grip:black})
    k.add(black,star([[0,.30],[.34,.30],[.58,.25],[.93,.37],[1,.05],[.60,-.04],[.52,-.20],[.80,-.55],[.60,-.80],[.34,-.45],[0,-.42]],.183,{lift:.016,dish:-.004,depth:.026,round:.011}))
    k.add(black,pad(.128,.112,.026,.012,.02),[0,-.008,.012])
    k.add(satin,frame(.104,.088,.0014,.0012,.006),[0,-.008,.0245])
    k.add(chrome,plate(.017,.021,.003,.004),[0,.002,.0245])
  }
}

const check:Finish=[0xffffff,.96,0,.05,1]
const classic:Cabin={
  style:'classic',cloth:'check',
  wheel:{at:[-.34,.908,-.415],tilt:-.50,rim:.192,tube:.0148},
  face:{at:[-.34,.955,-.705],w:.335,h:.126,tilt:-.14},
  tub:(()=>{
    const openings:Openings={screen:[1.02,-.99,1.365,-.69],screenHalf:[.66,.58],rear:[1.07,1.25,1.36,.99],rearHalf:[.6,.52],side:[.745,.985,.635,1.36],sideZ:[-.66,-.40,.92,.68],post:[-.03,.055],roof:1.45}
    return {openings,floor:.365,tunnel:.18,firewall:-.98,rear:.74,belt:.975,doorTop:.688,doorLow:.70,outer:.75,
      door:[0x313132,.55,0,.9],insert:black,sill:satin,carpet:[0x2d2d2d,.97,0,.9],ceiling:[0xbdb7a8,.88,0,.35],pillar:[0x2f2e2d,.6,0,.7],rail:[0x2f2e2d,.6,0,.7],pillarSpan:.72,roof:roofline(1.426,openings,.05,.34),
      seat:{x:.34,z:-.06,y:.60,width:.50,back:.54,head:true,cloth:check,side:check,rear:.62}}
  })(),
  trim(k,prints){
    const w=.70
    around(k,black,[[-.99,.90],[-.985,.995],[-.80,1.0],[-.665,.985],[-.625,.962],[-.632,.85],[-.70,.83]],[-w,-0.57,0.165,w],-0.86,{radius:.02,bend:(x,y,z)=>[x,y-.010*(x/w)**2*(y>.95?1:0),z-.02*(x/w)**4]})
    for(const s of [-1,1])for(let i=0;i<9;i++)k.add(dark,box(.04,.004,.012),[s*(.09+i*.058),.9985-.010*((.09+i*.058)/w)**2,-.90])
    // One long housing holds the dials and, to their right, the vents.
    const top:Point=[-.625,1.035],low:Point=[-.598,.880]
    binnacle(k,black,{x0:-.58,x1:.175,top,low,back:-.86,wall:.022,hood:.018,over:.014})
    k.add(satin,frame(.41,.156,.009,.014,.014),[-.342,.956,-.634,-.17])
    for(const s of [-1,1])k.add(satin,sheetOf((u,v)=>[-.342+s*mix(.168,.197,v),mix(.893,1.018,u),mix(-.704,-.632,v)],4,4))
    k.add(satin,sheetOf((u,v)=>[-.342+(u-.5)*.39,mix(1.016,1.024,v),mix(-.715,-.64,v)],8,3))
    k.add(satin,sheetOf((u,v)=>[-.342+(u-.5)*.39,mix(.893,.886,v),mix(-.70,-.628,v)],8,3))
    // Panel with two vents above the heater levers.
    k.add(black,pull([[-.86,.875],[-.86,1.04],[-.655,1.04],[-.63,.88]],-.122,.158,{radius:.008}))
    const vent={frame:steel,slat:[0x252526,.55,0,0] as Finish}
    for(const x of [-.05,.084])k.vent(.122,.058,6,[x,1.0,-.646,-.155],{...vent,upright:false})
    k.add(satin,frame(.258,.066,.005,.008,.006),[.017,.927,-.637,-.155]);put(prints,.19,.054,printed.heater,[.046,.927,-.632,-.155])
    button(k,.026,.04,[-.081,.927,-.634,-.155])
    for(let i=0;i<3;i++)k.add([0xd8d4c8,.5,0,0],pad(.014,.009,.018,.002,.012),[.03+i*.03,.94-i*.0148,-.625+i*.0022,-.155])
    // Passenger side: a glovebox lid, a badge and a vent at the end.
    k.add(black,pull([[-.86,.80],[-.86,.985],[-.655,.985],[-.636,.965],[-.628,.875],[-.65,.80]],.177,w,{radius:.012,edge:.005}))
    k.add(dark,box(.522,.0028,.004),[.438,.876,-.627]);k.add(dark,frame(.36,.082,.002,.002,.006),[.385,.925,-.632,-.09])
    k.add(satin,knob(.013,.014,20),[.262,.927,-.633,-.09]);put(prints,.088,.0225,printed.badge,[.385,.93,-.6245,-.09]);k.add(chrome,frame(.092,.026,.002,.003,.002),[.385,.93,-.628,-.09])
    k.vent(.098,.056,6,[.632,.925,-.632,-.09],{...vent,upright:false})
    k.vent(.09,.056,6,[-.642,.925,-.632,-.09],{...vent,upright:false})
    // Below: knee roll, open shelf with its chrome lip, and the console.
    k.add(black,pull([[-.96,.86],[-.64,.86],[-.615,.835],[-.64,.77],[-.70,.735],[-.96,.70]],-w,.172,{radius:.022}))
    k.add(black,pull([[-.96,.80],[-.66,.80],[-.655,.79],[-.68,.725],[-.96,.70]],.17,w,{radius:.016}))
    for(let i=0;i<9;i++)for(let j=0;j<4;j++)k.add(dark,box(.006,.006,.003),[.60+i*.0095,.752+j*.011,-.664-j*-.003,.35])
    k.add(steel,pipe([[.18,.70,-.64],[.44,.70,-.63],[w-.01,.70,-.64]],.007,8))
    k.add(black,pull([[-.96,.76],[-.655,.76],[-.62,.745],[-.60,.60],[-.50,.53],[-.42,.52],[-.42,.40],[-.96,.40]],-.108,.128,{radius:.012,edge:.006}))
    const lean=-.14
    k.add(satin,frame(.196,.078,.006,.009,.008),[.01,.716,-.612,lean]);k.add(dark,box(.185,.068,.002),[.01,.716,-.611,lean])
    put(prints,.056,.056,printed.clock,[.01,.717,-.603,lean]);k.add(chrome,ring(.029,.0022,8,36),[.01,.717,-.603,lean])
    for(const s of [-1,1]){button(k,.032,.020,[.01+s*.065,.736,-.608,lean]);k.add(satin,knob(.0125,.016,18),[.01+s*.065,.702,-.612,lean]);k.add(chrome,ring(.0135,.0014,6,22),[.01+s*.065,.702,-.608,lean])}
    k.add(satin,frame(.196,.062,.006,.010,.005),[.01,.638,-.604,lean]);put(prints,.186,.053,printed.radio,[.01,.638,-.598,lean])
    for(let i=0;i<4;i++)button(k,.030,.021,[-.050+i*.041,.532,-.455,-1.2])
    column(k,[-.34,.908,-.415],-.50,black,[[-1,.02],[-1,-.018],[1,.012]])
    pedals(k,this.tub,-.36)
    levers(k,this.tub,{x:.01,z:-.40,top:.70,lean:.10})
    doorFittings(k,this.tub,{pull:[.77,.08,.30],handle:[.66,-.02],winder:[.80,-.30],pocket:true,z:-.2})
    // Pleats across the door cards.
    for(let i=0;i<6;i++)k.pair(satin,pipe([[.6885+i*.0011,.90-i*.05,-.74],[.6885+i*.0011,.90-i*.05,-.2],[.6885+i*.0011,.90-i*.05,.6]],.0028,5))
    header(k,this.tub,.66,1.352,-.640)
    visors(k,this.tub,[0x8f897c,.85,0,.8])
  },
  spokes(k){
    // A slim cross of four spokes with large openings and the oval badge.
    const skin:Finish=[0x343331,.5,0,.9]
    rimOf(k,{rim:.192,tube:.0148,grip:skin})
    k.add(skin,star([[0,.25],[.40,.24],[.94,.33],[1,-.02],[.60,-.20],[.76,-.66],[.50,-.87],[.24,-.47],[0,-.41]],.192,{lift:.024,dish:-.004,depth:.024,round:.013,soft:3}))
    k.add(satin,knob(.028,.004,34,.98).scale(1.2,.70,1),[0,.004,.0232]);k.add(chrome,ring(.0285,.0019,8,44).scale(1.2,.70,1),[0,.004,.0258])
    // The boat under its sail.
    k.add(chrome,pipe([[-.017,.001,.0278],[-.006,-.005,.0282],[.010,-.004,.0282],[.018,.004,.0278]],.0015,6))
    k.add(chrome,pipe([[-.004,-.003,.0282],[-.001,.010,.0286],[.009,.012,.0284],[.006,.001,.0284]],.0013,6))
  }
}

const flame:Finish=[0xffffff,.96,0,.05,1]
const samara:Cabin={
  style:'samara',cloth:'flame',
  wheel:{at:[-.33,.797,-.315],tilt:-.46,rim:.182,tube:.0142},
  face:{at:[-.33,.835,-.575],w:.318,h:.119,tilt:-.16},
  tub:(()=>{
    const openings:Openings={screen:[.875,-.80,1.235,-.30],screenHalf:[.6,.52],rear:[.90,1.76,1.22,1.27],rearHalf:[.55,.5],side:[.62,.86,.54,1.215],sideZ:[-.60,-.20,1.5,1.12],post:[.2,.27],roof:1.285}
    return {openings,floor:.27,tunnel:.06,firewall:-.86,rear:.86,belt:.85,doorTop:.575,doorLow:.62,outer:.62,
      door:black,insert:[0x373739,.9,0,.6],sill:satin,carpet:[0x2c2c2d,.97,0,.9],ceiling:[0xa9a8a2,.92,0,.35],pillar:[0x39393a,.72,0,.6],pillarSpan:.9,rail:[0xa09f99,.9,0,.4],roof:roofline(1.252,openings,.045),
      seat:{x:.31,z:.02,y:.475,width:.46,back:.52,head:true,cloth:flame,side:[0x38383a,.92,0,.5],rear:.80}}
  })(),
  trim(k,prints){
    const w=.592
    // The high panel: a tall block for the driver that steps down at the right.
    around(k,black,[[-.86,.80],[-.85,.868],[-.70,.872],[-.56,.848],[-.535,.825],[-.55,.74],[-.62,.72]],[-w,-0.55,-0.108,w],-0.74,{radius:.022,bend:(x,y,z)=>[x,y-.008*(x/w)**2*(y>.82?1:0),z-.02*(x/w)**4]})
    for(const s of [-1,1])for(let i=0;i<9;i++)k.add(dark,box(.036,.004,.012),[s*(.09+i*.05),.8705-.008*((.09+i*.05)/w)**2,-.755])
    binnacle(k,black,{x0:-.56,x1:-.098,top:[-.505,.912],low:[-.462,.766],back:-.74,wall:.05,hood:.02,over:.012})
    // Ribbed cheeks with a switch each, turned towards the driver.
    for(const s of [-1,1]){
      const x=-.33+s*.186
      k.add(black,sheetOf((u,v)=>[-.33+s*mix(.162,.21,v),mix(.774,.905,u),mix(-.572,-.478,v)-mix(0,.03,u)*v],8,6))
      for(let i=0;i<5;i++)for(const y of [.792,.872])k.add(satin,box(.034,.0032,.006),[x,y+i*.0062-.012,-.512-(y-.79)*.33,-.2,-s*.95])
      button(k,.024,.034,[x,.838,-.524,-.2,-s*.95]);put(prints,.015,.018,[printed.switches[0]+(s<0?47:0),452,45,60],[x-s*.0118,.8395,-.5155,-.2,-s*.95])
    }
    k.add(satin,frame(.336,.136,.010,.010,.010),[-.33,.836,-.571,-.16])
    // The centre stack leans towards the driver: radio, vents, heater, lighter.
    const stack:Point[]=[[-.80,.72],[-.80,.905],[-.57,.905],[-.525,.885],[-.482,.66],[-.52,.60],[-.80,.58]]
    k.add(black,pull(stack,-.092,.168,{radius:.014,edge:.007}))
    const lean=slope([-.525,.885],[-.482,.66]),on=(y:number,out=0):number=>mix(-.525,-.482,(.885-y)/.225)+out
    k.add(satin,frame(.196,.060,.006,.009,.005),[.038,.852,on(.852,-.002),lean]);put(prints,.186,.052,printed.radio,[.038,.852,on(.852,.004),lean])
    const vent={frame:satin,slat:[0x262628,.55,0,0] as Finish}
    for(const s of [-1,1])k.vent(.105,.052,6,[.038+s*.056,.788,on(.788),lean],{...vent,upright:false})
    k.add(satin,frame(.196,.050,.005,.008,.005),[.038,.724,on(.724,-.002),lean]);put(prints,.186,.043,printed.heater,[.038,.724,on(.724,.004),lean])
    for(let i=0;i<3;i++)k.add(satin,pad(.012,.009,.018,.003,.012),[.0+i*.034,.7335-i*.0118,on(.7335-i*.0118,.010),lean])
    k.add(dark,box(.17,.028,.003),[.038,.678,on(.678,.001),lean]);k.add(satin,frame(.18,.036,.004,.007,.004),[.038,.678,on(.678),lean])
    // Low shelf in front of the passenger with a lip, lid and speaker grille.
    k.add(black,pull([[-.80,.60],[-.80,.80],[-.60,.80],[-.55,.79],[-.532,.765],[-.525,.70],[-.565,.61]],.17,w,{radius:.016,edge:.005}))
    k.add(satin,pull([[-.60,.842],[-.60,.852],[-.545,.846],[-.536,.836],[-.545,.832]],.19,w-.01,{radius:.004}))
    k.add(dark,frame(.30,.088,.0022,.002,.008),[.345,.722,-.525,.05]);k.add(satin,frame(.07,.03,.004,.008,.004),[.29,.735,-.524,.05])
    for(let i=0;i<11;i++)for(let j=0;j<8;j++)k.add(dark,box(.0055,.0055,.003),[.51+i*.0072,.70+j*.0088,-.527+(j<2?-.004:0),.05])
    k.vent(.078,.044,6,[.545,.81,-.543,-.24],{...vent,upright:false})
    k.vent(.052,.074,5,[-.572,.80,-.532,-.24,.15],{...vent,upright:false})
    // Knee side: row of blank switches and the dial for the lamps.
    k.add(black,pull([[-.82,.75],[-.52,.75],[-.496,.735],[-.505,.655],[-.55,.59],[-.82,.56]],-w,-.094,{radius:.016,edge:.004}))
    for(let i=0;i<2;i++)button(k,.028,.034,[-.56+i*.038,.705,-.499,.1])
    k.add(satin,knob(.019,.018,26),[-.478,.705,-.502,.1]);k.add(steel,box(.003,.018,.002),[-.478,.706,-.483,.1,0,.8])
    column(k,[-.33,.797,-.315],-.46,black)
    pedals(k,this.tub,-.33)
    k.add(black,pull([[-.62,.36],[-.52,.60],[-.49,.60],[-.40,.40],[-.38,.30],[-.62,.30]],-.07,.146,{radius:.014,edge:.006}))
    levers(k,this.tub,{z:-.25,top:.58,lean:.10})
    doorFittings(k,this.tub,{pull:[.69,.06,.30],handle:[.775,-.18],winder:[.62,-.22],pocket:true,z:-.12})
    k.pair([0x383839,.8,0,.9],plate(.74,.17,.008,.02).rotateY(-Math.PI/2).translate(.590,.70,-.02))
    header(k,this.tub,.54,1.213,-.332)
    visors(k,this.tub,[0x77777a,.85,0,.7])
  },
  spokes(k){
    // Two wide low spokes under a broad rectangular horn pad.
    rimOf(k,{rim:.182,tube:.0142,grip:black})
    k.add(black,star([[0,.24],[.50,.24],[.60,.02],[.985,-.13],[.82,-.57],[.52,-.40],[0,-.38]],.182,{lift:.012,dish:-.004,depth:.024,round:.010}))
    k.add(black,pad(.186,.098,.036,.013,.02,p=>{p.x*=1+.12*smoothLow(p.y);p.z+=.004*(1-(p.x/.09)**2)}),[0,.0,.011])
    k.add(steel,box(.150,.0014,.002),[0,-.022,.0315]);k.add(steel,box(.150,.0014,.002),[0,-.006,.0325])
    k.add(chrome,plate(.040,.0085,.002,.002),[0,-.0142,.0320])
  }
}
const smoothLow=(y:number)=>T.MathUtils.smoothstep(-y,-.05,.05)

const mauve:Finish=[0xffffff,.96,0,.05,1],grey:Finish=[0x47494b,.7,0,.75],greyDark:Finish=[0x393b3e,.68,0,.75]
const nexia:Cabin={
  style:'nexia',cloth:'thread',
  wheel:{at:[-.33,.805,-.345],tilt:-.44,rim:.184,tube:.0152},
  face:{at:[-.33,.858,-.625],w:.305,h:.114,tilt:-.18},
  tub:(()=>{
    const openings:Openings={screen:[.905,-.93,1.265,-.30],screenHalf:[.64,.5],rear:[1.0,1.45,1.25,1.05],rearHalf:[.55,.48],side:[.755,.865,.575,1.23],sideZ:[-.60,-.20,1.12,.95],post:[.17,.25],roof:1.30}
    return {openings,floor:.285,tunnel:.12,firewall:-.912,rear:.84,belt:.855,doorTop:.68,doorLow:.70,outer:.755,
      door:greyDark,insert:grey,sill:greyDark,carpet:[0x2e2e30,.97,0,.9],ceiling:[0xb1b0ab,.94,0,.3],pillar:[0x9d9c97,.8,0,.5],rail:[0xa5a49f,.85,0,.4],pillarSpan:.97,pillarIn:.03,roof:roofline(1.285,openings,.055),
      seat:{x:.33,z:.0,y:.48,width:.48,back:.54,head:true,cloth:mauve,side:[0x4a4a4e,.94,0,.5],rear:.82}}
  })(),
  trim(k,prints){
    const w=.70
    around(k,grey,[[-.93,.83],[-.925,.898],[-.76,.905],[-.60,.882],[-.572,.858],[-.60,.80],[-.70,.78]],[-w,-0.535,-0.125,w],-0.78,{radius:.028,bend:(x,y,z)=>[x,y-.014*(x/w)**2*(y>.85?1:0),z-.035*(x/w)**4]})
    binnacle(k,grey,{x0:-.545,x1:-.115,top:[-.535,.945],low:[-.50,.79],back:-.78,wall:.052,hood:.022,over:.018})
    k.add(satin,frame(.326,.134,.012,.012,.02),[-.33,.860,-.620,-.18])
    // Pods of buttons on both cheeks.
    for(const s of [-1,1])for(let i=0;i<3;i++){
      const y=.915-i*.037,z=-.520+i*.0085
      k.add(satin,pad(.046,.030,.014,.012,.014),[-.33+s*.189,y,z,-.2,-s*.25]);put(prints,.015,.015,[printed.switches[0]+((i+(s>0?1:0))%4)*47,452,45,60],[-.33+s*.189-s*.002,y+.001,z+.0085,-.2,-s*.25])
    }
    // Fascia under the pad: twin vents, a tray with a lip, a vent at each end.
    around(k,greyDark,[[-.90,.74],[-.90,.85],[-.61,.85],[-.592,.835],[-.585,.755],[-.62,.735]],[-w,-0.535,-0.125,w],-0.78,{radius:.01,edge:.003,bend:(x,y,z)=>[x,y,z-.035*(x/w)**4]})
    const vent={frame:satin,slat:[0x262728,.55,0,0] as Finish}
    for(const s of [-1,1])k.vent(.122,.066,8,[.022+s*.064,.797,-.584,-.09],{...vent,upright:false,bars:5})
    k.vent(.090,.062,8,[.606,.797,-.602,-.09,-.12],{...vent,upright:false,bars:4});k.vent(.090,.062,8,[-.606,.797,-.602,-.09,.12],{...vent,upright:false,bars:4})
    k.add(dark,box(.33,.052,.004),[.345,.802,-.5865,-.09]);k.add(greyDark,frame(.35,.070,.010,.012,.02),[.345,.800,-.5915,-.09])
    k.add(grey,pull([[-.60,.758],[-.60,.772],[-.565,.776],[-.553,.768],[-.565,.755]],.165,.53,{radius:.005}))
    k.add(satin,pad(.10,.028,.05,.012,.02),[.17,.912,-.70,.1])
    // Three round heater knobs over the radio, the console runs to the lever.
    k.add(grey,pull([[-.90,.75],[-.585,.75],[-.572,.735],[-.545,.50],[-.42,.40],[-.38,.30],[-.90,.30]],-.112,.156,{radius:.014,edge:.007}))
    const lean=slope([-.572,.735],[-.545,.50]),on=(y:number,out=0)=>mix(-.572,-.545,(.735-y)/.235)+out
    k.add(satin,plate(.228,.066,.005,.008),[.022,.700,on(.700,-.001),lean])
    for(const x of [-.052,.022,.096]){k.add(black,knob(.0225,.018,30),[x,.698,on(.698,.004),lean]);k.add([0xe6e2d6,.5,0,0],box(.0025,.012,.001),[x+.004,.706,on(.706,.0225),lean,0,-.4])}
    for(const [i,c] of [0x2f62b8,0x5d6fa8,0xa85a52,0xc23a24].entries())k.add([c,.6,0,0],box(.0055,.0022,.001),[.078+i*.0115,.7265+(i%3?0:-.002),on(.727,.0045),lean])
    k.add(satin,frame(.196,.062,.006,.010,.006),[.022,.624,on(.624,-.002),lean]);put(prints,.186,.053,printed.radio,[.022,.624,on(.624,.004),lean])
    k.add(dark,box(.186,.05,.004),[.022,.558,on(.558,.0),lean]);k.add(greyDark,frame(.196,.060,.006,.008,.006),[.022,.558,on(.558),lean])
    k.add(greyDark,pull([[-.86,.745],[-.60,.745],[-.575,.725],[-.60,.62],[-.66,.57],[-.86,.55]],.158,w,{radius:.022,edge:.005,bend:(x,y,z)=>[x,y,z-.03*(x/w)**4]}))
    k.add(dark,frame(.40,.108,.0022,.002,.012),[.405,.685,-.590,.22]);k.add(satin,frame(.066,.034,.004,.009,.005),[.405,.700,-.584,.22])
    k.add(greyDark,pull([[-.86,.745],[-.60,.745],[-.575,.725],[-.60,.62],[-.66,.57],[-.86,.55]],-w,-.114,{radius:.022,edge:.005,bend:(x,y,z)=>[x,y,z-.03*(x/w)**4]}))
    column(k,[-.33,.805,-.345],-.44,greyDark)
    pedals(k,this.tub,-.34)
    levers(k,this.tub,{x:.022,z:-.30,top:.60,lean:.09})
    doorFittings(k,this.tub,{pull:[.70,.06,.34],handle:[.78,-.20],winder:[.60,-.22],speaker:true,pocket:true,z:-.05})
    header(k,this.tub,.53,1.243,-.33)
    visors(k,this.tub,[0xa3a29c,.88,0,.6])
    // Black sail behind the door mirror.
    k.pair(satin,sheetOf((u,v)=>{const y=mix(.845,.852+.15*u,v);return [.742-.49*(y-.865)-.008*Math.sin(u*Math.PI),y,mix(-.62,-.44,u)]},6,5))
    k.pair(mauve,plate(.62,.13,.008,.03).rotateY(-Math.PI/2).translate(.685,.765,.12))
  },
  spokes(k){
    // A broad shield that flows into three spokes, its round badge a shell.
    rimOf(k,{rim:.184,tube:.0152,grip:greyDark})
    k.add(greyDark,star([[0,.33],[.46,.33],[.66,.23],[.975,.22],[.97,-.22],[.62,-.30],[.36,-.62],[.23,-.78],[.21,-.98],[0,-1]],.184,{lift:.018,dish:-.004,depth:.026,round:.012,soft:3}))
    k.add(grey,star([[0,.42],[.40,.40],[.56,.27],[.57,.05],[.44,-.26],[.22,-.50],[0,-.56]],.184,{lift:.036,dish:-.012,depth:.018,round:.012,soft:4}))
    k.add(chrome,ring(.0195,.0016,8,36),[0,.012,.0355])
    for(const q of [-1,0,1])k.add(chrome,pipe([[q*.0045,.003,.0362],[q*.009,.012,.0365],[q*.0105,.020,.036]],.0017,6))
    k.add(chrome,pipe([[-.013,.011,.0362],[-.006,.003,.0362],[.006,.003,.0362],[.013,.011,.0362]],.0015,6))
  }
}

const tan:Finish=[0xffffff,.5,0,.55,1],tanPlain:Finish=[0xa47c52,.5,0,.8]
const zaz:Cabin={
  style:'zaz',cloth:'pleat',
  wheel:{at:[-.33,.80,-.335],tilt:-.62,rim:.196,tube:.0098},
  face:{at:[-.33,.836,-.592],w:.318,h:.119,tilt:-.26},
  tub:(()=>{
    const openings:Openings={screen:[.865,-.84,1.235,-.535],screenHalf:[.56,.52],rear:[.875,1.075,1.225,.875],rearHalf:[.53,.48],side:[.67,.885,.595,1.215],sideZ:[-.62,-.40,.86,.72],post:[.08,.19],roof:1.365}
    return {openings,floor:.44,tunnel:.0,firewall:-.86,rear:.66,belt:.85,doorTop:.655,doorLow:.675,outer:.67,
      door:tanPlain,insert:tanPlain,sill:[0x2469a5,.35,.0,0],carpet:rubber,ceiling:[0xc9c2b0,.85,0,.45],rail:[0xc2bba9,.85,0,.45],roof:roofline(1.35,openings,.03),
      seat:{x:.33,z:.02,y:.56,width:.48,back:.52,head:false,cloth:tan,side:tanPlain,rear:.58}}
  })(),
  trim(k,prints){
    const w=.65
    around(k,black,[[-.86,.80],[-.85,.862],[-.70,.872],[-.585,.862],[-.545,.835],[-.53,.735],[-.56,.715],[-.70,.72]],[-w,-0.51,-0.15,w],-0.72,{radius:.026,bend:(x,y,z)=>[x,y-.012*(x/w)**2*(y>.83?1:0),z-.025*(x/w)**4]})
    binnacle(k,black,{x0:-.52,x1:-.14,top:[-.535,.905],low:[-.488,.762],back:-.72,wall:.024,hood:.020,over:.004})
    k.add(steel,frame(.330,.128,.0022,.008,.02),[-.33,.837,-.588,-.26])
    // Raised rims of the two round dials and of the square one between.
    for(const s of [-1,1])k.add(satin,ring(.0385,.0052,10,40),[-.33+s*.1112,.8362+.0204,-.583-.005,-.26])
    k.add(satin,frame(.134,.102,.006,.012,.010),[-.33,.838,-.592,-.26])
    const lean=slope([-.545,.835],[-.53,.735]),on=(y:number,out=0)=>mix(-.545,-.53,(.835-y)/.1)+out
    // Clock, ashtray and the long lid of the glovebox.
    put(prints,.058,.058,printed.clock,[-.092,.786,on(.786,.009),lean]);k.add(chrome,ring(.0295,.003,10,40),[-.092,.786,on(.786,.008),lean])
    k.add(black,plate(.142,.066,.006,.004),[.036,.788,on(.788,-.001),lean]);k.add(steel,frame(.102,.034,.002,.004,.002),[.036,.790,on(.79,.005),lean]);k.add(steel,frame(.086,.020,.0014,.004,.002),[.036,.790,on(.79,.005),lean])
    k.add(black,plate(.330,.074,.008,.006),[.292,.785,on(.785,-.001),lean]);k.add(dark,frame(.336,.080,.002,.003,.007),[.292,.785,on(.785),lean])
    k.add(satin,pad(.094,.021,.010,.004,.02),[.262,.792,on(.79,.010),lean]);k.add(steel,frame(.104,.030,.002,.010,.003),[.262,.792,on(.79,.002),lean])
    k.add(black,plate(.142,.074,.008,.012),[.545,.785,on(.785,-.006),lean])
    // Painted body shows under the dash, the wireless hangs below it.
    const paint:Finish=[0x2469a5,.32,.0,0]
    k.add(paint,pull([[-.84,.60],[-.84,.72],[-.60,.72],[-.585,.705],[-.60,.64]],-w,w,{radius:.014}))
    k.add(satin,pad(.206,.072,.13,.01,.04),[.050,.672,-.556,-.12]);k.add(steel,frame(.196,.060,.0022,.010,.004),[.050,.672,-.492,-.12]);put(prints,.188,.054,printed.radio,[.050,.672,-.4825,-.12])
    for(const s of [-1,1])k.add(satin,knob(.0095,.016,18),[.050+s*.076,.672,-.483,-.12])
    // Pull knobs with chrome collars, the red one warns of danger.
    for(const [x,y,c] of [[-.602,.775,0xa3180f],[-.505,.712,0x121213],[-.455,.705,0x121213],[-.17,.712,0x121213]] as const){
      k.add(chrome,knob(.012,.006,20),[x,y,on(y,0),lean]);k.add([c,.35,0,0],knob(.0125,.030,22,.94),[x,y,on(y,.006),lean])
    }
    for(const s of [-1,1]){k.add(black,frame(.06,.05,.006,.008,.01),[s*.60,.835,-.572-.02,-.5]);k.add(dark,box(.05,.04,.002),[s*.60,.835,-.590,-.5])}
    column(k,[-.33,.80,-.335],-.62,satin,[[-1,.035],[1,.05]])
    pedals(k,this.tub,-.33)
    levers(k,this.tub,{x:0,z:-.22,top:.665,lean:.05})
    k.add(rubber,pad(.17,.022,.30,.008),[.0,.452,-.13]);k.add(dark,pad(.13,.006,.11,.003),[0,.4655,-.10])
    doorFittings(k,this.tub,{pull:[.735,.06,.22],handle:[.795,-.28],winder:[.66,-.26],metal:chrome})
    for(let i=0;i<6;i++)k.pair([0x7f5c38,.6,0,.4],pipe([[.6545+i*.0016,.775-i*.0145,-.60],[.6545+i*.0016,.775-i*.0145,0],[.6545+i*.0016,.775-i*.0145,.6]],.0022,5))
    header(k,this.tub,.55,1.220,-.492)
    visors(k,this.tub,[0x9c9484,.8,0,.8])
  },
  spokes(k){
    // Thin black rim, two flat spokes swept down, a ribbed hub with a cream cap.
    const gloss:Finish=[0x232324,.2,0,0]
    rimOf(k,{rim:.196,tube:.0098,grip:gloss})
    for(const s of [-1,1])k.add(gloss,sheetOf((u,v)=>{
      const q=(v-.5)*2,r=mix(.03,.192,u),a=-.42,half=mix(.014,.009,u)
      return [s*Math.cos(a)*r-s*Math.sin(a)*q*half,Math.sin(a)*r+Math.cos(a)*q*half,mix(.012,.0,u)+.006*(1-q*q)]
    },8,6))
    // Bright metal hub, a ribbed collar and a small lens.
    k.add(gloss,new T.CylinderGeometry(.036,.046,.05,36).rotateX(Math.PI/2),[0,0,-.022])
    k.add(chrome,new T.CylinderGeometry(.031,.035,.018,36).rotateX(Math.PI/2),[0,0,.010])
    for(let i=0;i<3;i++)k.add(gloss,ring(.0275-i*.003,.0018,8,40),[0,0,.019+i*.0012])
    k.add([0xb9b089,.18,0,0],knob(.0165,.007,30,.9),[0,0,.018]);k.add(chrome,ring(.0168,.0013,8,32),[0,0,.021])
  }
}

const scale:Finish=[0xffffff,.92,0,.1,1],green:Finish=[0x42685a,.45,0,.6],cream:Finish=[0xcdbd8c,.35,0,0],enamel:Finish=[0xd6ab2a,.13,.0,0]
const metal:Cabin={
  style:'metal',cloth:'scale',
  wheel:{at:[-.33,.862,-.345],tilt:-.62,rim:.200,tube:.0112},
  face:{at:[-.33,.925,-.565],w:.232,h:.087,tilt:-.36},
  tub:(()=>{
    const openings:Openings={screen:[1.0,-.815,1.325,-.61],screenHalf:[.55,.47],rear:[1.03,1.16,1.31,.93],rearHalf:[.45,.38],side:[.635,.945,.575,1.24],sideZ:[-.58,-.36,.82,.62],post:[.08,.22],roof:1.445}
    return {openings,floor:.335,tunnel:.075,firewall:-.80,rear:.60,belt:.915,doorTop:.615,doorLow:.625,outer:.64,
      door:green,insert:scale,sill:enamel,carpet:rubber,ceiling:[0xcfc6b0,.88,0,.4],roof:roofline(1.428,openings,.06),
      seat:{x:.31,z:.02,y:.56,width:.45,back:.50,head:false,cloth:scale,side:green,rear:.56}}
  })(),
  trim(k,prints){
    const w=.60
    // One pressed sheet of painted steel that rolls towards the driver.
    k.add(enamel,pull([[-.80,.79],[-.805,.955],[-.70,.965],[-.60,.935],[-.545,.875],[-.525,.80],[-.535,.755],[-.56,.735],[-.585,.745],[-.60,.79]],-w,w,{radius:.045,edge:.002,step:.05,bend:(x,y,z)=>[x,y-.02*(x/w)**2*(y>.85?1:0),z-.05*Math.abs(x/w)**3]}))
    // Cream pod: rounded shell round the dials.
    const at:Placed=[-.33,.925,-.572,-.36]
    k.add(cream,pad(.286,.128,.10,.030,.03,p=>{const s=T.MathUtils.smoothstep(-p.y,-.02,.064);p.x*=1-.14*s}),[-.33,.908,-.622,-.36])
    k.add(cream,frame(.268,.110,.018,.012,.026),at)
    // Tumblers, lamps, the starter and the ignition lock.
    const spot=(x:number,y:number):Placed=>[x,y,-.545+(.875-y)*.24-.05*Math.abs(x/w)**3,-.26]
    for(const x of [-.075,-.005,.065]){k.add(chrome,knob(.0095,.005,16),spot(x,.858));k.add(cream,new T.CylinderGeometry(.0042,.0032,.030,12).rotateX(1.15).translate(0,.004,.016),spot(x,.858))}
    for(const [x,c] of [[-.125,0xa3180f],[.16,0xa3180f],[.345,0x0f7a45]] as const){k.add(chrome,ring(.0088,.002,8,22),spot(x,.80));k.add([c,.2,0,0],knob(.0085,.007,18),spot(x,.80))}
    for(const x of [-.57,.25]){k.add(chrome,knob(.0135,.004,20),spot(x,.80));k.add(cream,knob(.0125,.024,20,.96),spot(x,.80))}
    k.add(chrome,knob(.016,.010,22),spot(.02,.79));k.add(steel,plate(.020,.026,.003,.007),[.02,.768,-.505,0,1.2])
    k.add(chrome,frame(.16,.016,.002,.004,.003),spot(.40,.90));k.add([0x353535,.5,0,0],box(.15,.007,.003),spot(.40,.90))
    // Open tray and the warm-air hoses below.
    k.add(enamel,pull([[-.79,.596],[-.79,.612],[-.615,.612],[-.602,.640],[-.588,.648],[-.574,.638],[-.574,.608],[-.592,.592]],-.12,w-.02,{radius:.012,edge:.005}))
    for(const s of [-1,1])for(let i=0;i<16;i++){
      const t=i/15,x=-.33+s*mix(.09,.25,t),y=mix(.72,.46,t),z=mix(-.66,-.70,t)
      k.add([0x2e2a27,.95,0,.8],new T.TorusGeometry(.029,.0095,6,16).rotateX(Math.PI/2),[x,y,z,0,0,s*.55])
    }
    column(k,[-.33,.862,-.345],-.62,cream,[[-1,.02]])
    pedals(k,this.tub,-.31)
    levers(k,this.tub,{x:0,z:-.26,top:.66,lean:.06,ball:cream})
    doorFittings(k,this.tub,{pull:[.77,.02,.17],handle:[.85,-.30],winder:[.66,-.24],metal:chrome})
    // Upper half of the cards in seat fabric.
    k.pair(scale,plate(.88,.165,.006,.02).rotateY(-Math.PI/2).translate(.612,.80,.02))
    visors(k,this.tub,[0x9d9484,.85,0,.7])
  },
  spokes(k){
    const ivory:Finish=[0xc4b07a,.28,0,0]
    rimOf(k,{rim:.200,tube:.0112,grip:ivory})
    for(const s of [-1,1]){
      k.add(ivory,new T.CylinderGeometry(.0098,.0138,.128,16).rotateZ(-s*Math.PI/2),[s*.128,0,-.006])
      for(let i=0;i<3;i++)k.add(chrome,new T.TorusGeometry(.0148,.0028,8,20).rotateY(Math.PI/2),[s*(.056+i*.0062),0,-.006])
    }
    k.add(ivory,new T.CylinderGeometry(.044,.050,.075,36).rotateX(Math.PI/2),[0,0,-.022])
    k.add(chrome,ring(.0405,.0042,12,44),[0,0,.016]);k.add(satin,ring(.0355,.0022,8,40),[0,0,.019])
    k.add([0xd2c693,.22,0,0],knob(.034,.012,36,.96),[0,0,.016])
  }
}

const moulded:Finish=[0x3d3f43,.66,0,.45],panelGrey:Finish=[0x34363a,.6,0,.6],soft:Finish=[0x56575a,.72,0,.5],tricot:Finish=[0x7d7a76,.97,0,0],mosaic:Finish=[0xffffff,.96,0,.05,1]
// The dashboard of the Lanos is one sculpted sheet. Its edge towards the
// driver is a single line: a hood over the dials that sweeps down past the
// vents into the ledge before the passenger.
export const flow=(points:readonly Point[])=>{
  const c=new T.CatmullRomCurve3(points.map(([x,y])=>new T.Vector3(x,y,0)),false,'centripetal').getPoints(120)
  return (x:number)=>{
    let i=1
    while(i<c.length-1&&c[i].x<x)i++
    return mix(c[i-1].y,c[i].y,T.MathUtils.clamp((x-c[i-1].x)/(c[i].x-c[i-1].x||1),0,1))
  }
}
const brow=flow([[-.73,.885],[-.64,.915],[-.53,.962],[-.44,.982],[-.34,.987],[-.22,.976],[-.10,.950],[.00,.924],[.08,.893],[.13,.860],[.17,.822],[.24,.806],[.38,.803],[.50,.806],[.565,.838],[.61,.872],[.66,.880],[.73,.860]])
const edge=(x:number)=>-.505-.035*T.MathUtils.smoothstep(-x,-.16,.02)-.045*Math.abs(x/.72)**5
const stackLean=-.085,stackAt=(y:number,out=0)=>-.552+(.93-y)*.1+out
const lanos:Cabin={
  style:'lanos',cloth:'mosaic',
  wheel:{at:[-.35,.858,-.345],tilt:-.46,rim:.187,tube:.0150},
  face:{at:[-.35,.872,-.650],w:.360,h:.135,tilt:-.22},
  tub:(()=>{
    const openings:Openings={screen:[.974,-.90,1.370,-.186],screenHalf:[.655,.53],rear:[1.069,1.62,1.349,1.146],rearHalf:[.55,.50],side:[.768,.945,.600,1.325],sideZ:[-.46,-.04,1.10,.86],post:[.235,.35],roof:1.425}
    return {openings,floor:.332,tunnel:.075,firewall:-.90,rear:.90,belt:.935,doorTop:.705,doorLow:.715,outer:.765,
      door:soft,insert:tricot,sill:moulded,carpet:[0x3a3a3b,.97,0,.9],ceiling:[0xb4b2ab,.92,0,.35],pillar:[0x82817d,.85,0,.12],roof:roofline(1.402,openings,.06),
      seat:{x:.35,z:.03,y:.545,width:.50,back:.56,head:true,cloth:mosaic,side:tricot,rear:.85}}
  })(),
  trim(k,prints){
    const w=.722
    // Sheet from the glass to that edge. The hollow lies before the passenger.
    const top=(x:number,t:number):P3=>{
      const z=mix(-.885,edge(x),t),a=.948-.016*(x/w)**2,s=T.MathUtils.smoothstep(t,.05,1)
      const hollow=.030*Math.exp(-(((x-.36)/.155)**4))*Math.sin(Math.PI*T.MathUtils.clamp((t-.12)/.72,0,1))**2
      return [x,mix(a,brow(x),s)-hollow-.010*Math.max(0,t-.9)*10*(t-.9)*10,z]
    }
    const span=(u:number)=>mix(-w,w,u)
    k.add(moulded,sheetOf((u,v)=>top(span(u),1-v),80,18))
    // Rolled lip of the hood, and the dark throat behind it.
    const lip=(u:number,v:number,a:number,b:number):P3=>{
      const x=mix(a,b,u),[,y,z]=top(x,1),q=(1-v)*Math.PI*.8
      return [x,y-.009*(1-Math.cos(q)),z+.007*Math.sin(q)]
    }
    k.add(moulded,sheetOf((u,v)=>lip(u,v,-w,.17),72,5))
    k.add(satin,sheetOf((u,v)=>{const x=mix(-.60,.125,u),[,y,z]=top(x,1);return [x,y-.017+.010*v,mix(z+.002,-.70,v)]},40,4))
    // The passenger's side goes on down over a ledge, round the glovebox.
    const down:readonly Point[]=[[0,0],[.006,-.010],[.004,-.024],[-.018,-.044],[-.036,-.062],[-.045,-.10],[-.056,-.17],[-.066,-.205],[-.090,-.226],[-.20,-.236]]
    const face=new T.CatmullRomCurve3(down.map(([z,y])=>new T.Vector3(0,y,z)),false,'centripetal'),at=new T.Vector3()
    const right=(x:number,t:number):P3=>{
      const [,y,z]=top(x,1);face.getPoint(t,at)
      const low=brow(.38)-.25,tall=(y-low)/.25,round=.028*(1-T.MathUtils.smoothstep(x,.146,.172))
      return [x,y+at.y*tall,z+at.z-round]
    }
    k.add(moulded,sheetOf((u,v)=>right(mix(.146,w,u),1-v),44,24))
    // Its flank that closes against the middle console.
    k.add(moulded,sheetOf((u,v)=>{const [x,y,z]=right(.146,1-v);return [x,y,mix(z,-.74,1-u)]},3,20))
    const lid=(y:number)=>{for(let t=.2;t<.95;t+=.01){const p=right(.40,t);if(p[1]<=y)return p[2]}return -.56}
    const lidTilt=-Math.atan2(lid(.60)-lid(.71),.11)
    k.add(dark,frame(.425,.128,.0026,.003,.034),[.418,.657,lid(.657)-.001,lidTilt])
    k.add(satin,frame(.070,.040,.005,.007,.006),[.418,.672,lid(.672)-.001,lidTilt]);k.add(moulded,pad(.056,.020,.010,.004,.014),[.418,.664,lid(.664)+.002,lidTilt])
    // Vent on the raised end of the ledge, slots for the side glass over it.
    const vent={frame:satin,slat:[0x232426,.55,0,0] as Finish,upright:false,bars:1}
    const end=right(.650,.12)
    k.add(satin,plate(.086,.094,.012,.014),[.655,.796,end[2]-.014,-.16,.17]);k.vent(.074,.056,6,[.655,.784,end[2]-.001,-.16,.17],vent)
    for(let i=0;i<6;i++)k.add(dark,box(.004,.018,.003),[.630+i*.010,.829,end[2]-.004-i*.002,-.16,.17,-.55])
    // Middle console: one leaning face that ends in a round tongue.
    const x0=-.137,x1=.150,mid=(x0+x1)/2,half=(x1-x0)/2,foot=(x:number)=>.462+.055*Math.abs((x-mid)/half)**5
    k.add(panelGrey,sheetOf((u,v)=>{
      const x=mix(x0,x1,u),y=mix(foot(x),brow(x)-.012,v),q=Math.abs((x-mid)/half)
      return [x,y,stackAt(y)-.010*q**8-.012*(1-T.MathUtils.smoothstep(v,0,.06))]
    },26,30))
    k.add(moulded,sheetOf((u,v)=>[x0,mix(foot(x0),brow(x0)-.012,v),mix(-.72,stackAt(mix(foot(x0),brow(x0),v))-.010,u)],4,12))
    k.add(moulded,sheetOf((u,v)=>{const x=mix(x0,x1,u);return [x,foot(x),mix(-.74,stackAt(foot(x))-.012,v)]},16,3))
    const on=(x:number,y:number,out=0):Placed=>[x,y,stackAt(y,out),stackLean]
    k.vent(.122,.078,7,on(-.066,.862,.004),vent);k.vent(.104,.052,5,on(.056,.840,.004),vent)
    k.add(satin,plate(.262,.030,.006,.013),on(.007,.792,-.001))
    for(const [i,x] of [-.092,-.044,.052,.100].entries()){
      k.add(black,pad(.043,.021,.010,.004,.02),on(x,.792,.004))
      if(i===3)put(prints,.013,.017,[printed.switches[0],452,45,60],on(x,.7925,.0096))
      if(i===0)put(prints,.013,.017,[printed.switches[0]+94,452,45,60],on(x,.7925,.0096))
    }
    k.add(dark,box(.030,.012,.003),on(.004,.792,.0045))
    // Three round heater knobs. A blue and red scale bends round the first.
    k.add(satin,plate(.262,.100,.005,.006),on(.007,.716,-.001))
    for(const x of [-.073,.004,.083]){
      const big=x!==.004,r=big?.0205:.0155
      k.add(black,knob(r,.007,28),on(x,.727,.004));k.add(black,pad(r*1.75,.0085,.017,.003,.012),[...on(x,.727,.0145),0,big?-.65:-.4] as unknown as Placed)
      for(let i=0;i<11;i++){
        const a=-2.2+i*.44,s=Math.sin(a),c=Math.cos(a),color=x<0?(i<5?0x3f74b8:0xc0492f):0xcfcbc0
        if(x>=0&&i%2)continue
        k.add([color,.6,0,0],box(x<0?.0062:.0016,x<0?.0030:.0046,.0008),[...on(x+s*(r+.0062),.727+c*(r+.0062),.0044),0,-a] as unknown as Placed)
      }
    }
    k.add(dark,box(.066,.0075,.002),on(.004,.6815,.0042));k.add(black,pad(.013,.013,.012,.004,.01),on(.028,.6815,.008))
    for(const x of [-.093,.104])k.add(black,pad(.030,.010,.007,.004,.014),on(x,.683,.005))
    k.add(satin,frame(.200,.062,.006,.008,.005),on(.007,.629,-.001));put(prints,.190,.054,printed.radio,on(.007,.629,.004))
    k.add(dark,box(.200,.040,.004),on(.007,.569,.0));k.add(satin,frame(.214,.053,.007,.008,.005),on(.007,.569,-.001))
    k.add(satin,box(.200,.0022,.002),on(.007,.533,.001))
    // Box with the dials: shelf, cheeks and the frame of the glass.
    k.add(satin,sheetOf((u,v)=>[mix(-.60,x0,u),.792-.010*v,mix(-.70,-.545,v)],10,4))
    for(const x of [-.582,x0+.002])k.add(satin,sheetOf((u,v)=>[x,mix(.785,brow(x)-.010,v),mix(-.70,-.552,u)],4,6))
    k.add(satin,box(.42,.148,.004).translate(-.355,.858,-.682))
    k.add(satin,frame(.384,.158,.012,.016,.040),[-.35,.872,-.654,-.22])
    // End of the panel at the door: a small vent over the dial of the lamps.
    k.add(panelGrey,sheetOf((u,v)=>{const x=mix(-w,-.575,u),y=mix(.735,brow(x)-.010,v);return [x,y,edge(x)-.010-.012*Math.abs((x+.648)/.073)**6]},10,12))
    const left=edge(-.645)-.008
    k.vent(.092,.060,6,[-.645,.858,left+.003,-.06,-.14],vent)
    k.add(satin,ring(.034,.0045,10,40),[-.640,.780,left+.002]);k.add(black,knob(.029,.012,32),[-.640,.780,left]);k.add(black,pad(.046,.013,.016,.005,.02),[-.640,.780,left+.017])
    // Knee panel, sills and the tray under the column.
    k.add(moulded,pull([[-.80,.792],[-.560,.792],[-.535,.775],[-.545,.68],[-.585,.595],[-.80,.565]],-w,x0-.001,{radius:.022,edge:.005,bend:(x,y,z)=>[x,y,z-.035*Math.abs(x/w)**5]}))
    k.add(dark,frame(.150,.060,.0022,.003,.008),[-.545,.690,-.552,.10]);button(k,.030,.024,[-.205,.735,-.538,.05])
    column(k,[-.35,.858,-.345],-.46,panelGrey)
    pedals(k,this.tub,-.35)
    // Console between the seats: lighter, tray, lever and handbrake.
    k.add(soft,pull([[-.68,.33],[-.68,.47],[-.545,.475],[-.47,.425],[-.12,.405],[.32,.415],[.36,.395],[.36,.33]],-.098,.112,{radius:.022,edge:.010}))
    k.add(chrome,ring(.0125,.0022,8,24),[-.045,.462,-.515,-Math.PI/2+.5]);k.add(black,knob(.0112,.008,20),[-.045,.462,-.515,-Math.PI/2+.5])
    k.add(dark,box(.080,.003,.055),[.035,.448,-.495,.6])
    k.add(satin,frame(.112,.150,.008,.006,.018),[.007,.410,-.235,-Math.PI/2+.02])
    levers(k,this.tub,{x:.007,z:-.235,top:.635,lean:.05})
    // Doors: a light oval of cloth, an oval bowl with the handle, a pocket.
    doorFittings(k,this.tub,{pull:[.705,.10,.26],handle:[.835,-.27],winder:[.645,-.13],speaker:true,pocket:true})
    k.pair(tricot,plate(.50,.150,.014,.070).rotateY(-Math.PI/2).translate(.708,.808,.075))
    header(k,this.tub,.53,1.365,-.200)
    visors(k,this.tub,[0x9c9a94,.9,0,.5])
  },
  spokes(k){
    // A broad shield of a horn pad with a round button in each upper corner.
    rimOf(k,{rim:.187,tube:.0150,grip:moulded})
    k.add(moulded,pad(.212,.136,.052,.026,.014,p=>{
      const low=T.MathUtils.smoothstep(-p.y,-.03,.068)
      p.x*=1-.30*low;p.z+=.010*(1-(p.x/.105)**2-(p.y/.075)**2)
    }),[0,-.010,.002])
    k.add(satin,box(.118,.0014,.002),[0,-.002,.0375])
    // The pad flows into two broad spokes and one wide foot.
    k.add(moulded,star([[0,.36],[.50,.36],[.66,.30],[.94,.33],[1,.02],[.70,-.06],[.55,-.30],[.40,-.52],[.31,-.95],[0,-1]],.187,{lift:.020,dish:-.004,depth:.026,round:.012}))
    for(const s of [-1,1]){
      k.add(panelGrey,ring(.0135,.0016,8,28),[s*.088,.034,.030,0,s*.18]);k.add(panelGrey,knob(.0125,.006,24),[s*.088,.034,.0285,0,s*.18])
    }
    // A plain badge, no maker's sign.
    k.add(chrome,pipe([[-.022,.030,.0365],[-.012,.024,.0385],[0,.018,.0392],[.012,.024,.0385],[.022,.030,.0365]],.0014,6))
  }
}

// Bright rims stand out of a dark panel and catch the windscreen.
const rimmed:Finish=[0x8d8e8e,.30,.75,0]
export const cabins:readonly Cabin[]=[classic,samara,tavria,nexia,zaz,metal,lanos]
// `lining` is the roof and pillars of a body that brings its own.
export function furnish(c:Cabin,lining?:T.BufferGeometry){
  const kit=new Kit(),prints:T.BufferGeometry[]=[]
  // The 965 brings its own lining. Of the others only the door frames of the
  // 2107 are kept, in black vinyl: its roof and all of the Nexia's are crumpled.
  tub(kit,c.tub,c.style!=='metal')
  if(lining&&c.style!=='nexia'){
    const p=lining.attributes.position.array,n=lining.attributes.normal.array,a:number[]=[],b:number[]=[]
    for(let i=0;i<p.length;i+=9)if(Math.abs(p[i]+p[i+3]+p[i+6])/3>.52&&(p[i+1]+p[i+4]+p[i+7])/3<1.385&&(p[i+2]+p[i+5]+p[i+8])/3>-.56)
      for(let k=i;k<i+9;k++){a.push(p[k]);b.push(n[k])}
    kit.add(c.tub.pillar!,new T.BufferGeometry().setAttribute('position',new T.Float32BufferAttribute(a,3)).setAttribute('normal',new T.Float32BufferAttribute(b,3)))
  }
  seats(kit,c.tub);c.trim(kit,prints)
  const {at,w,h,tilt}=c.face
  put(prints,w,h,[0,0,1024,384],[...at,tilt])
  // Raised rims of the round dials.
  if(c.style==='classic'||c.style==='tavria'||c.style==='nexia')for(const d of [faceOf(c).speed,faceOf(c).rev,...(c.style==='tavria'?[{x:762,y:196,r:164}]:[])]){
    if(!d)continue
    const dy=(.5-d.y/384)*h
    kit.add(rimmed,ring((d.r+9)*w/1024,.0021,8,48),[at[0]+(d.x/1024-.5)*w,at[1]+dy*Math.cos(tilt),at[2]+dy*Math.sin(tilt)+.001,tilt])
  }
  if(c.eyes)kit.faced(...c.eyes)
  const wheel=new Kit()
  c.spokes(wheel)
  const stick=kit.stick&&{at:kit.stick.at,knob:kit.stick.knob,mesh:kit.stick.kit.build(kit.stick.at[1])}
  return {solid:kit.build(),wheel:wheel.build(c.wheel.at[1]),stick,prints,face:faceOf(c)}
}
