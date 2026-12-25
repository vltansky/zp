import * as T from 'three'
import {device} from './deviceProfile.ts'
import type {Batch} from './street.ts'
import type {Point} from './types.ts'
import {uploadOnce} from './uploadOnce.ts'

const paper=new T.PlaneGeometry(),up=new T.Vector3(0,1,0)
const finishes=new Map<string,T.MeshStandardMaterial>()

// A handful of repeated paper layouts and display cases share one material
// per style. The text and merchandise are illustrative, not tenancy records.
function finish(style:string){
  const cached=finishes.get(style)
  if(cached)return cached
  const canvas=document.createElement('canvas')
  const W=768,H=384,scale=Math.min(1,device.textureSize/Math.max(W,H))
  canvas.width=Math.round(W*scale);canvas.height=Math.round(H*scale)
  const g=canvas.getContext('2d')!
  if(scale<1)g.scale(scale,scale)
  let state=2597+style.charCodeAt(0)
  const rnd=()=>((state=Math.imul(state,1664525)+1013904223)>>>0)/4294967296
  const rect=(x:number,y:number,w:number,h:number,c:string|CanvasGradient)=>{
    g.fillStyle=c;g.fillRect(x,y,w,h)
  }
  const text=(s:string,x:number,y:number,size:number,c:string,w=W-30)=>{
    g.fillStyle=c;g.textAlign='center';g.font='bold '+size+'px Arial';g.fillText(s,x,y,w)
  }
  const colours=['#dfbeb2','#b8ab81','#716f5c','#cac4be','#b18b55','#f7e9d3','#8a493b','#647a81','#c8a36b']
  const pick=()=>colours[Math.floor(rnd()*colours.length)]
  if(style==='kiosk'){
    rect(0,0,W,H,'#211c1a')
    for(let k=0;k<4;k++){
      const l=k*192
      const grad=g.createLinearGradient(0,0,0,H)
      grad.addColorStop(0,'#171c20');grad.addColorStop(.3,'#4e4639');grad.addColorStop(1,'#160f0c')
      rect(l+3,0,186,H,grad)
      for(let row=0;row<5;row++){
        const y=87+row*69
        for(let x=l+12;x<l+163;){
          const w=13+Math.floor(23*rnd()),h=28+31*rnd()
          rect(x,y-h,w,h,pick());rect(x,y-h+4,w,8,pick())
          for(let j=0;j<5;j++)rect(x+2,y-h+15+2.5*j,w*(.4+rnd()*.5),1,'#5537298c')
          if(rnd()>.5)rect(x+1,y-9,w*.7,8,'#fff5c9')
          x+=w+1
        }
        rect(l+3,y,186,6,'#ac9980');rect(l+3,y+6,186,8,'#120b0aab')
      }
      rect(l,0,6,H,'#9e9a87')
      rect(l+6,0,180,H,'#32506349')
      g.fillStyle='#e6f9fc2a';g.beginPath();g.moveTo(l+12,0);g.lineTo(l+100,0)
      g.lineTo(l+165,267);g.lineTo(l+113,236);g.fill()
    }
  }else if(style==='notices'){
    rect(0,0,W,H,'#81786a')
    for(let i=0;i<81;i++){
      g.save();g.translate(rnd()*W-33,rnd()*H-35);g.rotate((rnd()-.5)*.23)
      rect(1,2,94,117,'#34302e');rect(0,0,92,115,pick())
      rect(3,4,86,17,pick())
      for(let k=0;k<14;k++)rect(6,27+k*5,52+27*rnd(),2,'#372c29ae')
      for(let k=0;k<9;k++)rect(4+k*10,101,1,14,'#615448')
      g.restore()
    }
  }else if(style==='tags'){
    g.clearRect(0,0,W,H)
    for(let i=0;i<5;i++){
      const x=16+i*139,y=145+rnd()*96
      g.strokeStyle=i%2?'#273031b9':'#45262bb0';g.lineWidth=6+10*rnd()
      g.beginPath();g.moveTo(x,y)
      for(let j=0;j<5;j++)g.bezierCurveTo(x+180*rnd(),y-202*rnd(),x+88*rnd(),y+199*rnd(),x+127*rnd(),y+176*(rnd()-.5))
      g.stroke()
    }
  }else{
    const way=style==='exit',blue=style==='films'
    rect(0,0,W,H,way?'#204c71':blue?'#273f53':'#d4bd87')
    if(way){
      rect(9,9,W-18,4,'#e7e1cd');rect(9,H-13,W-18,4,'#e7e1cd')
      text('ВИХІД',W/2,246,169,'#f1eee0')
    }else{
      g.fillStyle=blue?'#c18f50':'#983b2c';g.beginPath();g.arc(165,186,139,0,Math.PI*2);g.fill()
      if(blue)for(let i=0;i<5;i++){
        const a=i*1.256
        g.fillStyle='#202e39';g.beginPath();g.arc(165+79*Math.sin(a),186+79*Math.cos(a),34,0,Math.PI*2);g.fill()
      }
      else text('%',164,242,166,'#eadcab')
      text(blue?'КІНО':'ЗНИЖКИ',525,179,95,blue?'#f2e9d1':'#583a32',402)
      text(blue?'ім. О. Довженка':'сезонний розпродаж',524,245,39,blue?'#e2aa72':'#913822',400)
      rect(0,326,W,58,blue?'#151c2b':'#942e26')
    }
    for(let i=0;i<12;i++)rect(51+i*64,0,3,H,'#2520171f')
    for(let i=0;i<220;i++)rect(W*rnd(),H*rnd(),1+9*rnd(),2,'#d8d2bd66')
  }
  const map=uploadOnce(new T.CanvasTexture(canvas))
  map.colorSpace=T.SRGBColorSpace;map.anisotropy=Math.min(4,device.anisotropy)
  const material=new T.MeshStandardMaterial({map,roughness:.55,alphaTest:.3,emissiveMap:map,emissive:0x59554e})
  finishes.set(style,material)
  return material
}

export function board(batch:Batch,point:Point,y:number,angle:number,w:number,h:number,style:string){
  const q=new T.Quaternion().setFromAxisAngle(up,-angle)
  batch.stamp(paper,finish(style),point[0],y,point[1],w,h,1,q,0xffffff)
}
