import * as T from 'three'
import type {Site} from './landmarks.ts'

const oval=new T.SphereGeometry(.5,12,8)
const boulder=new T.DodecahedronGeometry(.55)
const disc=new T.CylinderGeometry(.5,.5,1,18)
const bronze=0x554638,shadow=0x40362c,polish=0xa17940,basalt=0x594542
const axle=new T.Quaternion().setFromAxisAngle(new T.Vector3(0,0,1),Math.PI/2)
const face=new T.Quaternion().setFromAxisAngle(new T.Vector3(1,0,0),Math.PI/2)
type Head=(s:Site,x:number,y:number,z:number,k:number,c:number)=>void

export function champion(s:Site,head:Head){
  s.put(0,-.09,0,3.66,.44,2.84,0x776560)
  s.put(0,.22,0,3.3,.22,2.61,basalt)
  for(const sign of [-1,1]){
    s.put(sign*.9,.48,.03,.92,.3,1.02,basalt)
    s.put(sign*.9,.65,.03,.92,.048,1.02,0x8a786a)
    for(let i=0;i<5;i++){
      const d=.54-i*.021
      s.put(sign*(.79+i*.069),.602,.975,d,.061,d,0x363432,disc,undefined,0,axle)
    }
  }
  s.bar(-1.29,.602,.975,1.29,.602,.975,.052,0x92857b)
  s.put(0,.64,.03,.92,.62,1.02,basalt)
  s.put(0,.83,.548,.81,.16,.022,polish)
  for(let i=0;i<5;i++)s.put((i-2)*.077,i%2?.6:.67,.557,.066,.066,.022,polish,oval)
  // The 1.94 m figure stands on the middle tier. The raised hand
  // extends above head height. Local +Z looks toward the promenade.
  for(const sign of [-1,1]){
    const x=sign*.149
    s.put(x,1.01,.09,.153,.123,.335,bronze,oval)
    s.bar(x,1.04,0,x,1.48,.04,.153,bronze)
    s.put(x,1.3,-.023,.167,.27,.177,bronze,oval)
    s.bar(x,1.46,.04,sign*.115,1.94,0,.216,bronze)
    s.put(x,1.47,.058,.18,.184,.173,bronze,oval)
    s.bar(sign*.18,2.48,.139,0,2.228,.225,.031,polish)
    s.put(sign*.26,2.425,0,.23,.24,.26,bronze,oval)
  }
  s.put(0,1.96,0,.54,.393,.437,shadow,oval)
  s.put(0,2.279,0,.658,.672,.443,bronze,oval)
  s.put(0,2.125,0,.583,.085,.462,shadow,disc)
  s.put(0,2.221,.238,.091,.022,.091,polish,disc,undefined,0,face)
  head(s,0,2.746,.025,.44,bronze)
  s.put(0,2.84,0,.245,.115,.246,shadow,oval)
  s.bar(-.26,2.428,0,-.421,2.77,.095,.178,bronze)
  s.bar(-.421,2.77,.095,-.46,3.079,.179,.132,bronze)
  s.put(-.46,3.16,.18,.131,.219,.084,bronze,oval)
  s.bar(.25,2.428,0,.369,2.1,-.019,.179,bronze)
  s.bar(.369,2.1,-.019,.332,1.806,.172,.134,bronze)
  s.put(.332,1.782,.176,.145,.183,.118,bronze,oval)
}

export function trio(s:Site,head:Head){
  s.put(0,-.18,0,10.4,.53,3.84,0x9c7160)
  s.put(0,.394,0,5.12,.67,2.12,0x835e50)
  s.put(0,.457,1.085,1.94,.51,.079,shadow)
  for(let i=0;i<4;i++)s.put(0,.59-i*.081,1.133,1.23-.13*(i%3),.02,.024,polish)
  for(const sign of [-1,1]){
    s.put(sign*3.51,1.01,-.57,2.59,2.82,2.07,0x996d56,boulder,undefined,sign*.5)
    s.put(sign*2.67,.51,-.21,2.47,1.18,2.91,0xaa816d,boulder)
    s.put(sign*3.29,.33,1.06,.41,.51,.41,basalt,disc)
  }
  for(const i of [-1,0,1]){
    const x=i*1.16,z=i===0?.32:-.31,c=i===0?bronze:shadow
    const stance=i===1?.48:.275
    for(const sign of [-1,1]){
      const foot=x+sign*stance
      s.put(foot,.81,z+.076,.234,.184,.46,c,oval)
      s.bar(foot,.86,z,x+sign*.244,1.44,z,.217,c)
      s.bar(x+sign*.244,1.44,z,x+sign*.159,1.996,z,.284,c)
      s.put(x+sign*.364,2.59,z,.246,.286,.367,c,oval)
      const elbow=x+sign*(i===0?.455:.54)
      s.bar(x+sign*.364,2.59,z,elbow,2.156,z,.214,c)
      const hx=i===0?x+sign*.416:x+sign*.142
      const hy=i===0?1.826:2.349
      s.bar(elbow,2.156,z,hx,hy,z+.338,.162,c)
      s.put(hx,hy,z+.338,.184,.226,.176,c,oval)
      s.put(x+sign*.18,2.437,z+.233,.211,.176,.064,0x665244)
    }
    s.put(x,2.32,z,.746,.937,.51,c,oval)
    s.put(x,2.045,z,.701,.128,.526,0x372d23,disc)
    s.put(x,2.045,z+.27,.127,.094,.034,polish)
    head(s,x,2.987,z,.59,c)
    s.put(x,3.133,z-.025,.395,.213,.425,c,oval)
    if(i===0)s.put(x,3.119,z+.096,.423,.063,.484,c,oval)
  }
}
