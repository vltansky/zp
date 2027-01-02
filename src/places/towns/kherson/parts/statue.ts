import * as T from 'three'
import type {Site} from '../../../../landmarks.ts'

const metal=new T.MeshStandardMaterial({roughness:.5,metalness:.35})
const skirt=new T.CylinderGeometry(.34,.5,1,12),chest=new T.CylinderGeometry(.5,.37,1,12)
const ball=new T.SphereGeometry(.5,12,8),limb=new T.CylinderGeometry(.4,.5,1,8)
type Spot=readonly [x:number,y:number,z:number]
interface Look{h:number;tint:number;
  /** A long open coat, or bare legs under a short skirt with a cloak behind. */
  dress:'coat'|'armour'}

/** An anonymous standing bronze in the local frame of the site. It looks along +z. */
export function statue(s:Site,[x,y,z]:Spot,{h,tint,dress}:Look){
  const part=(u:number,level:number,v:number,a:number,b:number,c:number,geo:T.BufferGeometry)=>
    s.put(x+u*h,y+level*h,z+v*h,a*h,b*h,c*h,tint,geo,metal)
  const bone=(a:Spot,b:Spot,d:number)=>
    s.bar(x+a[0]*h,y+a[1]*h,z+a[2]*h,x+b[0]*h,y+b[1]*h,z+b[2]*h,d*h,tint,limb)
  const coat=dress==='coat'
  // One leg carries the weight, the other stands forward.
  bone([.07,.5,0],[.075,.02,-.01],.12);bone([-.06,.5,0],[-.09,.27,.05],.125);bone([-.09,.27,.05],[-.09,.02,.04],.1)
  part(.075,.025,.03,.09,.05,.17,ball);part(-.095,.025,.09,.09,.05,.17,ball)
  part(0,.66,0,.27,.34,.19,chest)
  part(0,.81,0,.31,.11,.18,ball)
  bone([0,.8,0],[0,.9,.01],.09)
  part(0,.925,.015,.115,.15,.135,ball)
  part(0,.95,-.005,.14,.12,.14,ball)
  if(coat){
    // The skirts of the coat hang open in front and reach the knees.
    part(0,.4,-.045,.33,.36,.17,skirt)
    for(const k of [-1,1])bone([k*.1,.58,.05],[k*.15,.25,.05],.08)
    bone([-.11,.79,.09],[.1,.54,.1],.035)
    for(const k of [-1,1])part(k*.145,.835,0,.1,.045,.13,ball)
    bone([.15,.79,0],[.2,.6,-.01],.085);bone([.2,.6,-.01],[.12,.52,.12],.075)
    bone([-.15,.79,0],[-.2,.61,0],.085);bone([-.2,.61,0],[-.17,.45,.08],.075)
    bone([.17,.52,-.02],[.24,.14,-.13],.025)
  }else{
    part(0,.47,0,.28,.16,.2,skirt)
    part(0,.55,0,.27,.04,.2,chest)
    // The cloak falls from the shoulders to the heels.
    part(0,.48,-.105,.33,.68,.07,skirt)
    bone([-.14,.83,.06],[.15,.8,-.06],.09)
    bone([.15,.79,0],[.21,.61,.02],.085);bone([.21,.61,.02],[.2,.46,.12],.075)
    bone([-.15,.79,0],[-.22,.63,-.02],.085);bone([-.22,.63,-.02],[-.13,.53,.08],.075)
    bone([.2,.52,.12],[.2,.03,.14],.03);bone([.14,.45,.125],[.26,.45,.125],.03)
  }
}
