import {paint} from './startupPaint.ts'
import * as T from 'three'
import {device} from './deviceProfile.ts'
import {random} from './geography.ts'
import {uploadOnce} from './uploadOnce.ts'

// A repeatable fan of small shoots replaces miniatures of whole trees on
// low branches. Bake it once so crossed layers still use one instanced draw.
export function leafSpray(outer=false){
  const c=document.createElement('canvas')
  const scale=Math.min(1,device.textureSize/768)
  c.width=c.height=Math.round(768*scale)
  paint(draw(c,outer))
  const map=uploadOnce(new T.CanvasTexture(c))
  map.colorSpace=T.SRGBColorSpace
  map.anisotropy=Math.min(4,device.anisotropy)
  return map
}

function* draw(c:HTMLCanvasElement,outer:boolean){
  const g=c.getContext('2d')!,r=random(8953)
  if(c.width!==768)g.scale(c.width/768,c.height/768)
  g.translate(384,768)
  g.lineCap='round'
  const leaf=(size:number,side:number,light:number)=>{
    g.save()
    g.rotate(side*(.38+r()*1.14))
    g.scale(size*(.35+r()*.52),size)
    g.beginPath()
    g.moveTo(0,0)
    g.bezierCurveTo(-.47,-.22,-.51,-.56,0,-1)
    g.bezierCurveTo(.48,-.54,.4,-.21,0,0)
    const hue=62+r()*28
    g.fillStyle='hsl('+hue+' 57% '+Math.max(10,light)+'%)'
    g.fill()
    g.beginPath();g.moveTo(0,0);g.lineTo(0,-.87)
    g.lineWidth=.055;g.strokeStyle='#fff6bc5e';g.stroke()
    g.restore()
  }
  const shoot=(len:number,width:number,depth:number,tone:number)=>{
    const segments=outer&&depth===1?5:depth?6:8
    for(let i=0;i<segments;i++){
      g.rotate((r()-.5)*.33)
      g.lineWidth=width*(1-.63*i/segments)
      g.strokeStyle=depth?'#695338':'#8c863e'
      g.beginPath();g.moveTo(0,0);g.lineTo(0,-len/segments);g.stroke()
      g.translate(0,-len/segments)
      const sign=i%2?-1:1
      if(!depth){
        leaf(outer?13+r()*20:7+r()*14,sign,tone+r()*24)
        if(r()<.29)leaf(8+r()*9,-sign,tone+r()*16)
      }else if(i>0){
        g.save()
        g.rotate(sign*(.32+r()*.84))
        shoot(len*(.41+r()*.29),width*.48,depth-1,tone+3.7*(i-3))
        g.restore()
      }
    }
  }
  const count=5
  for(let j=0;j<count;j++){
    g.save()
    g.rotate((j/(count-1)-.5)*1.24+(r()-.5)*.18)
    shoot(278+r()*90,6+r()*4,3,12+r()*22)
    g.restore()
    yield
  }
  const edge=g.createRadialGradient(0,-380,248,0,-380,378)
  edge.addColorStop(0,'#fff')
  edge.addColorStop(1,'#fff0')
  g.globalCompositeOperation='destination-in'
  g.beginPath()
  g.rect(-384,-768,768,682)
  g.clip()
  g.fillStyle=edge
  g.fillRect(-384,-768,768,682)
}
