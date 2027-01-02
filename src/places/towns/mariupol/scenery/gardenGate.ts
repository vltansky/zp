import * as T from 'three'
import type {World} from '../../../../geography.ts'
import type {Site} from '../../../../landmarks.ts'
import type {Point} from '../../../../types.ts'
import {solidBox,type Scene} from '../../scene.ts'

// The white 1950s colonnade with arches at the City Garden's main entrance. Visitors describe it and
// the founding year on it in 2012-2019; none counts the columns. It stands across the mapped main alley.
const gate:Point=[27814.95,24606]
const white=0xeeece4,shade=0xd9d5ca,stone=0xc4bfb4
const shaft=new T.CylinderGeometry(.43,.5,1,16),sheet=new T.PlaneGeometry()

/** A wall with an arched passage down to the ground, centred on x and z. */
function archWall(width:number,height:number,opening:number,spring:number,depth:number){
  const p=new T.Shape(),w=width/2,r=opening/2
  p.moveTo(-w,0);p.lineTo(-r,0);p.lineTo(-r,spring)
  p.absarc(0,spring,r,Math.PI,0,true)
  p.lineTo(r,0);p.lineTo(w,0);p.lineTo(w,height);p.lineTo(-w,height);p.closePath()
  return new T.ExtrudeGeometry(p,{depth,bevelEnabled:false,curveSegments:14}).translate(0,0,-depth/2)
}
const archivolt=(r:number,band:number,depth:number)=>{
  const p=new T.Shape()
  p.absarc(0,0,r+band,0,Math.PI,false);p.absarc(0,0,r,Math.PI,0,true);p.closePath()
  return new T.ExtrudeGeometry(p,{depth,bevelEnabled:false,curveSegments:14}).translate(0,0,-depth/2)
}
const mainArch=archWall(7,6.3,4.4,3.1,1.1),sideArch=archWall(3.9,4.6,2.1,2.4,.9)
const mainBand=archivolt(2.2,.32,1.24),sideBand=archivolt(1.05,.22,1.04)
const columns=[4.5,6.4,8.3,10.2],sidePavilion=12.7

/** The founding year in raised figures, drawn once for both sides of the attic. */
function year(){
  const c=document.createElement('canvas')
  c.width=128;c.height=48
  const g=c.getContext('2d')!
  g.font='bold 46px Georgia, serif';g.textAlign='center';g.textBaseline='middle';g.fillStyle='#fff'
  g.fillText('1863',64,25)
  const map=new T.CanvasTexture(c)
  map.colorSpace=T.SRGBColorSpace
  return new T.MeshStandardMaterial({map,alphaTest:.5,roughness:.9})
}

function colonnade(w:World,s:Site){
  const [x,z]=gate,line=[-14.7,-10,-5,0,5,10,14.7].flatMap(u=>[-.8,.8].map(v=>w.ground(x+u,z+v)))
  const y=Math.max(...line),drop=y-Math.min(...line)+.5
  s.at(x,y,z)
  // The passages stay open to the ground, so only the piers go below it.
  const foot=(u:number,width:number,depth:number)=>s.put(u,.14-(drop+.28)/2+.14,0,width,drop+.28,depth,stone)
  s.put(0,0,0,1,1,1,white,mainArch)
  s.put(0,3.1,0,1,1,1,shade,mainBand)
  s.put(0,5.5,0,.5,.75,1.36,shade)
  s.put(0,6.42,0,7.5,.26,1.6,shade)
  s.put(0,7.1,0,4.6,1.1,1,white)
  s.put(0,7.72,0,5,.2,1.35,shade)
  const figures=year()
  for(const k of [0,1])s.put(0,7.1,k?-.515:.515,2.3,.86,1,0x6f6a60,sheet,figures,k*Math.PI)
  for(const side of [-1,1]){
    foot(side*2.85,1.44,1.4)
    for(const v of [-.62,.62]){
      s.put(side*2.85,3.3,v,.7,6,.16,shade)
      s.put(side*2.85,3.1,v,1.1,.18,.24,shade)
    }
    foot(side*7.35,7.4,1.1)
    for(const u of columns){
      s.put(side*u,.5,0,.74,.44,.74,shade)
      s.put(side*u,2.25,0,.56,3.2,.56,white,shaft)
      s.put(side*u,3.92,0,.76,.18,.76,shade)
    }
    s.put(side*7.15,4.25,0,7.4,.5,.72,white)
    s.put(side*7.15,4.58,0,7.4,.18,1.06,shade)
    s.put(side*sidePavilion,0,0,1,1,1,white,sideArch)
    s.put(side*sidePavilion,2.4,0,1,1,1,shade,sideBand)
    s.put(side*sidePavilion,4.7,0,4.3,.22,1.3,shade)
    s.put(side*sidePavilion,4.98,0,3.2,.36,.9,white)
    for(const e of [-1,1])foot(side*sidePavilion+e*1.5,1.0,1.14)
  }
}

const id='scene/garden-gate'
const scene:Scene={
  name:'mariupolGardenGate',
  points:[[gate[0]-14.7,gate[1]],gate,[gate[0]+14.7,gate[1]]],
  margin:3,
  solids:[-1,1].flatMap(k=>[
    solidBox(`${id}/pier${k}`,[gate[0]+k*2.85,gate[1]],1.3,1.4),
    ...columns.map(u=>solidBox(`${id}/column${k*u}`,[gate[0]+k*u,gate[1]],.74,.74)),
    ...[-1,1].map(e=>solidBox(`${id}/side${k}${e}`,[gate[0]+k*sidePavilion+e*1.5,gate[1]],.9,1.1)),
  ]),
  draw:colonnade,
}
export {scene}
