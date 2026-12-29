import {myru} from './transportStops.ts'
import {stationStop} from './septemberStops.ts'
import * as T from 'three'
import {detailFrame,round} from './detailPlay.ts'
import {frame,type MapDetail} from './mapDetail.ts'
import {shelterSize} from './platforms.ts'
import {corner,pavilionFrame} from './stopFixtures.ts'
import {nightPower} from './lampGlow.ts'
import {trim} from './vaultShelter.ts'
import type {Batch} from './street.ts'
import type {Elevation} from './types.ts'

const box=new T.BoxGeometry(),plate=new T.PlaneGeometry(),up=new T.Vector3(0,1,0)
const {front,back,post}=pavilionFrame

// Printed lightboxes of 2015-2016 shelters, without real brands. One
// texture per design, shared by every stop and both faces.
const prints:T.MeshStandardMaterial[]=[]
function print(i:number){
  if(prints[i])return prints[i]
  const c=document.createElement('canvas');c.width=320;c.height=176
  const g=c.getContext('2d')!
  const [top,bottom,ink,line]=[
    ['#f6c400','#ee6d12','#7b1d12','ЧАЙ ЛИСТОВИЙ'],
    ['#1d63b5','#0c3470','#f4f1e6','МІСЦЕ ДЛЯ ВАШОЇ РЕКЛАМИ'],
    ['#e8e4d8','#c9302c','#1c2a44','ЗВ\'ЯЗОК • ТАРИФ 2016'],
  ][i]
  const fill=g.createLinearGradient(0,0,0,176)
  fill.addColorStop(0,top);fill.addColorStop(1,bottom)
  g.fillStyle=fill;g.fillRect(0,0,320,176)
  g.fillStyle='rgba(255,255,255,.35)'
  for(let k=0;k<4;k++)g.fillRect(28+k*62,74+(k%2)*18,48,64)
  g.fillStyle=ink;g.textAlign='center';g.font='bold 22px Arial'
  g.fillText(line,160,40,300)
  const map=new T.CanvasTexture(c);map.colorSpace=T.SRGBColorSpace
  // The print is behind glazing. Backlight only the ink and keep the
  // reflection of the sky and passing lights on the outer surface.
  const panel=new T.MeshStandardMaterial({map,roughness:.16,envMapIntensity:1.35,emissiveMap:map,emissive:0xfff6e5})
  panel.customProgramCacheKey=()=>'shelter-lightbox'
  panel.onBeforeCompile=s=>{
    s.uniforms.nightPower=nightPower
    s.fragmentShader='uniform float nightPower;\n'+s.fragmentShader.replace('#include <emissivemap_fragment>',
      '#include <emissivemap_fragment>\n totalEmissiveRadiance*=.025+.58*nightPower;')
  }
  return prints[i]=panel
}

// Small advertising shelter, «вул. Гагаріна» and «площа Свободи», May 2016
// (Wikimapia, NickSharov): round blue posts, a blue polycarbonate vault on
// fan trusses, a lightbox across the back and one at the end.
export function advert(batch:Batch,r:MapDetail,height:Elevation,lod:number){
  const {block,rod,ground,shadow}=detailFrame(batch,r.p[0],r.angle??0,height)
  const at=frame(r),[x,z]=r.p[0],y0=height(x,z),angle=r.angle??0
  const {length,depth}=shelterSize(r),edge=corner(r)
  const blue=0x1f56a8,steel=0x2a5aa0,rim=2.3,rise=.3
  vault(batch,r,height,lod,rim,rise,blue,lod===2?4:lod===1?6:10)
  for(const [u,v] of [[-post,back],[post,back],[-edge,front],[edge,front]]){
    const base=ground(u,v)
    block([u,(base+rim)/2,v],.09,rim-base,.09,steel,0,round)
  }
  // Lightbox frames, printed faces on the road side and the end.
  const design=Math.abs(Math.round(x*7+z*13))%3
  block([0,1.15,back-.04],post*2-.1,1.9,.07,0xe6e8e6)
  block([post,1.15,(back+back+.54)/2],.07,1.9,.54,0xe6e8e6)
  const face=(u:number,v:number,w:number,turn:number)=>{
    const [px,pz]=at(u,v),a=turn-angle
    batch.stamp(plate,print(design),px,y0+1.18,pz,w,1.76,1,new T.Quaternion().setFromAxisAngle(up,a),0xffffff)
  }
  if(r.id!==stationStop&&r.id!==myru){
    face(0,back-.004,post*2-.2,0)
    face(post+.037,back+.27,.46,Math.PI/2)
  }
  if(lod===2)return
  block([0,rim,back],post*2,.06,.05,steel)
  block([0,rim,front],edge*2,.06,.05,steel)
  if(!lod){
    // Fan trusses at the posts, as in the May 2016 photo.
    for(const u of [-post,post])for(let k=1;k<4;k++){
      const t=k/4*2-1,v=.08+t*depth/2
      rod([u,rim,.08],[u,rim+rise*(1-t*t)-.02,v],.025,steel)
    }
    shadow(0,0,length*1.1,depth*1.3)
  }
  for(const [u,v] of [[-post,back],[post,back],[-edge,front],[edge,front]])shadow(u,v,.4)
}

// Long open vault on galvanised tube, «Бібліотека ім. Горького», May 2016,
// and the grey canopy at «Бульвар Шевченка», June and September 2016.
export function galvanized(batch:Batch,r:MapDetail,height:Elevation,lod:number){
  const {block,ground,shadow}=detailFrame(batch,r.p[0],r.angle??0,height)
  const {length,depth}=shelterSize(r),edge=corner(r)
  const grey=0x9aa1a5,rim=2.3,rise=.55
  vault(batch,r,height,lod,rim,rise,0xc6cbcc,lod===2?4:lod===1?7:12)
  const posts=[[-post,back],[post,back],[-edge,front],[edge,front],[0,back]]
  for(const [u,v] of posts){
    const base=ground(u,v)
    block([u,(base+rim)/2,v],.07,rim-base,.07,grey)
  }
  if(lod===2)return
  for(const v of [back,front])block([0,rim,v],length-.04,.07,.06,grey)
  // Open back and end with two rails, the lower one at seat height.
  for(const h of [.56,1.02])block([0,h,back],post*2,.04,.04,grey)
  for(const h of [.56,1.02])block([post,h,back+.27],.04,.04,.54,grey)
  if(!lod){
    for(const s of [-1,1])for(let k=1;k<4;k++){
      const u=s*(length/2-.03),t=k/4*2-1
      block([u,rim+rise*(1-t*t)/2,.08+t*depth/2],.035,rise*(1-t*t),.035,grey)
    }
    shadow(0,0,length*1.1,depth*1.3)
  }
  for(const [u,v] of posts)shadow(u,v,.36)
}

// Barrel sheet in flat strips over the edge channels, shared by both kinds.
function vault(batch:Batch,r:MapDetail,height:Elevation,lod:number,rim:number,rise:number,colour:number,count:number){
  const at=frame(r),[x,z]=r.p[0],y0=height(x,z),angle=r.angle??0
  const {length,depth}=shelterSize(r)
  const y=(t:number)=>rim+rise*(1-t*t)
  for(let i=0;i<count;i++){
    const a=2*i/count-1,b=2*(i+1)/count-1,span=depth/count,lift=y(b)-y(a)
    const q=new T.Quaternion().setFromEuler(new T.Euler(-Math.atan2(lift,span),-angle,0,'YXZ'))
    const [px,pz]=at(0,.08+(a+b)*depth/4)
    batch.stamp(box,trim,px,y0+(y(a)+y(b))/2,pz,length,.03,Math.hypot(span,lift)+.006,q,colour)
  }
}
