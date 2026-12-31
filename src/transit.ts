import {stopPlacards,transportStop} from './transportStops.ts'
import {device} from './deviceProfile.ts'
import {septemberStop,stationStop} from './septemberStops.ts'
import {shelter} from './shelter.ts'
import {paintStopSign,stopSign} from './stopSign.ts'
import {RoundedBoxGeometry} from 'three/addons/geometries/RoundedBoxGeometry.js'
import {concreteMaps} from './tramStreet.ts'
import {arcade} from './arcades.ts'
import {latticeShelter} from './latticeShelter.ts'
import {avenueShelter,platform,latticeStop} from './platforms.ts'
import * as T from 'three'
import {detailFrame,round} from './detailPlay.ts'
import {frame,type MapDetail} from './mapDetail.ts'
import {marker} from './poliakMarker.ts'
import {poliakMarker,stopFixtures} from './stopFixtures.ts'
import type {Batch} from './street.ts'
import type {Elevation} from './types.ts'
import {uploadOnce} from './uploadOnce.ts'


const course=new RoundedBoxGeometry(1,1,1,1,.036)
const granite=new T.MeshStandardMaterial({...concreteMaps,roughness:.92,normalScale:new T.Vector2(.41,.41)})
// The source slab is brown. Keep its aggregate and relief but use the
// pale cement finish of the four blocks rather than the tram bed tint.
granite.customProgramCacheKey=()=>'transit-granite'
granite.onBeforeCompile=shader=>{
  shader.fragmentShader=shader.fragmentShader.replace('#include <map_fragment>',`
    vec3 scan=texture2D(map,vMapUv).rgb;
    diffuseColor.rgb*=vec3(.48,.48,.49)+.79*dot(scan,vec3(.30,.55,.15));
  `)
}
const coords=course.getAttribute('uv')
for(let i=0;i<coords.count;i++)coords.setXY(i,.42+coords.getX(i)*.084,.23+coords.getY(i)*.076)
function seat(batch:Batch,r:MapDetail,height:Elevation,lod:number){
  const {block,shadow,ground}=detailFrame(batch,r.p[0],r.angle??0,height)
  const backrest=r.material!=='corrugated_metal'
  const wood=[0x76523a,0x88573c,0x79533a,0x7b5138]
  for(const u of [-1.34,1.34]){
    const base=ground(u,-.39)
    block([u,.2+base/2,-.39],.087,.48-base,.43,0x4e5050)
    block([u,.417,-.39],.08,.055,.61,0x3f4140)
    if(backrest)block([u,.69,-.68],.064,.62,.069,0x414346)
    block([u,base+.025,-.39],.21,.066,.48,0x454440)
    if(lod===0){
      if(backrest)for(let j=0;j<3;j++)for(const dx of [-.022,.022])block([u+dx,.69+j*.136,-.588],.018,.018,.009,0x938875)
      shadow(u,-.39,.42,.85)
    }
  }
  for(let i=0;i<4;i++)block([0,.47,-.57+i*.12],3.4,.058,.106,wood[i])
  if(backrest)for(let i=0;i<3;i++)block([0,.69+i*.136,-.62],3.4,.11,.057,wood[i+1])
  shadow(0,-.38,5.3,1.52)
}

const faces=new Map<string,T.MeshStandardMaterial>()
const plate=new T.PlaneGeometry()
const up=new T.Vector3(0,1,0)

// Sign faces are shared between directions and visits. The cache is bounded
// by the distinct stop names in the bundled map, independent of tile churn.
function face(label:string,sign?:ReturnType<typeof stopSign>){
  const key=sign?JSON.stringify(sign):label
  const existing=faces.get(key)
  if(existing)return existing
  const canvas=document.createElement('canvas')
  canvas.width=label?512:192;canvas.height=label?80:256
  const g=canvas.getContext('2d')!
  if(sign)paintStopSign(g,sign)
  else{
    g.fillStyle='#f4f2e8';g.fillRect(0,0,canvas.width,canvas.height)
    g.fillStyle='#154365';g.fillRect(4,4,canvas.width-8,canvas.height-8)
    g.fillStyle='#f2f0e5';g.textAlign='center';g.textBaseline='middle'
    g.font='bold 43px Arial';g.fillText(label,256,42,476)
  }
  const map=uploadOnce(new T.CanvasTexture(canvas));map.colorSpace=T.SRGBColorSpace;map.anisotropy=Math.min(4,device.anisotropy)
  const m=new T.MeshStandardMaterial({map,roughness:.51})
  faces.set(key,m)
  return m
}

export function drawStop(batch:Batch,r:MapDetail,height:Elevation,lod:number,lamps:T.Vector3[]){
  const [x,z]=r.p[0]
  if(latticeStop(r.id)){
    batch.beginProp?.('shelter',x,height(x,z),z)
    batch.surface?.(r,5.14,2.3)
    latticeShelter(batch,r,height,lod)
    batch.endProp?.()
    return
  }
  const registry=r.kind==='shelter'
  const special=r.stop?.shelter&&platform(r.id)
  const covered=!special&&(registry||!!r.stop?.shelter)
  const avenue=covered?avenueShelter(r.id):undefined,pavilion=avenue==='frame'
  const bench=registry||!!r.stop?.bench
  stopPlacards(batch,r,height)
  if(special)arcade(batch,r,height,lod)
  else if(covered){
    batch.beginProp?.('shelter',x,height(x,z),z)
    batch.surface?.(r,4.42,2.3)
    shelter(batch,r,height,lod,lamps,bench)
    batch.endProp?.()
    septemberStop(batch,r,height)
    transportStop(batch,r,height)
  }
  if(lod>1)return
  // The avenue frame carries its own steel seat.
  if(bench&&!pavilion)seat(batch,r,height,lod)
  if(registry)return
  const {block,shadow,ground}=detailFrame(batch,r.p[0],r.angle??0,height)
  const at=frame(r),y=height(...r.p[0])
  // Stamp only the outward side. The former double-sided plate showed
  // reversed Ukrainian text on platforms across the road.
  const panel=(u:number,h:number,v:number,w:number,b:number,turn:number,m:T.Material)=>{
    const [x,z]=at(u,v),a=turn-(r.angle??0)
    block([u,h,v],w+.014,b+.014,.042,0x737974,turn)
    batch.stamp(plate,m,x+Math.sin(a)*.023,y+h,z+Math.cos(a)*.023,w,b,1,new T.Quaternion().setFromAxisAngle(up,a),0xffffff)
  }
  for(const {kind,u,v} of stopFixtures(r)){
    const dy=ground(u,v)
    if(kind==='stone'){
      // Keep a dark joint between the two courses. The cap catches sun
      // even when the lower half falls inside the kerb's contact shadow.
      const [x,z]=at(u,v)
      const turn=new T.Quaternion().setFromAxisAngle(up,-(r.angle??0)+.026*Math.sin(u*7))
      batch.stamp(course,granite,x,y+dy+.063,z,.241,.211,.241,turn,0xbababa)
      batch.stamp(course,granite,x,y+dy+.261,z,.24,.184,.24,turn,u>0?0xd5d2cc:0xcac7bf)
      shadow(u,v,.92)
      continue
    }
    if(kind==='bin'&&pavilion){
      // Black box bin on two legs, as beside the 2016 Poliaka frame.
      block([u,dy+.52,v],.38,.5,.3,0x24272a)
      block([u,dy+.78,v],.4,.03,.32,0x1b1d1f)
      for(const side of [-1,1])block([u+side*.17,dy+.26,v],.035,.52,.035,0x2b2e31)
      shadow(u,v,.8)
    }
    else if(kind==='bin'){
      block([u,dy+.35,v],.4,.58,.4,0x2b686a,0,round)
      for(const h of [.102,.481])block([u,dy+h,v],.408,.024,.408,0x275554,0,round)
      block([u,dy+.635,v],.43,.05,.43,0x3f5053,0,round)
      block([u,dy+.664,v],.37,.009,.37,0x161c1b,0,round)
      for(const side of [-1,1])block([u+side*.215,dy+.32,v],.032,.7,.046,0x444546)
      shadow(u,v,.9)
    }
    if(kind!=='sign')continue
    if(poliakMarker(r)){
      marker(batch,r,height,lod,u,v)
      continue
    }
    block([u,dy+1.68,v],.072,3.46,.072,0x767b77,0,round)
    block([u,dy+.22,v],.135,.48,.135,0x434b4c,0,round)
    for(const offset of [2.81,3.35])block([u+.03,dy+offset,v+.023],.091,.059,.112,0x595d5e,.77)
    panel(u+.06,dy+3.08,v+.061,.63,.84,.77,face('',stopSign(r)))
    if(!lod&&r.stop?.board==='timetable'){
      // The mapped case is present, but no departure times are known.
      block([u,dy+1.57,v+.082],.379,.51,.049,0x485d64,.77)
      const plate=(h:number,w:number,b:number,tint:number,depth:number)=>{
        block([u+depth*Math.sin(.77),dy+h,v+.082+depth*Math.cos(.77)],w,b,.005,tint,.77)
      }
      plate(1.57,.349,.48,0xe4e0c9,.027)
      plate(1.766,.32,.053,0x295270,.032)
      for(let i=0;i<10;i++)plate(1.708-i*.037,.314,.006,0x8d8980,.032)
    }
    // Standalone poles carry the name inside the blue field. Shelters add
    // a separate board, arcades keep their reviewed lettering.
    if(r.name&&covered&&!avenue)panel(0,2.33,1.083,2.57,.39,0,face(r.name))
    // Avenue boards hang below the front channel, left of centre.
    if(r.name&&avenue&&r.id!==stationStop)panel(-.45,2.1,.92,2.2,.32,0,face(r.name))
    if(!lod){
      for(const h of [2.81,3.35]){
        block([u+.036,dy+h,v+.037],.5,.042,.021,0x858982,.77)
        block([u,dy+h,v],.096,.047,.097,0x525959,0,round)
      }
      block([u,dy+.027,v],.217,.076,.217,0x828077,0,round)
    }
    shadow(u,v,.54)
  }
}
