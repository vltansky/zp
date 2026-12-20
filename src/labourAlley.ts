import {forged} from './parkFinish.ts'
import * as T from 'three'
import {random,type World} from './geography.ts'
import type {Site} from './landmarks.ts'
import {artFrames,medianX,medians} from './labourParkPlan.ts'

const bar=new T.BoxGeometry()
const shrub=new T.IcosahedronGeometry(.5,0)
const wheel=new T.TorusGeometry(.5,.052,4,20)
const bronze=0x796e59,iron=0x3b342d,edge=0xcbb388

// Five 1.8 x 2.4 m open iron pictures. Keep the faces open so a second
// player standing behind a frame can pose in it. See docs/places/balka-raduga.md.
const boss=new T.SphereGeometry(.5,10,7)
const cylinder=new T.CylinderGeometry(.5,.5,1,24)
const gold=0xe1bf7e
const up=new T.Vector3(0,1,0)
// Lettered ribbon photographed above the map on opening day.
function ribbon(s:Site){
  const canvas=document.createElement('canvas')
  canvas.width=768;canvas.height=160
  const g=canvas.getContext('2d')!
  g.font='bold 64px Georgia, serif'
  g.textAlign='center'
  const text='Я ♥ ЗАПОРІЖЖЯ'
  for(let i=0;i<text.length;i++){
    const u=(i-(text.length-1)/2)*55
    g.save()
    g.translate(384+u,88+.00035*u*u)
    g.rotate(.0007*u)
    g.fillStyle='#625441';g.fillRect(-28,-68,56,91)
    g.fillStyle='#c1a570';g.fillRect(-28,-66,56,4);g.fillRect(-28,16,56,4)
    g.fillStyle='#32261a';g.fillText(text[i],2,4)
    g.fillStyle='#efcf91';g.fillText(text[i],0,0)
    g.restore()
  }
  const map=new T.CanvasTexture(canvas)
  map.colorSpace=T.SRGBColorSpace
  s.put(0,2.026,.062,1.66,.35,1,0xffffff,new T.PlaneGeometry(),
    new T.MeshStandardMaterial({map,alphaTest:.5,metalness:.24,roughness:.61}))
}

function picture(s:Site,index:number){
  const line=(x:number,y:number,u:number,v:number,d=.026,c=bronze,z=0)=>{
    const dir=new T.Vector3(u-x,v-y,0)
    s.put((x+u)/2,(y+v)/2,z,d,dir.length(),d,c,bar,forged,0,new T.Quaternion().setFromUnitVectors(up,dir.normalize()))
  }
  const rivet=(x:number,y:number,d=.036,z=.059)=>s.put(x,y,z,d,d,d,gold,boss,forged)
  const trace=(points:number[][],d=.014,c=edge,z=.043)=>{
    for(let i=1;i<points.length;i++)line(points[i-1][0],points[i-1][1],points[i][0],points[i][1],d,c,z)
  }
  const ring=(x:number,y:number,d:number,c=edge)=>s.put(x,y,.04,d,d,.38,c,wheel,forged)
  const plate=(points:number[][],c=bronze)=>{
    const shape=new T.Shape(points.map(([x,y])=>new T.Vector2(x,y)))
    const panel=new T.ExtrudeGeometry(shape,{depth:.027,bevelEnabled:true,bevelThickness:.005,bevelSize:.004,bevelSegments:1})
    // ExtrudeGeometry writes planar UVs in metres, so all plates share a patina scale.
    s.put(0,0,-.014,1,1,1,c,panel,forged)
    trace([...points,points[0]],.012,edge,.023)
  }
  for(const inset of [0,.074]){
    const r=.88-inset,h=2.38-inset
    for(const side of [-r,r])line(side,.04,side,h,inset?.018:.035)
    for(const y of [.04+inset,h])line(-r,y,r,y,.032)
  }
  for(const side of [-.87,.87]){
    s.put(side,.047,0,.14,.12,.4,iron,bar,forged)
    for(let j=0;j<10;j++)rivet(side,.18+j*.232,.023,.021)
  }
  s.put(.63,2.31,.032,.46,.175,.027,edge,bar,forged)
  for(const x of [.425,.835])for(const y of [2.25,2.37])rivet(x,y,.015,.048)
  for(let i=0;i<5;i++){
    const a=i*Math.PI*.4
    line(.49,2.31,.49+.055*Math.sin(a),2.31+.055*Math.cos(a),.012,gold,.049)
  }
  for(const y of [2.3,2.33])line(.565,y,.79,y,.009,bronze,.049)
  if(index===0){
    // Ukraine, with a raised marker for Zaporizhzhia.
    plate([[-.79,1.14],[-.6,1.36],[-.22,1.28],[.06,1.43],[.19,1.32],[.34,1.36],
      [.43,1.21],[.75,1.16],[.79,.94],[.63,.92],[.51,.74],[.21,.65],[.4,.53],
      [.15,.39],[.06,.56],[-.12,.68],[-.3,.53],[-.26,.82],[-.49,1],[-.73,.92]])
    ribbon(s)
    ring(.34,.84,.09)
    for(const side of [-1,1])line(0,2.08,side*.8,1.95,.095)
  }else if(index===1){
    // The oak, writing stump and curled scroll in the opening photograph.
    plate([[-.82,.12],[-.63,.41],[-.66,1.36],[-.39,1.38],[-.36,.42],[-.11,.12]])
    const rnd=random(7261)
    for(let i=0;i<14;i++){
      const x=-.63+i*.019
      trace([[x+(i-7)*.019,.17],[x,.48],[x-.027,.86],[x,1.26]],.009,i%3?edge:iron,.028+rnd()*.018)
    }
    for(let i=0;i<6;i++){
      const x=-.76+i*.27,y=1.57+.12*(i%3)
      trace([[-.52,1.16],[x-.1,y],[x,2.28]],.064)
      trace([[-.52,1.16],[x-.1,y],[x,2.28]],.012,gold,.038)
      for(let j=0;j<3;j++){
        const u=x+(j%2?-.21:.088),v=y+j*.18
        line(x-.07,v-.06,u,v+.168,.02)
        for(const a of [-1,1])s.put(u+a*.028,v+.16,.02,.108,.061,.036,edge,boss,forged,0,
          new T.Quaternion().setFromAxisAngle(new T.Vector3(0,0,1),a*.68))
      }
    }
    s.put(.39,.421,.082,.54,.75,.43,bronze,cylinder,forged)
    for(let j=-9;j<=9;j++){
      const a=j*.16,x=.39+.264*Math.sin(a)
      line(x,.073,x+.008,.794,.013,j%3?edge:iron,.081+.217*Math.cos(a))
    }
    s.put(.39,.817,.17,.51,.025,.36,edge,bar,forged)
    for(const x of [.16,.62]){
      s.put(x,.87,.17,.116,.36,.116,edge,cylinder,forged,0,new T.Quaternion().setFromAxisAngle(new T.Vector3(1,0,0),Math.PI/2))
      s.put(x,.87,.355,.084,.084,.015,iron,boss,forged)
    }
    trace([[.37,.83],[.55,1.09],[.68,1.43]],.022,gold,.18)
    trace([[.53,1.06],[.51,1.21],[.68,1.43],[.64,1.22],[.53,1.06]],.023,edge,.18)
  }else if(index===2){
    // Zaporozhets, front three-quarter view.
    plate([[-.72,.6],[-.62,1.13],[-.42,1.33],[.34,1.29],[.73,1.04],[.76,.48],[.52,.32],[-.55,.4]])
    line(-.63,1.05,-.41,1.68,.06)
    line(-.41,1.68,.21,1.63,.068)
    line(.21,1.63,.44,1.19,.055)
    line(-.22,1.65,-.14,1.22,.04)
    for(const x of [-.49,.51]){
      s.put(x,.38,.04,.38,.43,.089,iron,boss,forged)
      for(const d of [.39,.27,.156])s.put(x,.38,.088,d*.81,d,.21,edge,wheel,forged)
      rivet(x,.38,.069,.093)
    }
    trace([[-.63,1.05],[.022,.83],[.685,.88]],.021)
    trace([[-.31,1.19],[-.31,.57],[.019,.46],[.019,.82]])
    line(.08,.465,.61,.518,.026,edge,.05)
    for(let i=0;i<6;i++)line(-.47+i*.087,.12,-.67+i*.087,.35,.027)
    for(const x of [-.05,.61])ring(x,.9,.16)
    for(let i=0;i<4;i++)line(.09,.55+i*.045,.48,.55+i*.045,.022,edge,.04)
    for(let i=0;i<3;i++)line(-.78,1.24+.32*i,.39-.27*i,2.28,.045)
  }else if(index===3){
    // Spring on Zarechnaya Street: the riverside railing and dam.
    for(let i=-3;i<=3;i++){
      ring(i*.22,.59,.2,bronze)
      line(i*.22,.19,i*.22,.85,.022)
    }
    line(-.8,.87,.8,.87,.052)
    for(let i=0;i<5;i++)line(-.79,1.94+i*.065,.8,1.94+i*.065,.012)
    for(let j=0;j<7;j++){
      const x=-.71+j*.21,y=1.94+[0,2,1,3,4,2,1][j]*.0325
      s.put(x,y,.015,.085,.061,.035,edge,boss,forged)
      line(x+.04,y,x+.04,y+.16,.014)
    }
    for(let i=0;i<5;i++)line(.05+.15*i,.97,.05+.15*i,1.32,.05)
    line(0,1.32,.79,1.32,.074)
    line(-.58,.83,-.58,1.78,.043)
    ring(-.58,1.88,.23)
  }else{
    // Open welding mask, leather bib with rolled seams and suspended ladle.
    plate([[-.8,.12],[-.8,1.31],[-.72,1.42],[-.49,1.5],[-.23,1.5],[.025,1.38],[.11,.93],[.02,.12]])
    plate([[-.47,1.47],[-.63,1.64],[-.69,1.94],[-.56,2.02],[-.51,1.72],[-.36,1.57],[-.19,1.72],[-.14,2.02],[-.015,1.94],[-.08,1.64],[-.25,1.47]])
    plate([[-.6,1.99],[-.51,2.16],[-.44,2.2],[-.25,2.2],[-.18,2.16],[-.11,1.99],[-.35,2.04]])
    trace([[-.44,2.07],[-.44,2.15],[-.26,2.15],[-.26,2.07],[-.44,2.07]])
    trace([[-.63,1.44],[-.36,1.27],[-.12,1.44]])
    trace([[-.66,.68],[-.65,1.14],[-.58,1.2],[-.11,1.2],[-.06,1.12],[-.06,.68]])
    trace([[-.52,.7],[-.52,1],[-.2,1.045],[-.2,.76],[-.52,.7]])
    for(const x of [-.56,-.16]){
      line(x,1.46,x,1.13,.082,edge,.049)
      for(const y of [1.16,1.42])rivet(x,y,.033,.094)
      rivet(x===-.56?-.48:-.24,.962)
    }
    for(const x of [.39,.66]){
      line(x,2.31,x,1.81,.022)
      rivet(x,1.81)
    }
    line(.39,1.81,.66,1.81,.041)
    line(.62,1.81,.62,1.55,.024,edge,.046)
    plate([[.13,1.3],[.61,1.74],[.8,1.24],[.43,.96],[.31,1.22]])
    trace([[.65,1.71],[.33,1.29],[.46,1.04]],.029,gold)
    ring(.62,1.55,.069)
    for(let i=0;i<6;i++)trace([[.145+i*.025,1.31+i*.02],[.18+i*.026,.99],[.32+i*.058,.61],[.3+i*.071,.13]],.029,i%2?gold:edge)
  }
}

export function labourAlley(w:World,s:Site,plant:T.Material){
  for(const [i,[x,z]] of artFrames.entries()){
    s.at(x,w.ground(x,z),z,-Math.PI/2+.063)
    picture(s,i)
    const flowers=random(7319+i)
    for(let k=-3;k<=3;k++){
      const u=k*.44,h=.4+flowers()*.17
      s.put(u,.16,-1.35,.83,h,.99,0x608458,shrub,plant)
      for(let j=0;j<26;j++){
        const dx=flowers()*.42-.21,dz=flowers()*.76-.38
        const y=.17+h*.5-.46*(dx*dx+dz*dz)+flowers()*.053
        s.put(u+dx,y,-1.35+dz,.118,.084,.111,j%4?0xb6a1cc:0xf1d6ef,shrub,undefined,flowers()*3)
      }
    }
  }
  const rnd=random(87175745)
  // Carry the soil, low edging and coloured ribbons down the grade in
  // metre sections. Leave breaks for pedestrians between the beds.
  for(const [a,b] of medians)for(let z=a+.5;z<b;z++){
    const x=medianX,y=w.ground(x,z)
    s.at(x,y,z)
    s.put(0,-.045,0,3.06,.23,1.03,0x573e2d)
    for(const d of [-1.56,1.56])s.put(d,w.ground(x+d,z)-y,0,.14,.28,1.01,0xb6a997)
    if(z<a+1||z>b-1)s.put(0,0,z<a+1?-.44:.44,3.1,.27,.13,0xb6a997)
    for(let k=-3;k<=3;k++){
      const u=k*.41,v=.08*Math.sin(k*7+z*5)
      const tint=Math.abs(k)===3?0x698542:Math.abs(k)===2?0x8f2937:0x567338
      const h=w.ground(x+u,z)-y+.18
      s.put(u,h,v,.74,.27+rnd()*.13,1.36,tint,shrub,plant,rnd()*.18)
      if(k%2===0)for(let i=0;i<12;i++){
        const dx=(rnd()-.5)*.4,dz=(rnd()-.5)*.92
        const color=k===0?(i%3?0xffbb37:0xffea94):(i%3?0xde2951:0xff7280)
        s.put(u+dx,h+.11+rnd()*.1,dz,.105+rnd()*.05,.095,.12,color,shrub,undefined,rnd()*3)
      }
    }
  }
}
