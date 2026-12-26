import * as T from 'three'
import {PaintedKit} from '../paintedKit.ts'

// Costumes of the horse theatre as visitors and press describe them in
// 2011-2016: bright wide trousers, embroidered shirts, forelocks, moustaches.
// Colours of single garments are guesses. Figures face +z, feet at y 0.
export const skin=0xc99574,hair=0x3a2a1e,wool=0x5c5a58,crimson=0x8f2a2a,linen=0xe9e4d8,indigo=0x274a86,leather=0x4a2f20,steel=0xaeb4b8,gold=0xc9a13c

export function papakha(k:PaintedKit,y:number,z:number,size=1){
  // Lambskin band, soft red crown falling to one side with a tassel.
  k.turn([[.096*size,y],[.117*size,y+.02],[.122*size,y+.075],[.108*size,y+.115],[0,y+.118]],0,z,wool,1.12,18)
  k.ball(.02,y+.12,z,.095*size,.052*size,.1*size,crimson)
  k.cord([[.06,y+.15,z],[.125,y+.1,z],[.135,y+.03,z]],.02,crimson,6)
  k.ball(.137,y+.01,z,.016,.026,.016,gold,undefined,8)
}
export function moustache(k:PaintedKit,y:number,z:number,long=1){
  for(const s of [-1,1])k.cord([[s*.004,y,z],[s*.032,y-.004,z-.004],[s*.05,y-.03*long,z-.018],[s*.054,y-.072*long,z-.022]],.0085,hair,8)
}
function face(k:PaintedKit,y:number,hat:boolean){
  k.limb([0,y-.16,0],[0,y-.04,.004],.056,.052,skin)
  k.ball(0,y,.004,.079,.112,.095,skin,undefined,18)
  k.ball(0,y-.052,.034,.055,.05,.058,skin)
  k.limb([0,y+.018,.09],[0,y-.022,.114],.009,.016,0xbf8968,8)
  for(const s of [-1,1]){
    k.ball(s*.08,y-.005,-.002,.012,.028,.018,skin,undefined,8)
    k.ball(s*.031,y+.014,.087,.012,.007,.007,0x241a14,undefined,8)
    k.box(s*.032,y+.036,.092,.034,.008,.01,hair,new T.Euler(0,0,-s*.14))
  }
  moustache(k,y-.036,.108,1.25)
  if(hat)papakha(k,y+.042,.002)
  // Shaven head with the long forelock, оселедець, over the left ear.
  else k.cord([[0,y+.11,.02],[.045,y+.112,.03],[.09,y+.06,.02],[.1,y-.03,.012],[.098,y-.09,.01]],.013,hair,12)
}
const sabre=(k:PaintedKit,x:number)=>k.cord([[x,1,.1],[x+.05,.86,-.06],[x+.07,.66,-.26],[x+.06,.5,-.42]],.017,leather,10)

export type Role='otaman'|'guard'|'rider'
export function cossack(role:Role){
  const k=new PaintedKit(),ride=role==='rider',coat=role==='otaman'
  const trousers=role==='rider'?crimson:indigo
  if(ride){
    for(const s of [-1,1]){
      // Astride: thighs along the flanks, boots in the stirrups.
      k.limb([s*.1,.98,-.02],[s*.33,.74,.2],.13,.12,trousers);k.ball(s*.33,.73,.21,.125,.12,.125,trousers)
      k.limb([s*.33,.72,.21],[s*.35,.4,.08],.11,.06,trousers)
      k.limb([s*.35,.5,.1],[s*.36,.18,.06],.056,.05,leather);k.ball(s*.36,.14,.13,.045,.04,.12,leather)
    }
  }else for(const s of [-1,1]){
    k.turn([[.05,.3],[.115,.36],[.165,.5],[.17,.68],[.145,.9],[.11,1]],s*.108,0,trousers,.95)
    k.limb([s*.108,.06,-.005],[s*.108,.36,-.005],.05,.062,leather);k.ball(s*.112,.045,.055,.047,.045,.125,leather)
  }
  k.turn([[.158,.93],[.166,1],[.16,1.08]],0,0,role==='guard'?crimson:0x2f6b4c,.8)
  k.cord([[.13,1.02,.11],[.16,.86,.15],[.155,.68,.14]],.03,role==='guard'?crimson:0x2f6b4c,8)
  k.turn([[.155,1.06],[.186,1.2],[.2,1.34],[.175,1.45],[.07,1.51],[0,1.51]],0,0,coat?0x6d2230:linen,.68)
  if(coat){
    // Zhupan to the knees, light lining at the front edge, gilt clasps.
    k.turn([[.27,.52],[.22,.8],[.165,1.02]],0,-.01,0x6d2230,.82)
    for(const s of [-1,1])k.limb([s*.05,.54,.225],[s*.022,1.44,.105],.012,.012,gold,6)
    for(let i=0;i<5;i++)k.box(0,1.1+i*.075,.137-i*.004,.1,.012,.012,gold)
  }else{
    k.box(0,1.36,.128,.05,.2,.012,crimson);k.box(0,1.465,.07,.1,.022,.05,crimson)
  }
  const sleeve=coat?0x6d2230:linen,arm=(s:number,elbow:readonly number[],hand:readonly number[])=>{
    const shoulder=[s*.185,1.42,0]
    k.ball(s*.185,1.41,0,.078,.075,.075,sleeve)
    k.limb(shoulder,elbow,.066,.07,sleeve);k.ball(elbow[0],elbow[1],elbow[2],.07,.07,.07,sleeve)
    k.limb(elbow,hand,.068,.042,sleeve)
    k.ball(hand[0],hand[1],hand[2],.038,.045,.038,skin)
  }
  if(role==='otaman'){
    // One hand on the sash, the other holds the mace of his office.
    arm(1,[.34,1.18,-.03],[.19,1.03,.14]);arm(-1,[-.31,1.17,.02],[-.27,1.24,.27])
    k.limb([-.27,1.08,.27],[-.27,1.56,.29],.014,.014,leather,8);k.ball(-.27,1.61,.292,.05,.055,.05,gold)
    for(let i=0;i<6;i++){const a=i*Math.PI/3;k.box(-.27+Math.cos(a)*.05,1.61,.292+Math.sin(a)*.05,.016,.075,.016,gold)}
    sabre(k,.2)
  }else if(role==='guard'){
    arm(-1,[-.33,1.2,.03],[-.33,1.33,.24]);arm(1,[.27,1.15,.03],[.24,.94,.08])
    // Спис, about three metres in the reviews.
    k.limb([-.33,.02,.25],[-.33,2.75,.25],.016,.014,0x8a7050,8);k.limb([-.33,2.75,.25],[-.33,3,.25],.03,.002,steel,6)
    k.cord([[-.33,2.72,.25],[-.28,2.66,.25],[-.3,2.5,.25]],.02,crimson,5)
    sabre(k,.18)
  }else{
    arm(1,[.27,1.17,.12],[.1,1.04,.36]);arm(-1,[-.27,1.17,.12],[-.08,1.04,.36])
    sabre(k,.2)
  }
  face(k,1.655,role!=='rider')
  return k.finish()
}

export const horseHip=1.08
/** Bay horse without its legs, saddle blanket and bridle on. */
export function horse(){
  const k=new PaintedKit(),coat=0x5d3520,mane=0x1d1512
  k.ball(0,1.2,0,.29,.32,.72,coat,undefined,20);k.ball(0,1.24,-.5,.285,.33,.36,coat);k.ball(0,1.2,.46,.255,.32,.32,coat)
  k.limb([0,1.28,.52],[0,1.78,.96],.2,.13,coat,14);k.ball(0,1.78,.96,.118,.14,.15,coat)
  k.limb([0,1.82,1],[0,1.58,1.38],.12,.075,coat,12);k.ball(0,1.575,1.39,.072,.08,.075,0x3c241a)
  for(const s of [-1,1]){
    k.limb([s*.06,1.9,.93],[s*.075,2.05,.94],.032,.006,coat,7)
    k.ball(s*.1,1.76,1.1,.014,.02,.022,0x0e0b0a,undefined,8)
    k.cord([[s*.082,1.6,1.33],[s*.17,1.62,.9],[s*.13,1.6,.36]],.009,leather,8)
  }
  for(let i=0;i<9;i++){const t=i/8;k.box(.015,1.98-t*.52,.84-t*.42,.05,.19,.12,mane,new T.Euler(.75,0,.12))}
  k.cord([[0,1.36,-.8],[0,1.28,-.98],[0,.95,-1.06],[0,.62,-1.03]],.062,mane,10)
  k.turn([[.3,1.12],[.31,1.3],[.2,1.5],[0,1.53]],0,-.04,crimson,1.05)
  k.ball(0,1.55,-.04,.17,.06,.27,leather)
  return k.finish()
}
/** One leg, hung from the hip at y 0. */
export function horseLeg(back:boolean){
  const k=new PaintedKit(),coat=0x5d3520,b=back?-.1:0
  k.limb([0,.05,0],[0,-.48,b*.6],.125,.062,coat);k.ball(0,-.5,b*.6,.064,.075,.068,coat,undefined,10)
  k.limb([0,-.5,b*.6],[0,-.95,back?.02:.01],.05,.036,0x2c1a13);k.limb([0,-.94,.015],[0,-1.075,.045],.043,.066,0x191413)
  return k.finish()
}
export const cloth=new T.MeshStandardMaterial({vertexColors:true,roughness:.86,side:T.DoubleSide})
