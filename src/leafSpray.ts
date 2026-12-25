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
  paint(outer?clumps(c):draw(c))
  const map=uploadOnce(new T.CanvasTexture(c))
  map.colorSpace=T.SRGBColorSpace
  map.anisotropy=Math.min(4,device.anisotropy)
  return map
}

// The outer shoots of a crown. Each card is seen at a tenth of its size, so
// single leaves average out. What survives is the clump: leaves lit from above
// over a dark hollow, with sky between one clump and the next. Paint those,
// the deep ones first.
function* clumps(c:HTMLCanvasElement){
  const g=c.getContext('2d')!,r=random(8953)
  if(c.width!==768)g.scale(c.width/768,c.height/768)
  g.lineCap='round'
  const all=Array.from({length:46},(_,i)=>{
    // Even spacing by the golden angle, then a shake: no rows and no rings.
    const a=i*2.39996,d=Math.sqrt((i+.5)/46)
    return {x:384+(d*Math.cos(a)*292)+(r()-.5)*70,y:318+d*Math.sin(a)*258+(r()-.5)*60,size:40+r()*30,deep:r()}
  }).filter(p=>p.y<384||Math.abs(p.x-384)<(768-p.y)*.72)
  g.strokeStyle='#40382a'
  for(const p of all){
    g.lineWidth=1.5+r()*3
    g.beginPath();g.moveTo(384,768);g.quadraticCurveTo(384+(p.x-384)*.35,p.y+(768-p.y)*.3,p.x,p.y);g.stroke()
  }
  all.sort((a,b)=>b.deep-a.deep)
  for(const [i,p] of all.entries()){
    const n=34
    for(let k=0;k<n;k++){
      const a=r()*Math.PI*2,d=Math.sqrt(r())*p.size,x=p.x+Math.cos(a)*d*1.2,y=p.y+Math.sin(a)*d*.85
      // Later leaves lie on top: higher in the clump, and in more light.
      const lift=k/n,top=.5-(y-p.y)/(p.size*1.7)
      const light=8+(1-p.deep*.6)*(9+42*lift*top+(r()<.18?17:0)*lift)+r()*5
      const size=19+r()*17
      g.save()
      g.translate(x,y-lift*p.size*.2)
      // Leaves hang outward and down around the clump.
      g.rotate(Math.atan2(y-p.y,x-p.x)+Math.PI/2+(r()-.5)*1.9)
      g.scale(size*(.5+r()*.5),size)
      g.beginPath()
      g.moveTo(0,.45)
      g.bezierCurveTo(-.52,.2,-.5,-.25,0,-.6)
      g.bezierCurveTo(.5,-.25,.52,.2,0,.45)
      g.fillStyle='hsl('+(70+r()*22)+' '+(38+r()*12)+'% '+light+'%)'
      g.fill()
      g.restore()
    }
    if(i%8===7)yield
  }
}

function* draw(c:HTMLCanvasElement){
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
    const segments=depth?6:8
    for(let i=0;i<segments;i++){
      g.rotate((r()-.5)*.33)
      g.lineWidth=width*(1-.63*i/segments)
      g.strokeStyle=depth?'#695338':'#8c863e'
      g.beginPath();g.moveTo(0,0);g.lineTo(0,-len/segments);g.stroke()
      g.translate(0,-len/segments)
      const sign=i%2?-1:1
      if(!depth){
        leaf(7+r()*14,sign,tone+r()*24)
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
