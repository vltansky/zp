import {fall} from './parkFinish.ts'
import {painted} from './playMaterials.ts'
import * as T from 'three'
import {RoundedBoxGeometry} from 'three/addons/geometries/RoundedBoxGeometry.js'
import {random,type World} from './geography.ts'
import type {Site} from './landmarks.ts'
import {playSites,playTrees} from './labourParkMemory.ts'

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

// Ramp the light down only on the four inward-facing surfaces of the tunnel.
// Each panel uses the same geometry, rotated about the tunnel axis.
function tunnelPanel(){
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
const lining=tunnelPanel(),metal=new T.MeshStandardMaterial({map:painted.map,vertexColors:true,roughness:.56})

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
  const enamel=0x387744,rubber=0x222420
  const panel=(x:number,y:number,width:number,thickness:number,angle:number)=>{
    s.put(x,y,0,width,thickness,2.32,enamel,lining,metal,0,
      new T.Quaternion().setFromAxisAngle(new T.Vector3(0,0,1),angle))
  }
  panel(0,.21,.98,.12,0)
  panel(0,1.19,1.02,.07,Math.PI)
  s.put(0,.24,1.17,1.13,.19,.095,enamel,plank,finish)
  s.put(0,1.09,1.13,.94,.18,.05,0xe1b731,plank,finish)
  s.put(0,1.239,-.35,.87,.043,.76,0x497d4b,plank,finish)
  for(const side of [-1,1]){
    panel(.48*side,.71,.91,.063,side*tau/4)
    s.put(.64*side,.81,0,.29,.055,1.32,0xbca33b,plank,finish)
    for(const z of [-.65,.65]){
      s.bar(side*.77,.58,z,side*1.01,.58,z,.026,enamel)
      s.bar(side*1.01,.58,z,side*.79,1.21,z,.026,enamel)
    }
    for(const y of [.24,1.09]){
      s.put(side*.41,y,1.163+(y<1?.06:0),.043,.043,.02,0x987c3a,bolt)
    }
    s.bar(side*.79,1.21,-.65,side*.79,1.21,.65,.026,enamel)
    s.bar(side*.79,1.21,0,side*.49,1.18,0,.026,enamel)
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
}

function swings(s:Site){
  s.bar(-1.76,2.39,0,1.76,2.39,0,.08,red)
  for(const sign of [-1,1]){
    for(const end of [-1,1])s.bar(sign*1.69,-.08,end*.88,sign*1.6,2.5,0,.063,red)
    s.put(sign*1.6,2.49,0,.115,.104,.117,red,bolt)
    s.put(sign*1.76,2.39,0,.034,.08,.08,yellow,bolt)
    const x=.79*sign
    for(const side of [-1,1]){
      const u=x+.29*side
      s.bar(u-.047,2.39,0,u+.047,2.39,0,.115,yellow)
      for(const dx of [-.049,.049]){
        s.bar(u+dx,2.39,0,u+dx,2.29,0,.024,red)
      }
      s.bar(u-.065,2.29,0,u+.065,2.29,0,.037,0x77746a)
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
  }
}

// The roundabout is remembered, but its model is not visible in the photos.
function roundabout(s:Site){
  s.put(0,.21,0,2.22,.14,2.22,blue,disk)
  s.put(0,.29,0,2.19,.035,2.19,blue,disk)
  s.put(0,.3,0,2.12,.043,2.12,0xe1be88,disk,finish)
  s.put(0,.09,0,.38,.18,.38,0x3b4746,disk)
  s.bar(0,.02,0,0,1.05,0,.12,red)
  s.put(0,1.055,0,.156,.079,.156,yellow,bolt)
  // Follow the chord at each seam, inside the rolled steel lip.
  for(let i=-5;i<5;i++){
    const z=(i+.5)*.184
    const half=Math.sqrt(1.045**2-z*z)
    s.put(0,.322,z,2*half,.003,.008,0x876444)
    for(const end of [-1,1])s.put((half-.05)*end,.322,z-.024,.025,.012,.025,0x77654a,bolt)
  }
  for(let i=0;i<4;i++){
    const a=i*tau/4,x=Math.cos(a),z=Math.sin(a)
    s.put(x*.83,.34,z*.83,.109,.04,.109,red,disk)
    s.bar(x*.83,.29,z*.83,x*.83,1,z*.83,.05,red)
    s.put(x*.83,1,z*.83,.062,.062,.062,yellow,bolt)
    s.bar(x*.83,1,z*.83,0,1,0,.05,yellow)
    s.put(.59*(x-z),.54,.59*(z+x),.53,.07,.26,red,plank,finish,-a+tau/8)
    s.bar(.59*(x-z),.29,.59*(z+x),.59*(x-z),.54,.59*(z+x),.083,blue)
  }
}

export function drawPlayground(w:World,s:Site,group:T.Group){
  // The overview casts distant shadows too. Keep small play equipment
  // within the same range as the rail district props.
  s.range=420
  s.coating=painted
  const parts={tracks:machine,tower,swings,roundabout}
  for(const key of Object.keys(parts) as (keyof typeof playSites)[]){
    const [x,z]=playSites[key]
    s.at(x,w.ground(x,z),z)
    parts[key](s)
  }
  for(const [x,z] of playTrees)fall(s,w,x,z,2.6,2.6,45)
  fall(s,w,540,464,1.8,1.7,34)
  s.finish(group)
}
