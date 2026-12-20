import * as T from 'three'
import {random,type World} from './geography.ts'
import type {Site} from './landmarks.ts'
import {artFrames,medianX,medians} from './labourParkPlan.ts'

const bar=new T.BoxGeometry()
const shrub=new T.IcosahedronGeometry(.5,0)
const wheel=new T.TorusGeometry(.5,.052,4,20)
const bronze=0x704538,iron=0x482f2b,edge=0xb58151

// Five 1.8 x 2.4 m open iron pictures. Keep the faces open so a second
// player standing behind a frame can pose in it. See docs/places/balka-raduga.md.
function picture(s:Site,index:number){
  const line=(x:number,y:number,u:number,v:number,d=.026,c=bronze,z=0)=>s.bar(x,y,z,u,v,z,d,c,bar)
  const ring=(x:number,y:number,d:number,c=edge)=>s.put(x,y,.04,d,d,.38,c,wheel)
  const plate=(points:number[][],c=bronze)=>{
    const shape=new T.Shape(points.map(([x,y])=>new T.Vector2(x,y)))
    const panel=new T.ExtrudeGeometry(shape,{depth:.027,bevelEnabled:false})
    s.put(0,0,-.014,1,1,1,c,panel)
  }
  for(const inset of [0,.09]){
    const r=.88-inset,h=2.38-inset
    for(const side of [-r,r])line(side,.04,side,h,.04)
    for(const y of [.04+inset,h])line(-r,y,r,y,.04)
  }
  for(const side of [-.87,.87])s.put(side,.047,0,.14,.12,.4,iron)
  s.put(.63,2.33,.023,.45,.15,.034,bronze)
  if(index===0){
    // Ukraine, with a raised marker for Zaporizhzhia.
    plate([[-.79,1.14],[-.6,1.36],[-.22,1.28],[.06,1.43],[.19,1.32],[.34,1.36],
      [.43,1.21],[.75,1.16],[.79,.94],[.63,.92],[.51,.74],[.21,.65],[.4,.53],
      [.15,.39],[.06,.56],[-.12,.68],[-.3,.53],[-.26,.82],[-.49,1],[-.73,.92]])
    ring(.34,.84,.09)
    for(const side of [-1,1])line(0,2.08,side*.8,1.95,.095)
  }else if(index===1){
    // Oak and the old cannon beside its trunk.
    plate([[-.82,.14],[-.56,.39],[-.62,1.52],[-.34,1.47],[-.31,.42],[-.08,.14]])
    for(let i=0;i<6;i++){
      const x=-.78+i*.29,y=1.58+.12*(i%3)
      line(-.48,1.2,x,y,.085)
      line(x,y,x+.09,2.23,.046)
      line(x,y+.18,x-.19,2.03,.033)
      ring(x,2.16,.12,bronze)
    }
    ring(.38,.36,.42,iron)
    line(.06,.58,.72,.73,.14)
  }else if(index===2){
    // Zaporozhets, front three-quarter view.
    plate([[-.72,.6],[-.62,1.13],[-.42,1.33],[.34,1.29],[.73,1.04],[.76,.48],[.52,.32],[-.55,.4]])
    line(-.63,1.05,-.41,1.68,.06)
    line(-.41,1.68,.21,1.63,.068)
    line(.21,1.63,.44,1.19,.055)
    line(-.22,1.65,-.14,1.22,.04)
    for(const x of [-.49,.51])ring(x,.38,.42,iron)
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
    for(let i=0;i<5;i++)line(.05+.15*i,.97,.05+.15*i,1.32,.05)
    line(0,1.32,.79,1.32,.074)
    line(-.58,.83,-.58,1.78,.043)
    ring(-.58,1.88,.23)
  }else{
    // Steelworker and tilted ladle.
    plate([[-.78,.16],[-.73,1.41],[-.58,1.59],[-.15,1.51],[.02,1.13],[-.1,.16]])
    ring(-.45,1.73,.41,bronze)
    line(-.7,1.87,-.19,1.87,.055)
    line(-.69,1.28,-.72,2.29,.035)
    plate([[.11,1.29],[.54,1.78],[.79,1.28],[.44,.97]])
    line(.47,1.52,.47,2.29,.026)
    for(let i=0;i<3;i++)line(.12+i*.038,1.3,.32+i*.14,.2,.044,edge)
  }
}

export function labourAlley(w:World,s:Site,plant:T.Material){
  for(const [i,[x,z]] of artFrames.entries()){
    s.at(x,w.ground(x,z),z,-Math.PI/2+.063)
    picture(s,i)
    for(let k=-3;k<=3;k++)s.put(k*.44,.29,-1.35,.88,.84,1.19,0x537551,shrub,plant)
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
