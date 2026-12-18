import * as T from 'three'
import {detailFrame} from './detailPlay.ts'
import {frame,type MapDetail} from './mapDetail.ts'
import {nightPower,localLamp} from './lampGlow.ts'
import {avenueShelter,shelterSize} from './platforms.ts'
import {corner,pavilionFrame} from './stopFixtures.ts'
import {trim,vaultShelter} from './vaultShelter.ts'
import {advert,galvanized} from './avenueKinds.ts'
import type {Batch} from './street.ts'
import type {Elevation} from './types.ts'

const box=new T.BoxGeometry()
const lamp=new T.MeshStandardMaterial({roughness:.46})
lamp.onBeforeCompile=s=>{
  s.uniforms.nightPower=nightPower
  s.fragmentShader='uniform float nightPower;\n'+s.fragmentShader.replace('#include <emissivemap_fragment>',
    '#include <emissivemap_fragment>\n totalEmissiveRadiance+=nightPower*vec3(3.1,2.72,2.22);')
}

// Avenue frame read from the 25 September 2016 photo of «площа Поляка О.В.»
// (Wikimedia Commons, Wladoff): navy square tube, a thin pale sheet rising
// towards the road, rails across the open back and a dark end panel.
// Heights are scaled from people and doors, not measured.
const avenue={navy:0x1b2742,rail:0x223155,sheet:0xd2d5ce,edge:0xc4c8c2,panel:0x2d3237}
const {front,back,post}=pavilionFrame
const low=2.28,high=2.43

export function shelter(batch:Batch,r:MapDetail,height:Elevation,lod:number,lamps:T.Vector3[],bench:boolean){
  const kind=avenueShelter(r.id)
  if(!kind)return vaultShelter(batch,r,height,lod,lamps)
  if(kind==='advert')return advert(batch,r,height,lod)
  if(kind==='vault')return galvanized(batch,r,height,lod)
  const {block,rod,ground,shadow}=detailFrame(batch,r.p[0],r.angle??0,height)
  const [x,z]=r.p[0],at=frame(r),y0=height(x,z),angle=r.angle??0
  const {length,depth}=shelterSize(r)
  const near=.08-depth/2,far=.08+depth/2,edge=corner(r)
  const roof=(v:number)=>low+(high-low)*(v-near)/(far-near)
  // One flat sheet, tilted about the kerb axis.
  const tilt=Math.atan2(high-low,far-near)
  const [sx,sz]=at(0,.08)
  batch.stamp(box,trim,sx,y0+roof(.08)+.012,sz,length,.018,Math.hypot(depth,high-low),
    new T.Quaternion().setFromEuler(new T.Euler(-tilt,-angle,0,'YXZ')),avenue.sheet)
  const upright=(u:number,v:number,w:number)=>{
    const base=ground(u,v)
    block([u,(base+roof(v))/2,v],w,roof(v)-base,w,avenue.navy)
  }
  for(const u of [-post,post])upright(u,back,.08)
  for(const u of [-edge,edge])upright(u,front,.075)
  // Short end panel on the +u side, framed in the same tube.
  const screen=back+.54,mid=(back+screen)/2
  block([post,1.13,mid],.02,1.74,screen-back,avenue.panel)
  if(lod===2)return
  block([post,.25,mid],.045,.045,screen-back,avenue.navy)
  block([post,2.01,mid],.045,.045,screen-back,avenue.navy)
  upright(post,screen,.05)
  // Edge channels and rafters carry the sheet.
  block([0,roof(back)-.035,back],post*2+.08,.07,.06,avenue.navy)
  block([0,roof(front)-.035,front],edge*2+.075,.07,.06,avenue.navy)
  // Pale capping along the sheet edges, as seen from across the road.
  block([0,roof(far)+.005,far],length+.02,.07,.035,avenue.edge)
  block([0,roof(near)+.005,near],length+.02,.05,.03,avenue.edge)
  const rafters=lod?3:5
  for(let i=0;i<rafters;i++){
    const u=(length-.1)*(i/(rafters-1)-.5)
    rod([u,roof(near)-.01,near],[u,roof(far)-.01,far],.045,avenue.navy,.035)
  }
  // Rails across the open back double as the backrest.
  for(const h of [.64,.86,2.01])block([0,h,back],post*2,.04,.04,avenue.rail)
  if(bench){
    for(const v of [-.5,-.38,-.26])block([0,.45,v],3.2,.035,.09,avenue.rail)
    for(const u of [-1.4,0,1.4]){
      const base=ground(u,-.38)
      block([u,(base+.43)/2,-.38],.05,.43-base,.05,avenue.navy)
      block([u,.425,-.38],.05,.04,.32,avenue.navy)
    }
    shadow(0,-.38,3.7,.8)
  }
  for(const u of [-post,post])shadow(u,back,.42)
  for(const u of [-edge,edge])shadow(u,front,.36)
  if(lod)return
  // Knee braces at each post below the edge channels.
  for(const u of [-post,post])rod([u,roof(back)-.33,back],[u-Math.sign(u)*.3,roof(back)-.06,back],.03,avenue.navy)
  for(const u of [-edge,edge])rod([u,roof(front)-.33,front],[u-Math.sign(u)*.3,roof(front)-.06,front],.03,avenue.navy)
  for(const u of [-post,post])rod([u,roof(back)-.33,back],[u,roof(.08)-.04,.08],.03,avenue.navy)
  shadow(0,0,length*1.12,depth*1.35)
  if(!r.stop?.lit)return
  block([0,roof(.08)-.03,.08],1.39,.05,.16,0x2b2e31)
  const [lx,lz]=at(0,.08)
  batch.stamp(box,lamp,lx,y0+roof(.08)-.06,lz,1.31,.03,.12,
    new T.Quaternion().setFromAxisAngle(new T.Vector3(0,1,0),-angle),0xe2e2cd)
  lamps.push(localLamp(lx,y0+roof(.08)-.16,lz))
}
