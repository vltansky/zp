import {climber,pyramid,notice} from './labourBackRow.ts'
import {tunnel,shortTunnel} from './labourTunnel.ts'
import {Swing} from './swing.ts'
import {fall} from './parkFinish.ts'
import {painted} from './playMaterials.ts'
import * as T from 'three'
import {RoundedBoxGeometry} from 'three/addons/geometries/RoundedBoxGeometry.js'
import {random,type World} from './geography.ts'
import type {Site} from './landmarks.ts'
import {boothRail,playSites,playTrees} from './labourParkMemory.ts'

const red=0xcd3225,blue=0x164dac,yellow=0xffcf23,green=0x178658,wood=0xf1d69c
const disk=new T.CylinderGeometry(.5,.5,1,24)
const bolt=new T.SphereGeometry(.5,8,6)
const tau=2*Math.PI

const plank=new RoundedBoxGeometry(1,1,1,1,.045)
const crossAxis=new T.Vector3(1,0,0)

// Shared grain and rubbed edges on painted boards. No external images.
function boardFinish(){
  const width=256,height=64,bytes=new Uint8Array(width*height*4),rnd=random(731)
  for(let y=0;y<height;y++){
    const grain=8*rnd()
    for(let x=0;x<width;x++){
      const v=y+1.5*Math.sin(x*.035+y*.07)
      const edge=Math.min(x,width-x-1,y,height-y-1)
      const wear=edge<2&&rnd()<.46?40:0
      const l=202+grain+12*Math.sin(v*3.6)+13*rnd()+wear
      bytes.set([Math.min(255,l+4),Math.min(255,l),Math.min(255,l-5),255],4*(width*y+x))
    }
  }
  const map=new T.DataTexture(bytes,width,height)
  map.generateMipmaps=true
  map.minFilter=T.LinearMipmapLinearFilter
  map.magFilter=T.LinearFilter
  map.needsUpdate=true
  return new T.MeshStandardMaterial({map,roughness:.78})
}
const finish=boardFinish()

// Darken the four inner faces of the open tractor bonnet.
// Each panel uses the same geometry, rotated about the tunnel axis.
function bonnetPanel(){
  const shape=new T.BoxGeometry(1,1,1,1,1,16)
  const {position,normal}=shape.attributes,colors=[]
  for(let i=0;i<position.count;i++){
    const edge=2*Math.abs(position.getZ(i))
    const l=normal.getY(i)>.9?.048+.38*edge**5:1
    colors.push(l,l,l)
  }
  shape.setAttribute('color',new T.Float32BufferAttribute(colors,3))
  return shape
}
const lining=bonnetPanel(),metal=new T.MeshStandardMaterial({map:painted.map,vertexColors:true,roughness:.56})

function tower(s:Site){
  for(const x of [-.52,.52]){
    for(const z of [-.52,.52])s.put(x,1.32,z,.115,2.8,.115,wood,plank,finish)
    s.put(x,1.02,0,.1,.16,1.17,green)
    s.bar(x,1.88,.52,x,.65,2,.095,green)
    for(const z of [.93,1.73]){
      const h=1.88-(z-.52)*.83
      const outer=x*1.15
      s.bar(outer,h-.76,z+.18,outer,h-.18,z+.18,.09,red)
      for(let i=0;i<5;i++){
        const a=i*tau/20,b=(i+1)*tau/20
        s.bar(outer,h-.18+.18*Math.sin(a),z+.18*Math.cos(a),
          outer,h-.18+.18*Math.sin(b),z+.18*Math.cos(b),.09,red)
      }
      s.bar(x,h,z,outer,h,z,.09,red)
      s.put(outer*1.08,h,z,.037,.037,.037,yellow,bolt)
    }
    s.bar(x,1.1,.55,x,.03,1.88,.095,wood)
  }
  for(let i=0;i<8;i++)s.put(0,1.12,(i-3.5)*.14,1.12,.06,.135,wood,plank,finish)
  for(let i=0;i<6;i++)s.put(0,1-.16*i,.68+i*.222,1.06,.067,.216,wood,plank,finish)
  // A shallow scalloped fascia at both ends of the corrugated yellow roof.
  const outline=new T.Shape()
  outline.moveTo(-.66,0)
  for(let i=0;i<4;i++)outline.quadraticCurveTo(-.495+i*.33,-.13,-.33+i*.33,0)
  outline.bezierCurveTo(.72,.31,.25,.41,.035,.86)
  outline.lineTo(-.035,.86)
  outline.bezierCurveTo(-.25,.41,-.72,.31,-.66,0)
  const fascia=new T.ExtrudeGeometry(outline,{depth:.035,bevelEnabled:true,bevelThickness:.006,bevelSize:.006,bevelSegments:1,curveSegments:7})
  for(const side of [-1,1]){
    s.put(0,2.55,side*.64-.0225,1,1,1,blue,fascia)
    s.put(0,2.77,side*.68,.163,.163,.04,0x103182,bolt)
    for(let i=0;i<7;i++){
      const a=i*tau/7
      s.put(.127*Math.sin(a),2.77+.127*Math.cos(a),side*.68,.115,.117,.04,yellow,bolt)
    }
    for(const x of [-.55,.55])for(const y of [2.58,2.69])s.put(x,y,side*.67,.047,.047,.04,yellow,bolt)
    s.put(.315*side,2.99,0,.98,.052,1.28,yellow,undefined,undefined,0,
      new T.Quaternion().setFromAxisAngle(new T.Vector3(0,0,1),-side*.86))
  }
  // Red high ladder and blue climbing arch on the left of the deck.
  for(const z of [-.39,.39]){
    s.bar(-.99,-.04,z,-.99,2.49,z,.042,red)
    s.bar(-.99,2.49,z,-.52,2.49,z,.042,red)
  }
  for(let i=0;i<=8;i++)s.bar(-.99,.25+i*.28,-.39,-.99,.25+i*.28,.39,.034,red)
  for(let i=0;i<=9;i++){
    const a=i*tau/36,b=a-tau/36
    const x=-.57-1.14*Math.sin(a),y=1.14*Math.cos(a)
    if(i)for(const z of [-.32,.32])s.bar(x,y,z,-.57-1.14*Math.sin(b),1.14*Math.cos(b),z,.043,blue)
    s.bar(x,y,-.32,x,y,.32,.034,red)
  }
}

function machine(s:Site){
  const enamel=0x448bbf,rubber=0x222420
  const panel=(x:number,y:number,width:number,thickness:number,angle:number)=>{
    s.put(x,y,0,width,thickness,2.32,enamel,lining,metal,0,
      new T.Quaternion().setFromAxisAngle(new T.Vector3(0,0,1),angle))
  }
  panel(0,.21,.98,.12,0)
  panel(0,1.19,1.02,.07,Math.PI)
  s.put(0,.24,1.17,1.13,.19,.095,enamel,plank,finish)
  // The front-on view at 0:50 shows a folded upper rim, rusted flanges
  // and a recessed plate above the open engine bay.
  s.put(0,1.14,1.135,1.015,.194,.075,enamel,plank,painted)
  s.put(0,1.14,1.176,.38,.145,.015,0x494d50,plank,painted)
  for(const side of [-1,1]){
    s.put(side*.462,.66,1.13,.051,.8,.077,0x754d37,plank,painted)
    s.put(side*.423,.32,0,.051,.059,2.24,0x714731)
    s.put(side*.49,1.144,1.12,.071,.178,.119,enamel,plank,painted)
    s.put(side*.155,1.14,1.191,.024,.024,.014,0xaba596,bolt)
  }
  s.put(0,1.234,.54,.91,.041,1.15,enamel,plank,finish)
  // The walk around the tractor shows exposed track shoes, a flat step
  // and an open slatted seat instead of the earlier green side rails.
  for(const side of [-1,1]){
    panel(.48*side,.71,.91,.063,side*tau/4)
    s.put(.64*side,.81,-.31,.32,.055,1.45,0xd1bd8e,plank,painted)
    for(const z of [-.84,-.55,-.27,.02,.29])
      s.put(side*.72,.84,z,.045,.011,.045,0x494038,disk)
    s.bar(.46*side,1.16,-1,.46*side,1.6,-1,.048,enamel)
    s.bar(.46*side,1.43,-1,.46*side,1.25,-.43,.045,enamel)
    for(const y of [.24,1.18])s.put(side*.41,y,1.19,.043,.043,.02,0x987c3a,bolt)
    const x=.68*side
    // Recessed running gear between two continuous track bands.
    s.put(x,.37,0,.245,.55,1.65,rubber)
    for(let i=-2;i<=2;i++){
      const z=i*.41
      s.bar(side*.53,.37,z,side*.85,.37,z,Math.abs(i)===2?.72:.405,rubber)
      s.bar(side*.84,.37,z,side*.87,.37,z,.354,0x4b5048)
      s.bar(side*.86,.37,z,side*.88,.37,z,.29,0x2b312e)
      s.bar(side*.87,.37,z,side*.89,.37,z,.16,enamel)
      for(let j=0;j<5;j++)s.put(side*.888,.37+.105*Math.cos(j*tau/5),z+.105*Math.sin(j*tau/5),.02,.027,.027,0x938a76)
    }
    function shoe(y:number,z:number,a:number){
      const rot=new T.Quaternion().setFromAxisAngle(crossAxis,a)
      s.put(x,y,z,.344,.048,.128,0x303231,undefined,undefined,0,rot)
      s.put(x,y+.033*Math.cos(a),z+.033*Math.sin(a),.365,.026,.032,0x494a45,undefined,undefined,0,rot)
      for(const offset of [-.102,.102]){
        s.put(x+offset,y+.022*Math.cos(a),z+.022*Math.sin(a),.043,.037,.135,0x222422,undefined,undefined,0,rot)
      }
    }
    for(const end of [-1,1]){
      for(let i=-5;i<=5;i++)shoe(.37+end*.36,i*.15,end===1?0:Math.PI)
      for(let i=0;i<8;i++){
        const a=(i+.5)*Math.PI/8
        shoe(.37+.36*Math.cos(a),end*(.82+.36*Math.sin(a)),end*a)
      }
    }
  }
  for(let i=0;i<3;i++)s.put(0,1.328+i*.116,-1,.94,.101,.062,enamel,plank,finish)
  s.put(0,1.27,-.71,.94,.071,.56,0x666452,plank,finish)
}

function swings(s:Site){
  s.bar(-1.76,2.39,0,1.76,2.39,0,.08,red)
  for(const side of [-1,1])s.bar(1.668*side,.63,-.616,1.668*side,.63,.616,.04,red)
  for(const sign of [-1,1]){
    for(const end of [-1,1])s.bar(sign*1.69,-.17,end*.88,sign*1.6,2.5,0,.063,red)
    s.put(sign*1.6,2.49,0,.115,.104,.117,red,bolt)
    s.put(sign*1.76,2.39,0,.034,.08,.08,yellow,bolt)
    const x=.79*sign
    const [cx,cy,cz]=s.local.elements.slice(12)
    const rig=new Swing(cx+x,cy+2.29,cz,0).seat(cx+x,cy+.536,cz,Math.PI)
    for(const side of [-1,1]){
      const u=x+.29*side
      s.swing=undefined
      s.bar(u-.047,2.39,0,u+.047,2.39,0,.115,yellow)
      for(const dx of [-.049,.049]){
        s.bar(u+dx,2.39,0,u+dx,2.29,0,.024,red)
      }
      s.bar(u-.065,2.29,0,u+.065,2.29,0,.037,0x77746a)
      s.swing=rig
      s.bar(u,2.29,0,u,.49,.17,.035,blue)
      s.bar(u,.49,.17,u,.49,-.2,.036,blue)
      s.bar(u,.49,-.2,u,.94,-.26,.036,blue)
      s.bar(u,.49,.14,u,.72,.14,.028,blue)
      for(let i=0;i<8;i++){
        const a=i*tau/16,b=(i+1)*tau/16
        s.bar(u,.72+.21*Math.sin(a),-.045+.185*Math.cos(a),u,.72+.21*Math.sin(b),-.045+.185*Math.cos(b),.028,blue)
      }
    }
    for(let i=0;i<4;i++){
      s.put(x,.514,.135-i*.095,.55,.044,.088,red,plank,finish)
      s.put(x,.598+i*.097,-.199-i*.013,.55,.088,.045,red,plank,finish)
      for(const side of [-1,1])s.put(x+side*.251,.598+i*.097,-.173-i*.013,.032,.032,.019,yellow,bolt)
    }
    s.swing=undefined
  }
}

// The old ride in the 2:34 sequence has open foot loops and no deck.
function roundabout(s:Site){
  const grey=0x577068
  s.put(0,.1,0,.47,.38,.47,grey,disk)
  s.bar(0,0,0,0,1.13,0,.16,grey)
  const [x,y,z]=s.local.elements.slice(12)
  const rig=s.swing=new Swing(x,y,z,0,'disc')
  for(let i=0;i<6;i++){
    const a=i*tau/6,c=Math.cos(a),d=Math.sin(a)
    const point=(r:number,h:number,t:number):[number,number,number]=>[c*r-d*t,h,d*r+c*t]
    const color=i%2?0x963f36:0x496d78
    rig.place(a,1.14,y+.88)
    s.bar(0,.27,0,...point(1,.8,0),.045,grey)
    s.bar(0,.86,0,...point(1.45,.86,0),.052,grey)
    for(const t of [-.31,.31]){
      s.bar(...point(1.45,1.17,t),...point(1.33,.26,t),.04,color)
      s.bar(...point(.83,.86,t),...point(1.33,.26,t),.037,grey)
      s.bar(...point(.83,.86,t),...point(1.45,.86,t),.039,color)
    }
    for(const [r,h] of [[1.45,1.17],[1.45,.86],[1.33,.26],[.83,.86]])
      s.bar(...point(r,h,-.31),...point(r,h,.31),.04,color)
  }
  s.swing=undefined
}

const openTube=new T.CylinderGeometry(.5,.5,1,28,1,true)
const inner=new T.MeshStandardMaterial({side:T.BackSide,roughness:.88})
const rim=new T.TorusGeometry(.5,.018,6,28)
const fadedBlue=0x316691,ochre=0xc2953b
function pipe(s:Site){
  // Positive Z is downhill towards the tractor. The raised mouth and
  // paired yellow hubs are visible from the east sidewalk.
  const a=1.14,q=new T.Quaternion().setFromAxisAngle(crossAxis,a)
  s.put(0,1.26,0,.94,5.15,.94,0x99736c,openTube,painted,0,q)
  s.put(0,1.26,0,.91,5.15,.91,0x423338,openTube,inner,0,q)
  // A folded lip at the top and recessed yellow hubs, visible at 0:11.
  s.put(0,2.04,2.57,.72,.058,.65,0xa54546,plank,painted,0,
    new T.Quaternion().setFromAxisAngle(crossAxis,-.47))
  for(const side of [-1,1]){
    s.put(0,1.26+side*1.075,side*2.34,.94,.94,.94,0x6f5351,rim,painted,0,
      new T.Quaternion().setFromAxisAngle(crossAxis,a-Math.PI/2))
    s.bar(.43*side,.53,0,.77*side,.53,0,1.09,0x302e28)
    s.bar(.77*side,.53,0,.8*side,.53,0,.82,ochre)
    s.bar(.8*side,.53,0,.815*side,.53,0,.66,0x896136)
    s.bar(.815*side,.53,0,.88*side,.53,0,.28,ochre)
    for(let i=0;i<6;i++){
      const a=i*tau/6
      s.put(.826*side,.53+.19*Math.sin(a),.19*Math.cos(a),.043,.046,.046,0x44372c,bolt)
    }
    s.put(.47*side,.98,0,.088,.9,1.41,ochre,plank,painted,0,
      new T.Quaternion().setFromAxisAngle(crossAxis,-.43))
  }
}

function ship(s:Site){
  // The curved blue hull, portholes and yellow tubes are visible at 1:00–1:32.
  const hull=0x245c85
  for(let i=-6;i<=6;i++){
    const z=i*.4,width=1.05-.66*(i/6)**4
    s.put(0,.12,z,width*2,.29,.41,0x74665b)
    for(const side of [-1,1]){
      s.put(side*width,.29,z,.065,.7,.46,hull,undefined,painted,side*(-.3*(i/4)**3))
      if(i%2===0)s.bar(side*width,.38,z,side*(width+.055),.38,z,.18,ochre)
    }
  }
  for(const d of [-1,1]){
    s.put(0,.3,d*2.61,.82,.68,.07,hull)
    s.bar(0,.83,d*1.72,0,.83,d*2.52,.078,ochre)
    for(const x of [-.25,0,.25])s.bar(x,.78,d*1.64,x,.94,d*2.67,.174,ochre)
    s.bar(-.34,.21,d*1.78,.34,.21,d*1.78,.085,hull)
    s.bar(0,.21,d*1.78,0,.84,d*1.78,.12,ochre)
    s.bar(d*.75,.16,.3,d*.75,2.3,.3,.071,ochre)
  }
  s.put(0,1.18,0,1.06,1.98,1.1,fadedBlue,disk)
  s.put(0,2.19,0,1.19,.12,1.23,hull,disk)
  for(const side of [-1,1])s.put(side*.524,1.56,0,.04,.27,.43,0x252d33)
}
// At 1:56 both rides are visible together. At 2:40 the second one
// has a low steel deck, four slatted seats and bent blue guard rails.
function carousel(s:Site){
  const paint=0x243e81
  s.bar(0,-.08,0,0,.93,0,.146,paint)
  const [ox,oy,oz]=s.local.elements.slice(12)
  const rig=s.swing=new Swing(ox,oy,oz,0,'disc')
  s.put(0,.16,0,2.08,.095,2.08,0x79685f,disk)
  s.put(0,.94,0,.128,.058,.128,ochre,bolt)
  for(let i=0;i<4;i++){
    const a=i*tau/4,c=Math.cos(a),d=Math.sin(a)
    const at=(r:number,h:number,t:number):[number,number,number]=>[r*c-t*d,h,r*d+t*c]
    rig.place(a,.76,oy+.515)
    s.bar(...at(.08,.213,0),...at(1.02,.213,0),.009,0x453a32)
    for(const r of [.68,.825])s.put(...at(r,.49,0),.125,.05,.54,red,plank,finish,-a)
    for(const t of [-.25,.25]){
      s.bar(...at(.74,.21,t),...at(.74,.47,t),.032,paint)
      s.bar(...at(.56,.47,t),...at(.97,.47,t),.033,paint)
      s.bar(...at(.97,.47,t),...at(1,.72,t),.033,paint)
    }
    s.bar(...at(1,.72,-.25),...at(1,.72,.25),.035,paint)
    const x=(c-d)*.79,z=(c+d)*.79
    s.bar(0,.84,0,x,.77,z,.04,paint)
    s.bar(x,.77,z,x,.21,z,.04,paint)
    s.bar(x,.21,z,.84*x,.21,.84*z,.04,paint)
  }
  s.swing=undefined
}

function seesaw(s:Site){
  const [x,y0,z]=s.local.elements.slice(12)
  const rig=new Swing(x,y0+.56,z,0,'board')
  for(const side of [-1,1]){
    for(const d of [-1,1])s.bar(side*.15,-.1,d*.41,side*.15,.55,0,.045,blue)
    const y=.56+side*.43
    s.swing=rig.seat(x,y0+y+.088,z+side*1.23,side<0?Math.PI:0)
    s.bar(0,.56,0,0,y,side*1.33,.083,blue)
    s.put(0,y+.056,side*1.23,.42,.064,.32,red,plank,finish,0,new T.Quaternion().setFromAxisAngle(crossAxis,-.31))
    s.bar(0,y-.08,side*.99,0,y+.27,side*.99,.036,blue)
    s.bar(-.23,y+.27,side*.99,.23,y+.27,side*.99,.041,red)
    s.swing=undefined
  }
}

function singleSwing(s:Site){
  const sky=0x6daacf,steel=0x49423b
  s.bar(-.79,2.35,0,.79,2.35,0,.065,sky)
  for(const side of [-1,1]){
    for(const d of [-1,1])s.bar(side*.74,-.16,d*.71,side*.74,2.35,0,.055,sky)
  }
  const [x,y,z]=s.local.elements.slice(12)
  s.swing=new Swing(x,y+2.35,z,-Math.PI/2).seat(x,y+.4605,z,-Math.PI/2)
  for(const side of [-1,1]){
    s.bar(side*.25,.42,0,side*.25,2.35,0,.029,steel)
  }
  s.put(0,.43,0,.55,.061,.29,steel)
  s.swing=undefined
}

// Closed yellow shutters behind a raised blue edge, 2:44. No readable
// sign identifies its operator or what was sold here.
function booth(s:Site){
  const gold=0xd4a74c,shadow=0x4e4736
  s.put(0,.05,0,2.75,.54,3.58,0x887f6e)
  s.put(0,1.39,0,2.63,2.25,3.43,0x817148)
  for(const side of [-1,1]){
    s.put(0,1.42,side*1.72,2.61,2.08,.045,0xb29252)
    for(let i=-6;i<=6;i++)s.put(i*.2,1.42,side*1.75,.018,2.04,.018,0x927143)
    s.put(side*1.33,1.4,0,.06,2.16,3.44,shadow)
    for(let i=-1;i<=1;i++){
      s.put(side*1.38,1.55,i*1.05,.046,1.52,1.015,gold)
      s.put(side*1.415,.83,i*1.05,.05,.043,.99,0x997439)
    }
    s.put(side*1.44,.74,0,.24,.075,3.33,0x524939)
  }
  s.put(0,2.65,0,3.19,.54,3.98,0xbc8e3d)
  s.put(0,2.95,0,3.35,.08,4.09,0x797059)
  for(const d of [-1,1])for(let i=-12;i<=12;i++)
    s.bar(d*1.6,2.39,i*.157,d*1.66,2.91,i*.157,.028,0xe2b556)
}

function blueRail(w:World,s:Site){
  s.at(0,0,0)
  for(let i=1;i<boothRail.length;i++){
    const [x,z]=boothRail[i-1],[u,v]=boothRail[i]
    const h=w.height(x,z),end=w.height(u,v)
    s.bar(x,h-.12,z,x,h+.72,z,.064,0x50656a)
    s.bar(x,h+.3,z,u,end+.3,v,.25,0x9a907a)
    s.bar(x,h+.67,z,u,end+.67,v,.156,0x4b94b4)
  }
}

export function drawPlayground(w:World,s:Site,group:T.Group){
  // The overview casts distant shadows too. Keep small play equipment
  // within the same range as the rail district props.
  s.range=420
  s.coating=painted
  const parts={tracks:machine,tower,swings,roundabout,ship,pipe,tunnel,carousel,seesaw,singleSwing,booth,climber,pyramid,shortTunnel,notice}
  for(const key of Object.keys(parts) as (keyof typeof playSites)[]){
    const [x,z]=playSites[key]
    s.at(x,w.ground(x,z),z,key==='tracks'||key==='tower'?Math.PI:key==='singleSwing'?Math.PI/2:0)
    parts[key](s)
  }
  blueRail(w,s)
  for(const [x,z] of playTrees)fall(s,w,x,z,2.6,2.6,45)
  fall(s,w,...playSites.tracks,1.8,1.7,34)
  s.finish(group)
}
