import * as T from 'three'
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js'
import type {Pool,Stage} from './busFleet.ts'
import {carErrors,lodGeometry,lodReady} from './vehicleLod.ts'
import {shadowHull,shadowProxy} from './shadowProxy.ts'

// ZiU-682 built in code: no reachable CC BY or CC0 model of it was found
// (docs/trolleybuses.md). Frame as the buses: +X forward, +Z right
// (door side), y up from the road, origin at the middle of the body.
// Published figures: 11.84 m long, 2.50 m wide, 3.40 m to the roof
// equipment, 6.0 m wheelbase. Overhangs, window rows and door places are
// read off the general arrangement and are approximate.
export const trolleyLength=11.84,trolleyWidth=2.5
export const trolleyAxles=[3.47,-2.53] as const
export const wheelRadius=.5
// Three double-leaf doors on the right: centre along X and opening width.
export const trolleyDoors=[[4.92,1.2],[.35,1.2],[-4.5,1.2]] as const
export const trolleyDoorSide=1.25
// Poles: hinge on the roof frame, 6.0 m long, shoe 0.3 m either side of the
// pair centre like the wire pair of src/trolley.ts. Wires hang 6.12 m up.
export const poleBase=[-2.9,3.36] as const,poleLength=6,poleGauge=.3,wireHeight=6.12

const front=trolleyLength/2,half=trolleyWidth/2
// Livery: cream body with a blue skirt and band. Not confirmed by dated
// photos of Zaporizhzhia ZiUs in 2014-2016.
const cream=0xe7e2d2,blue=0x2c5b94,dark=0x24282b,grey=0x7b7f80,black=0x141617

type Box=[x0:number,x1:number,y0:number,y1:number,z0:number,z1:number,color:number]
function boxes(list:Box[]){
  const parts=list.map(([x0,x1,y0,y1,z0,z1,color])=>{
    const g=new T.BoxGeometry(x1-x0,y1-y0,z1-z0).translate((x0+x1)/2,(y0+y1)/2,(z0+z1)/2).toNonIndexed()
    const c=new T.Color(color),n=g.attributes.position.count
    g.setAttribute('color',new T.Float32BufferAttribute(Array.from({length:n*3},(_,i)=>[c.r,c.g,c.b][i%3]),3))
    g.deleteAttribute('uv')
    return g
  })
  return mergeGeometries(parts)
}

// Spans along X with the given gaps removed.
function runs(x0:number,x1:number,gaps:readonly (readonly [number,number])[]){
  const out:[number,number][]=[]
  let at=x0
  for(const [a,b] of [...gaps].sort((p,q)=>p[0]-q[0])){
    if(a>at)out.push([at,Math.min(a,x1)])
    at=Math.max(at,b)
  }
  if(at<x1)out.push([at,x1])
  return out
}

export function trolleyShell(){
  const shell:Box[]=[],glass:Box[]=[],lamp:Box[]=[]
  const arches=trolleyAxles.map(a=>[a-.62,a+.62] as const)
  const doors=trolleyDoors.map(([x,w])=>[x-w/2,x+w/2] as const)
  for(const side of [-1,1]){
    const z0=side>0?half-.06:-half,z1=side>0?half:-half+.06
    const both=side>0?[...arches,...doors]:arches
    const upper=side>0?doors:[]
    // Skirt below the belt, open at the arches and the doors.
    for(const [a,b] of runs(-front,front,both))shell.push([a,b,.38,.98,z0,z1,blue])
    for(const [a,b] of runs(-front,front,upper)){
      shell.push([a,b,.98,1.16,z0,z1,cream])
      shell.push([a,b,2.36,2.5,z0,z1,blue])
      shell.push([a,b,2.5,2.98,z0,z1,cream])
    }
    // Arch tops.
    for(const [a,b] of arches)shell.push([a,b,.98,1.04,z0,z1,blue])
    // Window band: glass set in, pillars every bay.
    for(const [a,b] of runs(-front+.08,front-.25,upper)){
      glass.push([a,b,1.16,2.36,side>0?half-.05:-half+.01,side>0?half-.01:-half+.05,0])
      const bays=Math.max(1,Math.round((b-a)/1.35))
      for(let i=0;i<=bays;i++){
        const x=a+(b-a)*i/bays
        shell.push([x-.06,x+.06,1.16,2.36,z0,z1,cream])
      }
      shell.push([a,b,1.68,1.73,z0,z1,cream])
    }
    // Mirror arm and head ahead of the cab.
    shell.push([front-.05,front+.38,2.28,2.32,side*half-.03,side*half+.03,dark])
    shell.push([front+.3,front+.4,1.86,2.3,side*(half+.14)-.08,side*(half+.14)+.08,black])
  }
  // Interior, seen through the panes.
  shell.push([-front+.1,front-.1,.7,2.94,-half+.07,half-.07,0x2b2e31])
  // Roof and its equipment: covers, pole frame, hooks at the back.
  shell.push([-front,front,2.98,3.06,-half+.06,half-.06,cream])
  shell.push([-3.4,1.6,3.06,3.3,-.78,.78,grey])
  shell.push([-3.25,-2.55,3.3,3.36,-.55,.55,dark])
  for(const z of [-poleGauge,poleGauge])shell.push([-front+.12,-front+.3,3.06,3.24,z-.05,z+.05,dark])
  // Front: bumper, lower face, windscreen, route board above.
  shell.push([front-.06,front,.38,1.16,-half,half,cream])
  shell.push([front-.02,front+.08,.34,.56,-half+.05,half-.05,black])
  shell.push([front-.06,front,.86,.96,-half,half,blue])
  glass.push([front-.04,front+.01,1.16,2.36,-half+.1,half-.1,0])
  shell.push([front-.06,front+.02,1.16,2.36,-.04,.04,cream])
  shell.push([front-.06,front,2.36,2.98,-half,half,cream])
  shell.push([front-.03,front+.02,2.47,2.86,-1.05,1.05,black])
  for(const z of [-.93,.93]){
    lamp.push([front,front+.03,.64,.8,z-.12,z+.12,0xfff4d8])
    lamp.push([front,front+.03,.84,.9,z-.12,z+.04,0xffa53a])
  }
  // Rear: wall, window, tail lamps, ladder.
  shell.push([-front,-front+.06,.38,2.98,-half,half,cream])
  shell.push([-front-.08,-front+.02,.34,.56,-half+.05,half-.05,black])
  shell.push([-front-.01,-front+.06,.86,.98,-half,half,blue])
  glass.push([-front-.02,-front+.03,1.62,2.3,-.9,.9,0])
  for(const z of [-1.03,1.03])lamp.push([-front-.03,-front,.66,.88,z-.09,z+.09,0xd42b1c])
  for(const z of [.62,.86])shell.push([-front-.08,-front-.04,1.2,2.96,z-.02,z+.02,dark])
  // Arch liners.
  for(const a of trolleyAxles)shell.push([a-.6,a+.6,.6,1.0,-half+.08,half-.08,black])
  return {shell:boxes(shell),glass:boxes(glass),lamp:boxes(lamp)}
}

const white=new T.Color()
export function trolleyBody(glass:T.MeshStandardMaterial,pool:Pool,stage:Stage){
  const parts=trolleyShell()
  const shellMat=new T.MeshStandardMaterial({vertexColors:true,metalness:.15,roughness:.45})
  const lampMat=new T.MeshBasicMaterial({vertexColors:true})
  const shell=carErrors.map(()=>pool(parts.shell,shellMat,1,false,true))
  const panes=pool(parts.glass,glass,1,false)
  const lamps=pool(parts.lamp,lampMat,1,false)
  const proxy=shadowProxy(pool,shadowHull([{geometry:parts.shell,matrix:new T.Matrix4()}],10))
  lodReady.then(()=>{
    for(let t=1;t<shell.length;t++){
      const g=lodGeometry(parts.shell,carErrors[t])
      if(g!==parts.shell)shell[t]=pool(g,shellMat,1,false,true)
    }
  },e=>console.error('Trolleybus LOD',e))
  return (pose:T.Matrix4,tier=0)=>{
    stage(proxy,pose,white)
    stage(shell[tier],pose,white)
    stage(panes,pose,white)
    stage(lamps,pose,white)
  }
}

// Where the pole tips meet the wire. `lateral` is the wire pair centre to
// the right of the body axis at the contact, `rise` the wire above the road.
// Returns the tip in the vehicle frame, or nothing when the pole cannot
// reach and must stay hooked down.
export function poleTip(lateral:number,rise=wireHeight){
  const dy=rise-poleBase[1],flat=poleLength**2-dy*dy-lateral*lateral
  if(dy<.5||flat<1)return
  return [poleBase[0]-Math.sqrt(flat),rise,lateral] as const
}
// Behind the body centre, where the shoes run, for the wire lookup.
export const contactBack=-poleBase[0]+Math.sqrt(poleLength**2-(wireHeight-poleBase[1])**2)
