import * as T from 'three'
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js'
import type {World} from '../../geography.ts'
import type {Site} from '../../landmarks.ts'
import {uploadOnce} from '../../uploadOnce.ts'
import {arc,entry,gate,gateYaw,span,sweep,wing,rows} from './dubovyiPlan.ts'

const limestone=0xead8b8,cap=0xd0bc97,cream=0xf6efdc
const rise=6.1,depth=.83

// One atlas for the old inscription, oak leaf, crossbar and both greetings.
// The front faces Hliserna, so the viewer's right is local -x.
function lettering(s:Site){
  const canvas=document.createElement('canvas')
  canvas.width=canvas.height=512
  const g=canvas.getContext('2d')!
  g.textAlign='center'
  g.textBaseline='middle'
  g.fillStyle='#086252'
  g.font='900 48px Arial, sans-serif'
  for(const [i,ch] of [...'ДУБОВИЙ  ГАЙ'].entries()){
    const angle=(i-5.5)*.247
    g.save()
    g.translate(256+208*Math.sin(angle),257-208*Math.cos(angle))
    g.rotate(angle)
    g.fillText(ch,0,0)
    g.restore()
  }
  g.save()
  g.translate(338,60)
  g.rotate(-.3)
  for(let i=0;i<4;i++)for(const side of [-1,1]){
    g.beginPath()
    g.ellipse(side*(4+i),i*11-10,7,16,side*.65,0,Math.PI*2)
    g.fill()
  }
  g.restore()
  g.fillStyle='#12604a'
  g.fillRect(0,320,512,80)
  g.fillStyle='#ffdd45'
  g.font='900 65px Arial, sans-serif'
  g.fillText('П А Р К',256,364)
  g.strokeStyle='#e5e2ad'
  g.lineWidth=4
  for(const side of [-1,1]){
    g.save()
    g.translate(256+side*189,358)
    g.rotate(side*.62)
    for(let i=-2;i<=2;i++)for(const k of [-1,1]){
      g.beginPath()
      g.ellipse(i*11,8*k,10,6,k*.6,0,Math.PI*2)
      g.stroke()
    }
    g.restore()
  }
  g.fillStyle='#a32c34'
  g.font='900 55px Arial, sans-serif'
  for(const [i,word] of ['ЛАСКАВО','ПРОСИМО'].entries())for(const [j,ch] of [...word].entries())
    g.fillText(ch,38+j*72,429+56*i)
  const map=uploadOnce(new T.CanvasTexture(canvas))
  map.colorSpace=T.SRGBColorSpace
  const ink=new T.MeshStandardMaterial({map,alphaTest:.38,roughness:.78})
  ink.userData.noShadow=true
  function strip(y:number,h:number,x=0,w=512){
    const face=new T.PlaneGeometry()
    const uv=face.attributes.uv
    for(let i=0;i<4;i++)uv.setXY(i,(x+uv.getX(i)*w)/512,1-(y+h-uv.getY(i)*h)/512)
    return face
  }
  const parts=[strip(0,310).scale(8.25,5,1).rotateY(Math.PI).translate(0,rise+1.65,-depth/2-.035),
    strip(320,80).scale(5.64,.88,1).rotateY(Math.PI).translate(0,5.45,-.5)]
  for(const side of [-1,1])for(let i=0;i<7;i++){
    const angle=.103+i*.076
    const [x,z]=arc(angle,13.97),index=side===1?6-i:i
    parts.push(strip(side===1?400:456,56,index*72+2,72)
      .scale(1.24,.82,1).rotateY(Math.PI+side*angle).translate(x*side,5.45,z))
  }
  s.put(0,0,0,1,1,1,0xffffff,mergeGeometries(parts),ink)
}

function cornice(side:number,half:number){
  const band=new T.Shape()
  for(let i=0;i<=24;i++){
    const [x,z]=arc(sweep*i/24,14.4+half)
    if(!i)band.moveTo(x*side,-z)
    else band.lineTo(x*side,-z)
  }
  for(let i=24;i>=0;i--){
    const [x,z]=arc(sweep*i/24,14.4-half)
    band.lineTo(x*side,-z)
  }
  band.closePath()
  return new T.ExtrudeGeometry(band,{depth:1,bevelEnabled:false}).rotateX(-Math.PI/2)
}

export function drawGate(w:World,s:Site){
  const y=w.height(...gate)
  s.at(gate[0],y,gate[1],gateYaw)
  const arch=new T.Shape()
  arch.absarc(0,0,span+.43,0,Math.PI,false)
  arch.absarc(0,0,span-.43,Math.PI,0,true)
  arch.closePath()
  const ring=new T.ExtrudeGeometry(arch,{depth,bevelEnabled:false,curveSegments:24})
  for(const side of [-1,1]){
    const beam=cornice(side,.4),lip=cornice(side,.47)
    for(const row of rows){
      s.put(0,5.025,row,1,.85,1,limestone,beam)
      s.put(0,5.875,row,1,.09,1,cream,lip)
    }
  }
  for(const row of rows){
    s.put(0,rise,row-depth/2,1,1,1,cream,ring)
    for(const side of [-1,1])for(const [i,[u,v]] of wing.entries()){
      const x=side*u,z=v+row,ground=w.height(...entry(x,z))-y-.12
      const width=i?.58:1.12,top=i?5.04:rise
      s.put(x,(top+ground)/2,z,width,top-ground,width,limestone)
      s.put(x,ground+.26,z,width+.12,.52,width+.12,cap)
      for(const h of i?[top]:[top,5.02]){
        s.put(x,h-.16,z,width+.18,.14,width+.18,cap)
        s.put(x,h-.04,z,width+.29,.12,width+.29,cream)
      }
    }
  }
  s.put(0,5.45,0,5.65,.88,.96,0x125742)
  lettering(s)
}
