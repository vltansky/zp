import {khmelnytsky,unityHill} from './unityHill.ts'
import {champion,trio} from './labourGlory.ts'
import {mourning,winter,voliStone,eternalBowl,grave,register} from './memorialCourts.ts'
import {metalTree,memoryFrames} from './metalTree.ts'
import {universityMemorial} from './universityMemorial.ts'
import {liquidator,paratroop,borderGuard} from './squareMemorials.ts'
import {kombat} from './kombat.ts'
import {drawFortress} from './labourFortress.ts'
import {drawIlyushin} from './ilyushin.ts'
import * as T from 'three'
import type {RegisterLandmark,Site} from './landmarks.ts'
import type {World} from './geography.ts'
import {monuments,secondarySites} from './monumentPlan.ts'
import {pole,summit} from './unityPlan.ts'
import {fortressRing} from './labourFortressPlan.ts'
import {ilyushin} from './labourParkMemory.ts'

const sphere=new T.SphereGeometry(.5,14,10)
const stone=new T.DodecahedronGeometry(.55)
const drum=new T.CylinderGeometry(.5,.5,1,20)
const sleeve=new T.CylinderGeometry(.42,.57,1,12)
const shaft=new T.CylinderGeometry(.25,.67,1,4,1,false,Math.PI/4)
const bronze=0x51473a,patina=0x42514b,granite=0x635250,black=0x302d30,marble=0xe2ded1
const axis=new T.Vector3(0,0,1)
const tilt=(a:number)=>new T.Quaternion().setFromAxisAngle(axis,a)

export function head(s:Site,x:number,y:number,z:number,k:number,c:number){
  s.put(x,y-.31*k,z,.34*k,.42*k,.33*k,c,sleeve)
  s.put(x,y,z,.52*k,.66*k,.58*k,c,sphere)
  s.put(x,y-.12*k,z+.08*k,.41*k,.41*k,.44*k,c,sphere)
  s.put(x,y-.02*k,z+.29*k,.084*k,.18*k,.115*k,c,sphere)
  for(const d of [-1,1]){
    s.put(x+d*.24*k,y-.03*k,z,.09*k,.17*k,.11*k,c,sphere)
    s.put(x+d*.096*k,y+.06*k,z+.253*k,.19*k,.05*k,.08*k,c,sphere)
  }
}

function statue(s:Site,prince:boolean){
  const c=prince?patina:0x99938a,trim=prince?bronze:0x7d7770
  s.put(0,1.28,0,2.32,1.96,1.98,prince?granite:0x8c6d62)
  s.put(0,2.31,0,2.53,.15,2.13,black)
  s.put(0,1.36,1,1.63,.48,.058,black)
  for(const d of [-1,1]){
    const ankle=d*.57,z=d*.35
    s.put(ankle,2.49,z+.135,.39,.23,.76,c,sphere)
    s.bar(ankle,2.49,z,d*.42,3.77,z,.39,c,sleeve)
    s.bar(d*.42,3.68,z,d*.31,4.88,0,.55,c,sleeve)
    s.put(d*.42,3.75,z,.51,.57,.51,c,sphere)
    s.put(d*.69,6.06,0,.5,.56,.63,c,sphere)
  }
  s.put(0,4.89,0,1.06,.93,.85,c,sphere)
  s.put(0,5.59,0,1.39,1.35,.9,c,sleeve,undefined,0,tilt(Math.PI))
  s.put(0,6.05,0,1.72,.63,.98,c,sphere)
  s.put(0,5.09,0,1.29,.18,.88,trim,drum)
  s.put(0,5.1,.44,.21,.18,.06,bronze)
  head(s,0,6.86,.11,1.23,c)
  if(prince){
    s.put(0,4.69,0,1.41,.72,1.13,c,sleeve)
    for(let i=-5;i<=5;i++){
      s.bar(i*.126,6.08,-.25,i*.22,2.85,-.89-.1*Math.cos(i*3),.33,i%2?patina:0x3a4540,sleeve)
    }
    s.put(.13,7.23,.06,.35,.23,.51,trim,sphere)
    for(const d of [-1,1]){
      s.bar(0,6.73,.48,d*.22,6.57,.43,.058,trim)
      s.bar(d*.68,6.1,0,d*.87,5.36,.16,.42,c)
      s.bar(d*.87,5.36,.16,d*.59,5.19,.61,.34,c)
      s.put(d*.59,5.19,.61,.34,.37,.35,c,sphere)
    }
    s.put(-.59,5,.66,.61,.08,.12,trim)
    s.put(-.59,3.77,.66,.165,2.48,.08,0x697268)
  }else{
    s.put(0,7.18,.05,.82,.28,.89,c,sphere)
    s.put(0,7.12,.14,.91,.1,1,c,drum)
    s.bar(.69,6.08,0,1.21,6.39,.4,.4,c)
    s.bar(1.21,6.39,.4,.34,7.01,.66,.32,c)
    s.put(.18,7.02,.66,.55,.2,.29,c,sphere)
    s.bar(-.68,6.08,0,-.94,5.31,.09,.42,c)
    s.bar(-.94,5.31,.09,-.94,5.01,.73,.34,c)
    s.put(-.94,5,.74,.38,.4,.34,c,sphere)
    s.bar(-.93,2.36,.8,-.93,5.65,.8,.1,trim)
  }
}

function aviators(s:Site){
  s.put(0,.62,0,4.5,.57,3.9,black)
  for(const d of [-1,1]){
    s.bar(d*.97,.9,-.8,d*.28,5.2,.57,1.55,marble,sleeve)
    s.put(d*1.6,1.14,.67,1.07,.53,.14,black)
  }
  const green=0x506340
  // The propeller and wings belong to a single fixed display pose.
  const pitch=new T.Quaternion().setFromAxisAngle(new T.Vector3(1,0,0),-.32)
  const part=(x:number,y:number,z:number,w:number,h:number,d:number,c:number,a=0)=>{
    const p=new T.Vector3(x,y,z).applyQuaternion(pitch)
    s.put(p.x,5.53+p.y,p.z,w,h,d,c,sphere,undefined,0,pitch.clone().multiply(tilt(a)))
  }
  part(0,0,0,1.56,1.65,8.45,green)
  part(0,.66,.44,1.09,.93,2.35,0x303f46)
  part(0,-.35,.72,10.3,.38,2.34,green)
  part(0,.15,-3.46,3.8,.22,1.26,green)
  part(0,.61,-3.45,.26,1.88,1.37,green)
  part(0,0,3.17,1.34,1.38,1.72,green)
  part(0,0,4,.7,.7,.89,0xb23a28)
  for(let i=0;i<3;i++){
    const a=i*2*Math.PI/3
    part(-Math.sin(a)*.87,Math.cos(a)*.87,4,.21,1.64,.12,black,a)
  }
}

function ladle(s:Site){
  s.put(0,.51,0,5.08,.41,2.36,black)
  const lip=new T.CylinderGeometry(1.04,.82,1.91,24,1,true)
  const pose=tilt(-1.96)
  s.put(-.76,2.53,0,1,1,1,0x655450,lip,undefined,0,pose)
  s.put(-1.59,2.87,0,1.72,.21,1.72,black,drum,undefined,0,pose)
  s.put(.05,2.2,0,2.08,.13,2.08,black,drum,undefined,0,pose)
  s.put(.105,2.18,0,1.91,.11,1.91,0xbb3721,drum,undefined,0,pose)
  for(const d of [-1,1]){
    s.put(-.76,1.63,d*.89,.39,1.95,.22,granite)
    s.put(-.76,2.53,d*1.02,.56,.56,.31,black,sphere)
  }
  s.bar(.03,1.99,0,.46,.77,0,.69,0xd73722,sleeve)
  s.put(.62,.72,0,2.97,.24,1.35,0xc42e16,sphere)
  for(let i=-3;i<=3;i++){
    const x=1.64+i*.18,y=2.78-.08*Math.abs(i)
    s.bar(1.53,.7,.41,x,y,.41,.078,0xe0a42f)
    for(let k=0;k<6;k++)s.put(x+.062*(-1)**k,y+k*.11,.41,.15,.26,.15,0xf7c746,sphere,undefined,0,tilt(-.47*(-1)**k))
  }
}

function industry(s:Site){
  const panels=[0xa4a8a8,0x858983,0x686c6d,0xb4af9d,0x858f97]
  s.put(0,.57,0,2.09,.49,2.09,black)
  s.put(0,.88,0,1.82,.16,1.82,granite)
  const cone=new T.CylinderGeometry(.028,1.055,7.08,4,1,false,Math.PI/4)
  s.put(0,4.47,0,1,1,1,0x61666a,cone)
  for(let side=0;side<4;side++){
    const a=side*Math.PI/2,c=Math.cos(a),d=Math.sin(a)
    const angle=new T.Quaternion().setFromEuler(new T.Euler(-.102,a,0,'YXZ'))
    for(let j=0;j<15;j++){
      const r=.746-.0484*(j+.5),n=j<7?3:j<12?2:1
      for(let i=0;i<n;i++){
        const u=r*((2*i+1)/n-1)
        s.put(u*c+r*d,1.165+j*.47,r*c-u*d,2*(r-.026)/n-.012,.455,.045,
          panels[(j*3+i*2+side)%panels.length],undefined,undefined,0,angle)
      }
    }
  }
}

const carving=new T.SphereGeometry(.5,8,6)
const column=new T.CylinderGeometry(.5,.5,1,8,1,false,Math.PI/8)

function pioneer(s:Site,skirt:boolean,top=false){
  const white=0xeae7df
  s.put(0,.68,0,.29,.38,.21,white,sleeve,undefined,0,tilt(Math.PI))
  s.put(0,.82,0,.36,.15,.23,white,carving)
  s.put(0,.91,0,.106,.15,.105,white,drum)
  s.put(0,1.045,.014,.21,.267,.219,white,carving)
  s.put(0,1.11,-.015,.226,.166,.237,marble,carving)
  s.put(0,1.038,.123,.047,.063,.042,white,carving)
  if(skirt){
    s.put(0,.459,0,.38,.28,.29,white,sleeve)
    s.put(0,1.017,-.107,.175,.2,.113,marble,carving)
  }
  for(const d of [-1,1]){
    const x=d*(top?.09:.176),z=d*.064
    s.bar(.067*d,.59,0,.117*d,.304,z,.14,white,sleeve)
    s.bar(.117*d,.317,z,x,.067,z,.099,white,sleeve)
    s.put(x,.045,z+.035,.106,.094,.194,white,carving)
    const raised=top&&d>0,elbow=raised?1.02:.73
    const hand=raised?1.25:top?.45:skirt?.68:.63
    const reach=top?.237:skirt?.276:.366
    s.bar(.136*d,.82,0,.244*d,elbow,.031,.104,white)
    s.bar(.244*d,elbow,.031,reach*d,hand,.092,.076,white)
    s.put(reach*d,hand,.092,.092,.118,.099,white,carving)
  }
}

function friendship(s:Site,width:number){
  const origin=s.local,r=width/2
  // The former basin now holds soil. Its continuous rim sets the collision
  // radius, including the flowerbed rather than just the central plinth.
  const rim=new T.LatheGeometry([[r-.29,.19],[r-.28,.36],[r-.3,.42],[r-.25,.47],
    [r-.06,.47],[r,.425],[r,.37],[r-.05,.35],[r-.05,-.56]].reverse().map(([x,y])=>new T.Vector2(x,y)),64)
  s.put(0,0,0,1,1,1,0xd3c6b8,rim)
  s.put(0,.085,0,width-.42,.357,width-.42,0x574336,new T.CylinderGeometry(.5,.5,1,64))
  for(let i=0;i<36;i++){
    const a=i*Math.PI/18,rad=i%2?2.1:2.65
    const x=rad*Math.sin(a),z=rad*Math.cos(a)
    s.put(x,.352,z,.57,.365,.54,i%2?0x596338:0x6c733b,carving)
    if(i%3===0){
      s.bar(x,.43,z,x,.883,z,.047,0x675342)
      s.put(x,.89,z,.487,.523,.484,0x687b44,carving)
    }else for(let k=0;k<4;k++)s.put(x+.128*Math.cos(k*1.57),.499,z+.128*Math.sin(k*1.57),
      .115,.099,.121,i%2?0xbc4759:0xe3c4a5,carving)
  }
  for(const [y,d,h] of [[.475,2.55,.475],[.729,2.68,.113],[1.003,2.22,.456],[1.25,2.37,.097],
    [1.341,2.18,.102],[1.67,.98,.588],[2.13,.792,.487],[2.463,.971,.182],[2.595,1.038,.089],
    [2.725,.754,.176],[2.851,.593,.093]])s.put(0,y,0,d,h,d,marble,column)
  for(let i=0;i<24;i++){
    const a=i*Math.PI/12,x=Math.sin(a),z=Math.cos(a)
    s.bar(.361*x,2,z*.361,.448*x,2.47,.448*z,.057,marble)
  }
  for(let i=0;i<12;i++){
    const a=Math.floor(i/2)*Math.PI/3+(i%2?.193:-.193)
    s.local=origin.clone().multiply(new T.Matrix4().makeRotationY(a)).multiply(new T.Matrix4().makeTranslation(0,1.386,.793))
    pioneer(s,i%2===0)
  }
  s.local=origin.clone().multiply(new T.Matrix4().makeTranslation(0,2.896,0)).multiply(new T.Matrix4().makeRotationY(1.17))
  pioneer(s,false,true)
  s.local=origin
}

function nativity(s:Site){
  s.put(0,-.14,0,1.88,.51,1.45,granite)
  s.put(0,.263,0,1.29,.337,.981,black)
  s.put(0,1.31,0,1.39,2.161,.926,0x827369,stone)
  s.put(0,1.375,.451,.663,.762,.073,black)
  s.put(0,1.442,.495,.051,.398,.028,0xc7b083)
  s.put(0,1.521,.495,.241,.055,.028,0xc7b083)
  for(const d of [-1,1]){
    s.bar(-.88,.477,d*.666,.88,.477,d*.666,.034,black)
    s.bar(d*.88,.477,-.666,d*.88,.477,.666,.034,black)
    for(const z of [-.666,.666]){
      s.bar(d*.88,.09,z,d*.88,.638,z,.083,black)
      s.put(d*.88,.651,z,.114,.114,.114,bronze,carving)
    }
  }
}

function sculpture(s:Site,{form,width:w,depth:d}:typeof monuments[number]|typeof secondarySites[number]){
  if(form==='khmelnytsky')return khmelnytsky(s)
  if(form==='trio')return trio(s,head)
  if(form==='champion')return champion(s,head)
  if(form==='mourning')return mourning(s)
  if(form==='winter')return winter(s)
  if(form==='voliStone')return voliStone(s)
  if(form==='eternalBowl')return eternalBowl(s)
  if(form==='grave')return grave(s)
  if(form==='register')return register(s)
  if(form==='memoryFrames')return memoryFrames(s)
  if(form==='metalTree')return metalTree(s)
  if(form==='university')return universityMemorial(s)
  if(form==='liquidator')return liquidator(s)
  if(form==='paratroop')return paratroop(s)
  if(form==='borderGuard')return borderGuard(s)
  if(form==='kombat')return kombat(s,w,d)
  if(form==='friendship')return friendship(s,w)
  if(form==='nativity')return nativity(s)
  if(form==='stone'){
    s.put(0,w*.84,0,w,w*2.45,d,0x95877a,stone)
    return
  }
  s.put(0,-.21,0,w,.78,d,granite)
  s.put(0,.26,0,w*.92,.17,d*.92,black)
  switch(form){
    case 'industry':return industry(s)
    case 'prince':case 'steel':return statue(s,form==='prince')
    case 'ladle':return ladle(s)
    case 'aviators':return aviators(s)
    case 'holodomor':
      s.put(-.39,2.27,0,1.77,3.89,.6,black)
      s.put(-.39,3.19,.405,.52,5.79,.39,marble)
      s.put(-.39,4.6,.405,2.85,.51,.39,marble)
      s.put(1.04,1.06,.27,.71,1.52,.61,bronze,sleeve)
      head(s,1.04,1.93,.31,.55,bronze)
      s.put(1.04,1.91,.22,.39,.53,.39,bronze,sphere)
      for(const i of [-1,1])s.bar(1.04+i*.26,1.57,.29,1.04,1.35,.68,.137,bronze)
      break
    case 'cross':
      s.put(0,1.77,0,.28,2.95,.26,granite)
      s.put(0,2.47,0,1.65,.28,.26,granite)
      break
    case 'bust':
      s.put(0,1.09,0,.78,1.56,.66,granite)
      s.put(0,1.48,.33,.51,.26,.04,black)
      s.put(0,1.91,0,.92,.13,.77,black)
      s.put(0,2.18,0,.84,.55,.53,bronze,sleeve,undefined,0,tilt(Math.PI))
      s.put(0,2.34,0,1.14,.43,.59,bronze,sphere)
      head(s,0,2.88,.04,.82,bronze)
      s.put(0,3.09,-.04,.49,.24,.51,bronze,sphere)
      for(const i of [-1,1])s.bar(0,2.78,.27,i*.13,2.74,.26,.051,bronze)
      break
    case 'stele':case 'obelisk':
      s.put(0,.57,0,w*.76,.5,d*.74,granite)
      if(form==='stele')s.put(0,1.92,0,w*.71,2.31,.39,black)
      else s.put(0,2.69,0,w*.65,3.89,w*.65,granite,shaft)
      s.put(0,1.7,form==='stele'?.2:w*.25,.47,.69,.07,0xa78d62)
      break
    case 'egg':
      s.put(0,.62,0,1.69,1.15,1.48,0x8d7669,stone)
      s.put(0,1.57,0,.9,1.16,.9,0x9e211f,sphere)
      s.put(0,1.57,0,.91,.21,.91,black,drum)
      for(let i=0;i<24;i++){
        const a=i*Math.PI/12
        s.put(.457*Math.sin(a),1.57+.046*(-1)**i,.457*Math.cos(a),.083,.08,.08,marble,sphere)
      }
  }
}

export function monumentSites(w:World,site:()=>Site,add:RegisterLandmark){
  // Bound each site separately so distant sculptures outside the frustum
  // don't force the entire city's instances into every reflection pass.
  // Share the wall's batches so individual panels do not multiply draw calls.
  add('unity-hill',[summit,pole],52,out=>unityHill(w,site(),out))
  add('labour-fortress',fortressRing,8,out=>{
    const s=site();drawFortress(w,s);s.finish(out)
  })
  add('ilyushin',[ilyushin.p],25,out=>{
    const s=site();drawIlyushin(w,s);s.finish(out)
  })
  for(const form of ['grave','register'] as const){
    const sites=secondarySites.filter(m=>m.form===form)
    add('monuments-'+form,sites.map(m=>m.p),12,out=>{
      const court=site()
      for(const m of sites){
        court.at(m.p[0],w.ground(...m.p),m.p[1],m.yaw)
        sculpture(court,m)
      }
      court.finish(out)
    })
  }
  for(const m of monuments)add('monument-'+m.node,[m.p],Math.hypot(m.width,m.depth)+6,group=>{
    const s=site()
    s.at(m.p[0],w.ground(...m.p),m.p[1],m.yaw)
    sculpture(s,m)
    s.finish(group)
  })
}
