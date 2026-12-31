import * as T from 'three'
import {device} from './deviceProfile.ts'
import type {Batch} from './street.ts'
import {lens} from './lampGlow.ts'
import {plazaBoards} from './aprilPlan.ts'
import {pastedNotices} from './poliakMarker.ts'
import {random,type World,type Cell} from './geography.ts'

export {biriukSquare} from './places/scenery/biriukSquare.ts'

const up=new T.Vector3(0,1,0)
const pane=new T.PlaneGeometry(),tube=new T.CylinderGeometry(.5,.5,1,14)
const bulb=new T.SphereGeometry(.5,10,7)
const body=new T.CylinderGeometry(.421,.5,1,12)

// The worn white sleeve frequently disappears under overlapping paper.
// Keep the shaft continuous behind it, including at the middle detail tier.
export function plazaLight(b:Batch,x:number,y:number,z:number,dx:number,dz:number,h:number,near:boolean){
  const top=y+h,heading=-Math.atan2(dz,dx)
  b.block(x,y+h*.5,z,.261,h,.261,0xc5b898,0,body)
  b.block(x,y+1.02,z,.324,2.18,.324,0xbab7a8,0,tube)
  if(near){
    b.stamp(tube,pastedNotices(),x,y+1.39,z,.337,1.88,.337,
      new T.Quaternion().setFromAxisAngle(up,x*.1),0xffffff)
    b.shadow(x,y,z,1.11,.976)
    for(const v of [.106,2.05,2.31,6.88,7.44,h-.88])
      b.block(x,y+v,z,v<2.1?.356:.294,.048,v<2.1?.356:.294,0x737269,0,tube)
  }
  for(const reach of [2.784,-1.715,1.715]){
    const high=reach>2
    const y0=top-(high?1.34:.425)
    let a=x,c=z,level=y0
    const parts=high?6:3
    for(let j=1;j<=parts;j++){
      const t=j/parts,w=high?t*t*.56+.44*t:t
      const u=x+dx*w*reach,v=z+dz*w*reach
      const btm=high?y0+1.602*(1-(1-t)**2.45):y0+.368*t**2
      b.rod(a,level,c,u,btm,v,high?.057:.048,0x807c70)
      a=u;c=v;level=btm
    }
    b.block(a,level,c,.776,.179,.38,0x827e6e,heading,bulb)
    b.block(a,level-.078,c,.632,.155,.334,0xf8f0d9,heading,bulb)
    lens(b,a,level-.13,c,high?2.81:1.97)
  }
}

type Board=(typeof plazaBoards)[number]['kind']
const panels=new Map<Board,T.MeshStandardMaterial>()
function sheet(kind:Board){
  const previous=panels.get(kind)
  if(previous)return previous
  const canvas=document.createElement('canvas')
  const scale=Math.min(1,device.textureSize/640)
  canvas.width=Math.round(640*scale);canvas.height=Math.round(460*scale)
  const g=canvas.getContext('2d')!,watch=kind==='watch',rnd=random(518)
  if(scale<1)g.scale(scale,scale)
  const bg=g.createLinearGradient(0,50,550,350)
  bg.addColorStop(0,watch?'#0b101a':'#dddcd8')
  bg.addColorStop(.57,watch?'#292c35':'#fcfaf5')
  bg.addColorStop(1,watch?'#0d4453':'#cbc9c6')
  g.fillStyle=bg;g.fillRect(0,0,640,460)
  // Original vector artwork preserves the colour masses in the source
  // without embedding photographed advertisements, faces or contacts.
  if(watch){
    g.save();g.translate(167,225);g.rotate(-.36)
    const silver=g.createLinearGradient(-162,-30,168,65)
    for(const [t,c] of [[0,'#6c6258'],[.2,'#f6e9d5'],[.34,'#6e716f'],[.7,'#edddc1'],[1,'#766c65']] as const)silver.addColorStop(t,c)
    g.fillStyle=silver
    for(let i=-9;i<=9;i++)g.fillRect(-86,i*33,172,30)
    const face=(r:number,c:string|CanvasGradient)=>{
      g.fillStyle=c;g.beginPath();g.arc(0,0,r,0,Math.PI*2);g.fill()
    }
    face(167,silver);face(153,'#171918');face(139,silver);face(132,'#1e282e')
    for(let k=0;k<60;k++){
      g.fillStyle='#ebddbd';g.fillRect(-2,-126,4,k%5?6:17);g.rotate(Math.PI/30)
    }
    for(const a of [.97,-.65,2.56]){
      g.save();g.rotate(a);g.fillStyle=a>1?'#b74329':'#fff7e1'
      g.fillRect(-2,-100,a>1?3:7,119);g.restore()
    }
    face(9,silver);g.restore()
    g.fillStyle='#dccca9';g.fillRect(347,148,231,3)
    g.font='49px Georgia';g.fillStyle='#e9dfc5';g.fillText('12   3   6   9',335,127)
    for(let i=0;i<50;i++)g.fillRect(349+i*4.52,347,2,i%5?6:18)
  }else{
    // ARISTA, Mylenko 175. Do not guess the small line at left.
    g.fillStyle='#302d33';g.textAlign='center';g.font='56px Georgia, serif'
    g.fillText('A R I S T A',452,64,307)
    g.fillRect(282,74,337,2)
    const silver=g.createLinearGradient(0,-102,0,102)
    for(const [t,c] of [[0,'#35343d'],[.16,'#f7f4ed'],[.32,'#72747e'],[.43,'#fffefa'],[.72,'#45434a'],[.94,'#f6f4ea'],[1,'#48444a']] as const)
      silver.addColorStop(t,c)
    for(const [x,y,angle,scale] of [[395,233,.12,.9],[493,227,-.19,1]]){
      g.save();g.translate(x,y);g.rotate(angle);g.scale(scale,scale)
      for(let i=0;i<26;i++){
        g.fillStyle=i===25?'#aaa8a4':silver
        g.beginPath();g.ellipse(i,0,44,104,0,0,Math.PI*2)
        g.ellipse(i,0,39,96,0,0,Math.PI*2);g.fill('evenodd')
      }
      for(let i=-3;i<=3;i++){
        const a=i*.41
        g.fillStyle='#353441';g.beginPath()
        g.ellipse(12-44*Math.cos(a),104*Math.sin(a),6,7*Math.cos(a),0,0,Math.PI*2);g.fill()
      }
      g.restore()
    }
  }
  for(let i=0;i<6800;i++){
    g.fillStyle=i%2?'#dfbc9921':'#27272330'
    g.fillRect(rnd()*640,rnd()*460,rnd()*2,1.68)
  }
  const map=new T.CanvasTexture(canvas)
  map.colorSpace=T.SRGBColorSpace;map.anisotropy=Math.min(4,device.anisotropy)
  const panel=new T.MeshStandardMaterial({map,roughness:.78})
  panels.set(kind,panel)
  return panel
}

export function plazaAdvertising(w:World,c:Cell,b:Batch,lod:number){
  for(const {p:[x,z],yaw,kind} of plazaBoards){
    if(w.near(x,z)!==c)continue
    const y=w.height(x,z),dx=Math.sin(yaw),dz=Math.cos(yaw)
    b.block(x,y+.212,z,1.079,.636,.748,0x827d71,yaw)
    // End the upright at the lower rail so it cannot pierce the poster.
    b.block(x,y+1.49,z,.41,2.98,.371,0x777977,yaw)
    b.block(x,y+4.513,z,4.11,3.074,.26,0x575756,yaw)
    b.stamp(pane,sheet(kind),x+dx*.145,y+4.513,z+dz*.145,3.953,2.89,1,
      new T.Quaternion().setFromAxisAngle(up,yaw),0xffffff)
    if(lod)continue
    for(const side of [-1,1]){
      b.block(x,y+4.513+side*1.493,z,4.11,.109,.342,0xa6a297,yaw)
      b.block(x+side*dz*.968-dx*.181,y+4.45,z-side*dx*.968-dz*.181,.083,3.09,.106,0x898b81,yaw)
    }
    b.shadow(x,y,z,1.58,1.17,yaw)
  }
}
