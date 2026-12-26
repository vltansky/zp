import {paint} from './startupPaint.ts'
import * as T from 'three'
import {device} from './deviceProfile.ts'
import {random} from './geography.ts'
import {uploadOnce} from './uploadOnce.ts'
import {winter} from './season.ts'
import {snowyShoot} from './winterCrown.ts'

// A repeatable fan of small shoots replaces miniatures of whole trees on
// low branches. Bake it once so crossed layers still use one instanced draw.
export function leafSpray(outer=false){
  const c=document.createElement('canvas')
  const scale=Math.min(1,device.textureSize/768)
  c.width=c.height=Math.round(768*scale)
  const map=new T.CanvasTexture(c)
  map.colorSpace=T.SRGBColorSpace
  map.anisotropy=Math.min(4,device.anisotropy)
  if(outer){
    const levels=[c]
    while(levels.at(-1)!.width>1){
      const next=document.createElement('canvas')
      next.width=next.height=Math.floor(levels.at(-1)!.width/2)
      levels.push(next)
    }
    if(winter)snowyShoot(levels)
    else paint(sprig(levels))
    map.mipmaps=levels
    map.generateMipmaps=false
    // Same as uploadOnce, for every level.
    if(device.mobile)map.onUpdate=()=>{
      for(const level of levels)level.width=level.height=0
      map.onUpdate=null
    }
  }else{
    if(winter)snowyShoot([c])
    else paint(draw(c))
    uploadOnce(map)
  }
  return map
}

// The outer shoots of a crown. From across the street a whole card covers about
// fifty pixels. Averaged mips would leave a smooth blob with a hard edge there,
// so the small levels are painted again: fewer leaves, never much below two texels,
// from the same list, so the levels agree and cross over without a jump.
type Leaf={x:number;y:number;turn:number;wide:number;size:number;hue:number;sat:number;light:number;rank:number}
const smallest=1.9
function* sprig(levels:HTMLCanvasElement[]){
  const r=random(8953),leaves:Leaf[]=[]
  // Tufts at the ends of a forked shoot, spread by the golden angle.
  const tufts=Array.from({length:62},(_,i)=>{
    // Four uneven fingers: a round card would make every crown of round balls.
    const a=i*2.39996,d=Math.sqrt((i+.5)/62)*(.86+.2*Math.sin(a*4+1)+.12*Math.sin(a*7))
    return {x:384+d*Math.cos(a)*306+(r()-.5)*96,y:330+d*Math.sin(a)*278+(r()-.5)*88,size:20+r()*32,deep:r()}
  }).filter(p=>p.y<384||Math.abs(p.x-384)<(768-p.y)*.78)
  tufts.sort((a,b)=>b.deep-a.deep)
  const add=(x:number,y:number,turn:number,light:number)=>leaves.push({x,y,turn,wide:.5+r()*.5,size:14+r()*12,
    hue:70+r()*24,sat:36+r()*14,light,rank:r()})
  for(const p of tufts){
    const n=Math.round(p.size*1.15)
    for(let k=0;k<n;k++){
      // Dense in the middle, single leaves at the rim.
      const a=r()*Math.PI*2,d=r()**.7*p.size*1.5,x=p.x+Math.cos(a)*d*1.15,y=p.y+Math.sin(a)*d*.85
      // Later leaves lie on top: higher in the tuft, and in more light.
      const lift=k/n,top=Math.max(0,.55-(y-p.y)/(p.size*2))
      const light=6+(1-p.deep*.6)*(8+30*lift*top+(r()<.24?17:0)*lift)+r()*13
      add(x,y-lift*p.size*.2,Math.atan2(y-p.y,x-p.x)+Math.PI/2+(r()-.5)*2.2,light)
    }
  }
  const limbs=(g:CanvasRenderingContext2D,thin:number)=>{
    g.lineCap='round';g.strokeStyle='#40382a'
    // A few boughs fork into twigs. One line per tuft from the root would
    // fill the foot of the card with solid brown.
    const forks=[-190,-110,-35,40,115,185].map((dx,i)=>({x:384+dx,y:400+40*(i%2)-Math.abs(dx)*.1}))
    for(const p of forks){
      g.lineWidth=Math.max(thin,6)
      g.beginPath();g.moveTo(384,768);g.quadraticCurveTo(384+(p.x-384)*.4,560,p.x,p.y);g.stroke()
    }
    for(const p of tufts){
      const from=forks.reduce((a,b)=>Math.hypot(a.x-p.x,a.y-p.y)<Math.hypot(b.x-p.x,b.y-p.y)?a:b)
      g.lineWidth=Math.max(thin,1.5+2*p.deep)
      g.beginPath();g.moveTo(from.x,from.y);g.lineTo(p.x,p.y);g.stroke()
    }
  }
  let painted=0
  for(const [n,c] of levels.entries()){
    const g=c.getContext('2d')!,scale=c.width/768,least=smallest/scale
    // Leaves of the first levels are large enough for a plain reduction.
    if(n&&(least<9||c.width<24)){
      g.imageSmoothingQuality='high'
      g.drawImage(levels[n-1],0,0,c.width,c.height)
      continue
    }
    g.scale(scale,scale)
    limbs(g,.7/scale)
    for(const leaf of leaves){
      const size=Math.max(leaf.size,least)
      if(leaf.rank>1.25*(leaf.size/size)**2)continue
      g.save()
      g.translate(leaf.x,leaf.y);g.rotate(leaf.turn);g.scale(size*leaf.wide,size)
      g.beginPath()
      if(n)g.ellipse(0,0,.34,.56,0,0,Math.PI*2)
      else{
        g.moveTo(0,.45)
        g.bezierCurveTo(-.52,.2,-.5,-.25,0,-.6)
        g.bezierCurveTo(.5,-.25,.52,.2,0,.45)
      }
      g.fillStyle='hsl('+leaf.hue+' '+leaf.sat+'% '+leaf.light+'%)'
      g.fill()
      g.restore()
      if(++painted%400===0)yield
    }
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
