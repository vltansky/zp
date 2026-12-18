import * as T from 'three'
import type {Site} from './landmarks.ts'

const pale=0xd3c9b8,stone=0x958c82,slate=0x524e4c
const orb=new T.SphereGeometry(.5,12,9)
const base=new T.CylinderGeometry(.39,.56,1,4,1,false,Math.PI/4)
const taper=new T.CylinderGeometry(.29,.64,1,4,1,false,Math.PI/4)
const bowl=new T.CylinderGeometry(.5,.43,1,24)
const axis=new T.Vector3(0,0,1)
const tilt=(a:number)=>new T.Quaternion().setFromAxisAngle(axis,a)

export function winter(s:Site){
  s.put(0,-.12,0,2.78,.49,2.43,stone)
  s.put(0,.26,0,2.38,.28,2.14,pale)
  s.put(0,1.87,0,1.17,3,1.12,pale)
  s.put(0,3.37,0,1.18,.034,1.13,stone)
  s.put(0,.81,.57,.97,.39,.036,0xb7ab9a)
  for(let i=0;i<3;i++)s.put(0,.7+i*.114,.59,.78-.11*i,.035,.02,slate)
  s.put(0,3.75,0,1.16,.77,1.09,pale)
  s.put(0,4.11,0,1.26,.42,.9,pale,orb)
  s.put(0,4.31,0,.36,.45,.41,pale)
  s.put(0,4.64,.04,.51,.71,.59,pale,orb)
  s.put(0,4.87,-.02,.55,.32,.57,0xb7ad9d,orb)
  s.put(0,4.61,.338,.09,.17,.11,pale,orb)
  s.put(0,4.42,.23,.39,.29,.29,0xb1a591,orb)
  for(const sign of [-1,1]){
    s.put(sign*.105,4.716,.312,.178,.04,.047,stone,orb)
    s.put(sign*.098,4.523,.348,.24,.069,.071,stone,orb,undefined,0,tilt(-sign*.22))
    s.bar(sign*.25,4.22,.49,0,3.88,.56,.045,0xbdb29f)
  }
}

export function mourning(s:Site){
  s.put(0,-.13,0,5,.76,4.42,slate)
  s.put(0,.4,0,4.53,.33,4.05,stone)
  for(let i=0;i<17;i++){
    const x=1.8*Math.sin(41*i)
    s.bar(x,.58,1.38,x+.12,.59,1.91,.023,0x3d5233)
    s.put(x,.61,1.31+.19*Math.sin(7*i),.14,.123,.14,i%3?0x912823:0xe8e3d4,orb)
  }
  const robe=0x76685b,fold=0x62564d
  s.put(0,3.44,0,2.61,5.91,1.96,robe,base)
  s.put(0,6.24,.02,2.24,1.46,1.68,robe,orb)
  for(let i=-3;i<=3;i++)s.bar(i*.226,.61,.7,i*.13,5.86,.51,.138,i%2?fold:robe)
  s.put(0,6.92,.1,.76,.91,.78,robe)
  s.put(0,7.47,.16,1.35,1.74,1.29,robe,orb)
  s.put(0,7.35,.52,1.02,1.36,1,0x998575,orb)
  s.put(0,7.29,1.02,.15,.31,.18,robe,orb)
  for(const sign of [-1,1]){
    s.put(sign*.21,7.51,.97,.31,.061,.08,fold,orb,undefined,0,tilt(sign*.09))
    s.bar(sign*.41,8,.41,sign*.91,6.2,-.08,.59,robe)
  }
  s.bar(-.84,6.13,.25,-.98,4.98,.65,.64,robe)
  s.bar(-.98,4.98,.65,-.16,5.99,.97,.44,robe)
  s.put(-.11,6.06,.92,.42,.71,.36,0x927d69,orb,undefined,0,tilt(-.48))
  s.bar(.86,6.08,.26,.96,3.16,.49,.56,robe)
  s.put(.95,3.01,.53,.31,.71,.32,0x927d69,orb)
  // Folded drapery behind the figure retains its silhouette from the path.
  for(let i=0;i<10;i++){
    const x=.27+i*.309
    s.put(x,6.68+.42*Math.sin(i*.72),-.55+.31*Math.cos(i*.77),.38,2.63+.48*Math.sin(i*.7),.58,i%3?robe:fold)
  }
}

export function register(s:Site){
  s.put(0,.02,0,2.04,.55,1.2,slate)
  s.put(0,.93,0,1.99,1.38,.67,stone)
  s.put(0,1.57,0,2.03,.12,.76,pale)
  for(const sign of [-1,1]){
    s.put(sign*.495,.94,.35,.95,1.04,.061,0x766e65)
    for(let row=0;row<11;row++)s.put(sign*.495,1.36-row*.086,.39,.77-.06*(row%3),.015,.02,0xbeb3a5)
  }
}

export function eternalBowl(s:Site){
  s.put(0,-.17,0,4.86,.64,4.86,slate)
  s.put(0,.18,0,4.86,.082,4.86,stone)
  s.put(0,.27,0,2.12,.14,2.12,slate)
  for(const sign of [-1,1]){
    s.put(sign*.97,.402,0,.18,.19,2.12,pale)
    s.put(0,.402,sign*.97,1.76,.19,.18,pale)
  }
  s.put(0,.365,0,1.1,.08,1.1,0x302c28,bowl)
}
export function voliStone(s:Site){
  for(let i=0;i<3;i++)s.put(0,i*.22-.12,0,4.44-i*.55,i?.22:.49,4.44-i*.55,stone)
  s.put(0,1.73,0,4.32,2.74,4.32,0x887e72,taper)
  s.put(0,3.14,0,1.94,.2,1.94,stone)
  s.put(0,7.76,0,1.87,9.13,1.87,0x837669,base)
  s.put(0,1.39,1.44,1.44,1.03,.09,slate,undefined,undefined,0,new T.Quaternion().setFromAxisAngle(new T.Vector3(1,0,0),-.36))
}
export function grave(s:Site){
  s.put(0,-.06,0,2.32,.42,1.2,slate)
  s.put(0,.193,0,2.1,.094,1.02,stone)
  s.put(0,.256,0,1.49,.058,.76,0x575354)
}
