import * as T from 'three'
import {device} from './deviceProfile.ts'
import type {MapDetail} from './mapDetail.ts'
import {frame} from './mapDetail.ts'
import {detailFrame,round} from './detailPlay.ts'
import {random} from './geography.ts'
import {stopSign} from './stopSign.ts'
import type {Batch} from './street.ts'
import type {Elevation} from './types.ts'

const up=new T.Vector3(0,1,0)

// The rounded top and two colour fields follow the 2012 view down the
// avenue. For the illegible lettering use only data for this boarding point.
function markerMaterial(r:MapDetail){
  const canvas=document.createElement('canvas')
  const scale=Math.min(1,device.textureSize/576)
  canvas.width=Math.floor(384*scale);canvas.height=Math.floor(576*scale)
  const g=canvas.getContext('2d')!,info=stopSign(r)
  g.scale(canvas.width/384,canvas.height/576)
  const paper='#ebe7d5',ink='#19497b'
  g.fillStyle=paper;g.fillRect(0,0,384,576)
  const bg=g.createLinearGradient(0,216,170,567)
  bg.addColorStop(0,'#68996f');bg.addColorStop(.55,'#3b7d59');bg.addColorStop(1,'#245142')
  g.fillStyle=bg;g.fillRect(11,232,362,333)
  g.strokeStyle='#9b9e8e';g.lineWidth=4
  g.beginPath();g.moveTo(8,575);g.lineTo(8,192);g.arc(192,192,184,Math.PI,0)
  g.lineTo(376,570);g.lineTo(8,570);g.stroke()
  g.fillStyle=ink;g.fillRect(91,87,202,56)
  g.beginPath();g.roundRect(141,81,104,57,14);g.fill()
  for(const x of [128,250]){g.beginPath();g.arc(x,144,14,0,Math.PI*2);g.fill()}
  g.lineWidth=6;g.strokeStyle=ink
  for(const x of [177,204]){
    g.beginPath();g.moveTo(x,88);g.lineTo(x-69,45);g.stroke()
  }
  g.fillStyle=paper
  for(let i=0;i<6;i++)g.fillRect(97+32*i,95,26,22)
  g.fillStyle=ink;g.font='bold 33px Arial';g.textAlign='center'
  g.fillText(info.name,192,206,333)
  g.fillStyle=paper;g.fillRect(134,276,116,4)
  g.font='bold 31px Arial';g.fillText('АВТОБУС',192,333,300)
  g.font='bold 29px Arial'
  for(let i=0;i<info.buses.length;i+=5)
    g.fillText(info.buses.slice(i,i+5).join('   '),192,371+34*(i/5),312)
  if(info.electric.length)g.fillText('Т  '+info.electric.join('  '),192,517,312)
  for(const y of [257,535]){
    g.fillStyle='#444536';g.beginPath();g.arc(192,y+2,6,0,Math.PI*2);g.fill()
    g.fillStyle='#aeb4ae';g.beginPath();g.arc(192,y,5,0,Math.PI*2);g.fill()
  }
  const rnd=random(204)
  for(let i=0;i<3900;i++){
    g.fillStyle=i%2?'#423c2c27':'#eeedd722'
    g.fillRect(rnd()*384,rnd()*576,rnd()*2.8,1+rnd()*3.4)
  }
  const map=new T.CanvasTexture(canvas)
  map.colorSpace=T.SRGBColorSpace;map.anisotropy=Math.min(4,device.anisotropy)
  return new T.MeshStandardMaterial({map,roughness:.74})
}

function shape(){
  const s=new T.Shape()
  s.moveTo(-.42,-.63);s.lineTo(.42,-.63);s.lineTo(.42,.21)
  s.absarc(0,.21,.42,0,Math.PI,false)
  s.lineTo(-.42,-.63)
  const face=new T.ShapeGeometry(s,18)
  const uv=face.getAttribute('uv'),p=face.getAttribute('position')
  for(let i=0;i<p.count;i++)uv.setXY(i,p.getX(i)/.84+.5,p.getY(i)/1.26+.5)
  return {face,steel:new T.ExtrudeGeometry(s,{depth:.035,bevelEnabled:false,curveSegments:18}).translate(0,0,-.0175)}
}
const plaque=shape(),zinc=new T.MeshStandardMaterial({roughness:.58,metalness:.37})
let enamel:T.MeshStandardMaterial|undefined

// Paint and torn paper share the pole cylinder instead of floating in front
// of it. The printing is deliberately too small to suggest a real number.
function notices(){
  const canvas=document.createElement('canvas')
  canvas.width=256;canvas.height=512
  const g=canvas.getContext('2d')!,rng=random(607)
  g.fillStyle='#aeaa94';g.fillRect(0,0,256,512)
  const colours=['#efeada','#d3c389','#d0d9db','#f2efe3','#ded9c8','#bed2df']
  for(let i=0;i<62;i++){
    const x=rng()*264-14,y=64+rng()*375,w=27+53*rng(),h=25+rng()*66
    g.save();g.translate(x,y);g.rotate((rng()-.5)*.49)
    g.fillStyle=colours[i%colours.length]
    g.beginPath();g.moveTo(0,0);g.lineTo(w,0);g.lineTo(w,h*.72)
    for(let k=5;k>=0;k--)g.lineTo(k*w/6,h*(.57+.42*rng()))
    g.closePath();g.fill()
    g.fillStyle=['#a14738','#393635','#335277'][i%3]
    g.fillRect(w*.07,h*.07,w*.84,h*.115)
    for(let j=1;j<=4;j++)g.fillRect(w*.07,h*(.19+j*.08),w*(.48+rng()*.4),1.6)
    g.restore()
  }
  const map=new T.CanvasTexture(canvas)
  map.colorSpace=T.SRGBColorSpace
  return new T.MeshStandardMaterial({map,roughness:.98})
}
let pasted:T.MeshStandardMaterial|undefined

// The stop and nearby poles share the print, so unloading one page
// must not release a texture that is still in another page's instance batch.
export function pastedNotices(){return pasted??=notices()}

export function marker(batch:Batch,r:MapDetail,height:Elevation,lod:number,u:number,v:number){
  const angle=r.angle??0,{block,ground,shadow}=detailFrame(batch,r.p[0],angle,height)
  const [x,z]=frame(r)(u,v),y=height(x,z),h=ground(u,v)
  block([u,h+1.54,v],.237,3.21,.237,0xbab29f,0,round)
  block([u,h+.076,v],.31,.23,.31,0x6c6b65,0,round)
  if(!lod){
    pasted??=notices()
    batch.stamp(round,pasted,x,y+1.016,z,.244,1.59,.244,new T.Quaternion(),0xffffff)
    for(const level of [.22,1.84,2.85])block([u,h+level,v],.251,.032,.251,0x81837d,0,round)
  }
  const a=1.31-angle
  const q=(t:number)=>new T.Quaternion().setFromAxisAngle(up,t)
  enamel??=markerMaterial(r)
  // Opposing enamel faces read left to right on both approaches. The steel
  // backing and yoke are attached to the same pole as the collision disc.
  for(const side of [1,-1]){
    const dir=side===1?a:a+Math.PI
    const dx=Math.sin(dir),dz=Math.cos(dir)
    batch.stamp(plaque.steel,zinc,x+.139*dx,y+2.56,z+.139*dz,1,1,1,q(dir),0x64665e)
    batch.stamp(plaque.face,enamel,x+.159*dx,y+2.56,z+.159*dz,1,1,1,q(dir),0xffffff)
  }
  for(const level of [2.12,2.92])block([u,h+level,v],.41,.048,.25,0x515554,1.31)
  shadow(u,v,.82)
}
