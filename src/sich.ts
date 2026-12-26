import * as T from 'three'
import {device} from './deviceProfile.ts'
import {random,type World} from './geography.ts'
import type {Site} from './landmarks.ts'
import {uploadOnce} from './uploadOnce.ts'

type Chamber={x:number;z:number;r:number;main:boolean}
// Centres follow OSM way 426011451. The 22 m overall height is from the
// opening report. Relative proportions are fitted to the south elevation.
export const churchVolumes:Chamber[]=[
  {x:-2628,z:-815.65,r:3.37,main:false},
  {x:-2614,z:-815.57,r:3.37,main:false},
  {x:-2621,z:-815.65,r:5.06,main:true},
]
export const peakHeight=(volume:Chamber)=>volume.main?22:17.68

// Produce reusable shingle and split timber maps once for the three towers.
function timber(shingle:boolean){
  const c=document.createElement('canvas')
  const w=1024,h=shingle?512:128,scale=Math.min(1,device.textureSize/Math.max(w,h))
  c.width=Math.max(1,Math.round(w*scale));c.height=Math.max(1,Math.round(h*scale))
  const g=c.getContext('2d')!,rand=random(2031)
  if(scale<1)g.scale(c.width/w,c.height/h)
  g.fillStyle='#4a423d';g.fillRect(0,0,w,h)
  if(shingle){
    for(let row=0;row<=16;row++)for(let i=-1;i<16;i++){
      const x=i*64+(row%2)*32,y=row*32-19
      const tone=108+rand()*115
      const grad=g.createLinearGradient(x,y,x+37,y+26)
      grad.addColorStop(0,'#433932')
      grad.addColorStop(.6,'rgb('+tone+','+tone+','+(tone-6)+')')
      grad.addColorStop(1,'#726255')
      g.beginPath();g.moveTo(x,y);g.lineTo(x+31,y+24);g.lineTo(x+62,y);g.lineTo(x+62,y+30)
      g.lineTo(x+31,y+54);g.lineTo(x,y+30);g.closePath()
      g.fillStyle=grad;g.fill();g.strokeStyle='#49433c';g.lineWidth=2;g.stroke()
    }
  }else{
    const grad=g.createLinearGradient(0,0,0,128)
    for(const [t,colour] of [[0,'#534942'],[.12,'#918478'],[.37,'#ded4c9'],[.85,'#bfafa1'],[1,'#64564a']] as const)grad.addColorStop(t,colour)
    g.fillStyle=grad;g.fillRect(0,0,1024,128)
    for(let i=0;i<1450;i++){
      const x=rand()*1024,y=rand()*128
      g.beginPath();g.moveTo(x,y)
      g.quadraticCurveTo(x+40,y+rand()*9-4,x+rand()*220,y+rand()*6-3)
      g.strokeStyle=i%5?'#38231723':'#fff5e977';g.lineWidth=.2+rand()*1.5;g.stroke()
    }
  }
  const map=uploadOnce(new T.CanvasTexture(c))
  map.wrapS=T.RepeatWrapping;map.repeat.x=shingle?12:7
  map.colorSpace=T.SRGBColorSpace;map.anisotropy=Math.min(4,device.anisotropy)
  return new T.MeshStandardMaterial({map,bumpMap:map,bumpScale:shingle?.15:.074,roughness:.89})
}
export function church(w:World,s:Site){
  const rnd=random(447),log=timber(false),tiles=timber(true)
  const body=new T.CylinderGeometry(1,1,1,8,1,false,Math.PI/8)
  const roof=new T.CylinderGeometry(.57,1,1,8,1,false,Math.PI/8)
  const ball=new T.SphereGeometry(.5,8,6)
  const cap=new T.LatheGeometry([[.82,0],[1,.21],[.91,.42],[.47,.68],[.18,.96],[.04,1.49]].map(([a,b])=>new T.Vector2(a,b)),8,Math.PI/8)
  const metal=new T.MeshStandardMaterial({metalness:.53,roughness:.31,side:T.DoubleSide})
  const y=w.height(-2621,-815.65)
  const white=0xe5e0dc
  for(const volume of churchVolumes){
    const {x,z,r,main}=volume,h=main?10:7.51,peak=peakHeight(volume)
    s.at(x,y,z)
    s.put(0,-.84,0,r,2.66,r,0x655544,body)
    function walls(base:number,height:number,radius:number){
      const n=Math.ceil(height/.244),step=height/n
      for(let i=0;i<n;i++){
        const size=radius+rnd()*.035
        s.put(0,base+(i+.5)*step,0,size,step*.981,size,[0xc6c8c4,0xbcbdb8,0xb2b3ae,0xb7b6b0][Math.floor(rnd()*4)],body,log)
        for(let k=0;k<8;k++){
          const a=(.5+k)*Math.PI/4,u=Math.cos(a)*size,v=Math.sin(a)*size
          const angle=(k+(i%2))*Math.PI/4
          s.put(u,base+step*(i+.5),v,.32+rnd()*.16,step*.94,.206,i%3?0x978779:0x87796a,undefined,undefined,-angle)
        }
      }
      s.put(0,base+height/2,0,radius-.07,height,radius-.07,0x483628,body)
    }
    function eaves(base:number,height:number,radius:number){
      s.put(0,base+height/2,0,radius,height,radius,0xd2d6d8,roof,tiles)
      s.put(0,base-.095,0,radius*.98,.19,radius*.98,0x695e51,body)
      for(let k=0;k<8;k++){
        const a=(.5+k)*Math.PI/4,u=Math.cos(a)*radius,v=Math.sin(a)*radius
        s.bar(u,base,v,u*.57,base+height,v*.57,.131,0xbab4a8)
        for(let j=0;j<14;j++){
          const b=a+(j/14)*Math.PI/4
          const d=radius*.924/Math.cos(b-a-Math.PI/8)
          s.put(Math.cos(b)*d,base-.102,Math.sin(b)*d,.083,.127,.16,0x6b5343)
        }
      }
    }
    function opening(radius:number,level:number,width:number,height:number,round=false){
      const d=radius*.924+.056
      const q=new T.Quaternion().setFromAxisAngle(new T.Vector3(1,0,0),Math.PI/2)
      for(const [delta,color] of [[0,white],[.146,0x83858a]]){
        const size=width-delta
        if(!round)s.put(0,level,d+delta*.3,size,height-delta,.085,color)
        s.put(0,level+(round?0:height/2),d+delta*.38,size*.529,.094,size*.529,color,body,undefined,0,q)
      }
      const hh=round?width:height
      for(const dir of [-1,1])s.put(dir*.158*width,level+(round?0:width*.115),d+.105,.039,hh+(round?-.19:width*.35),.039,white)
      for(let i=-2;i<=2;i++)s.put(0,level+hh*i*.19,d+.103,width*(round&&Math.abs(i)===2?.63:.915),.039,.03,white)
    }
    const first=main?13.05:10.04,drum=main?2.06:1.84
    const upper=peak-4.97
    walls(.39,h-.39,r)
    eaves(h,first-h,r+.48)
    walls(first,drum,r*.654)
    eaves(first+drum,upper-(first+drum),r*.748)
    walls(upper,1.56,r*.309)
    s.put(0,upper+1.58,0,r*.35,.14,r*.35,0x53483e,body)
    s.put(0,upper+1.637,0,r*.30,.265,r*.30,0x473d36,body)
    s.put(0,upper+1.76,0,r*.331,1.32,r*.331,0x949090,cap,metal)
    s.bar(0,peak-1.89,0,0,peak,0,.065,0x73583a)
    s.bar(-.35,peak-.39,0,.35,peak-.39,0,.057,0x73583a)
    for(const [u,v] of [[-.35,.39],[.35,.39],[0,.83],[0,.08]])s.put(u,peak-v,0,.105,.105,.105,0xc6ad7e,ball,metal)
    for(const i of [0,2,4,6]){
      if(main&&i%4===2||!main&&(i===2&&x< -2621||i===6&&x> -2621))continue
      s.at(x,y,z,i*Math.PI/4)
      opening(r,main?6.02:5.38,1.27,main?2.54:1.95)
      if(main)opening(r,9.055,1.35,1.35,true)
      opening(r*.654,first+drum*.399,main?.91:.77,1.065)
    }
    if(main){
      s.at(x,y,z)
      s.put(0,1.38,4.77,1.58,2.8,.13,0x382b22)
      for(let i=-4;i<=4;i++)s.put(i*.166,1.38,4.85,.158,2.76,.085,0x796651)
      for(let i=0;i<10;i++)s.put(0,2.78+i*.129,5.89-.117*i,4.21-.314*i,.169,.355,i%2?0x746553:0xb6abad)
      for(const dir of [-1,1]){
        const a=dir*.847
        s.put(a,1.39,5.939,.17,2.97,.17,0x897461)
        s.bar(a,2.19,5.86,a+dir*.68,2.74,5.86,.134,0x685850)
        s.bar(a,2.71,5.86,a*.5,4.06,4.8,.097,0xd4cabc)
      }
      for(let i=0;i<8;i++){
        s.put(0,.223+.309*i,4.935,1.55,.03,.026,0x584a37)
      }
      s.put(.434,1.27,4.966,.092,.272,.049,0x272220)
      s.put(.381,1.339,5.011,.208,.061,.076,0x998159)
      s.put(0,4.34,4.82,.72,.79,.09,0x493c31)
      s.put(0,4.34,4.88,.54,.627,.06,0x536e8a)
      s.put(0,4.443,4.931,.227,.227,.042,0xe3b868,ball)
    }
  }
  // The palisade and towers belong to this same streaming site. Share
  // both uploads for its lifetime, including re-entry after eviction.
  return {log,tiles}
}
