import {clamp,distance,isDrive,nearest} from '../../planar.ts'
import type {City,Point} from '../../types.ts'
import {symbols} from './steps.ts'
import {pins,type Design,type Pin} from './gold.ts'

export const colors={cops:'#73c7ff',robbers:'#ff9776',gold:'#ffcd51'}
export function cityPlan(c:HTMLCanvasElement,city:City,game:()=>Design,paths:()=>{path:Point[],color:string}[],editable:(k:Pin)=>boolean,place:(p:Point,pin?:Pin|number)=>void,stops:()=>Point[]|undefined,canMove:()=>boolean){
  const g=c.getContext('2d')!
  let center:Point=[450,-160],zoom=1,w=0,h=0
  const [left,top,right,bottom]=city.bounds
  const lines=city.roads.filter(isDrive).map(r=>{
    const path=new Path2D()
    let x=Infinity,z=Infinity,u=-Infinity,v=-Infinity
    for(const [a,b] of r.p){path.lineTo(a,b);x=Math.min(a,x);u=Math.max(a,u);z=Math.min(b,z);v=Math.max(b,v)}
    return {r,path,x,z,u,v}
  })
  // Bucket building footprints once per editor so panning only draws nearby blocks.
  const blocks=new Map<number,Path2D>()
  const tile=(x:number,y:number)=>x*1024+y
  for(const {p} of city.buildings){
    if(!p.length)continue
    const key=tile(Math.floor(p[0][0]/256),Math.floor(p[0][1]/256))
    const path=blocks.get(key)??new Path2D()
    blocks.set(key,path)
    path.moveTo(...p[0])
    for(const q of p)path.lineTo(...q)
    path.closePath()
  }
  const xy=([x,z]:Point):Point=>[(x-center[0])*zoom+w/2,(z-center[1])*zoom+h/2]
  const pos=(e:PointerEvent):Point=>{
    const b=c.getBoundingClientRect()
    return [(e.clientX-b.left-w/2)/zoom+center[0],(e.clientY-b.top-h/2)/zoom+center[1]]
  }
  let drag:{pin:Pin|number;point:Point}|undefined
  function draw(){
    w=c.clientWidth;h=c.clientHeight
    if(!w||!h)return
    const ratio=Math.min(2,devicePixelRatio)
    c.width=w*ratio;c.height=h*ratio;g.scale(ratio,ratio)
    const [a,b]=center
    const shown=lines.filter(l=>l.x<a+w/2/zoom&&l.u>a-w/2/zoom&&l.z<b+h/2/zoom&&l.v>b-h/2/zoom)
    g.save();g.translate(w/2,h/2);g.scale(zoom,zoom);g.translate(-a,-b)
    if(zoom>.19){
      for(let x=Math.floor((a-w/2/zoom)/256)-1;x<=(a+w/2/zoom)/256+1;x++)
        for(let y=Math.floor((b-h/2/zoom)/256)-1;y<=(b+h/2/zoom)/256+1;y++){
          const block=blocks.get(tile(x,y))
          if(!block)continue
          g.fillStyle='#203639';g.fill(block)
          g.save();g.translate(-3,-4);g.fillStyle='#838b80';g.fill(block);g.restore()
        }
    }
    g.lineCap='round';g.lineJoin='round'
    for(const {r,path} of shown){
      g.strokeStyle=r.type==='service'?'#778583':r.w>9?'#d0caba':'#acb4ab'
      const surface=g.strokeStyle
      g.strokeStyle='#283c42';g.lineWidth=Math.max(1/zoom,r.w)+2/zoom;g.stroke(path)
      g.strokeStyle=surface;g.lineWidth=Math.max(1/zoom,r.w);g.stroke(path)
    }
    g.restore()
    const names=new Set<string>()
    g.font='600 12px system-ui';g.textAlign='center';g.lineWidth=3
    for(const {r} of shown)if(r.name&&r.w>5&&!names.has(r.name)&&names.size<14){
      for(let i=1;i<r.p.length;i++){
        const [x,y]=xy(r.p[i-1]),[u,v]=xy(r.p[i])
        if(Math.hypot(x-u,y-v)<145||(x+u)<100||(x+u)>2*w-100||y+v<40||y+v>2*h-40)continue
        names.add(r.name);g.save();g.translate((x+u)/2,(y+v)/2);g.rotate(Math.atan2(v-y,u-x)+(u<x?Math.PI:0))
        g.strokeStyle='#19262c';g.fillStyle='#e4edf0';g.strokeText(r.name,0,3);g.fillText(r.name,0,3);g.restore();break
      }
    }
    for(const {path,color} of paths()){
      g.lineWidth=3;g.strokeStyle=color;g.fillStyle=color
      g.beginPath()
      let gap=0
      for(const [i,q] of path.entries()){
        const [x,y]=xy(q)
        if(!i){g.moveTo(x,y);continue}
        g.lineTo(x,y)
        const [a,b]=xy(path[i-1]),len=Math.hypot(x-a,y-b)
        if(!len)continue
        for(let j=gap||34;j<len;j+=58){
          g.save();g.translate(a+(x-a)*j/len,b+(y-b)*j/len);g.rotate(Math.atan2(y-b,x-a))
          const arrow=new Path2D('M 8 0 L -5 -6 L -5 6 Z');g.fill(arrow);g.restore()
        }
        gap=((gap||34)-len)%58;if(gap<0)gap+=58
      }
      g.stroke()
    }
    const points=stops()
    if(points)points.forEach((q,i)=>{
      const [x,y]=xy(drag?.pin===i?drag.point:q)
      g.fillStyle=!i?'#c2fb28':i===points.length-1?'#ffc54e':'#fff'
      g.strokeStyle='#0c162b';g.lineWidth=3
      g.beginPath();g.arc(x,y,15,0,2*Math.PI);g.fill();g.stroke()
      g.fillStyle='#0c162b';g.font='bold 15px system-ui';g.fillText(String(i+1),x,y+5)
    })
    else pins.forEach(t=>{
      const p=drag?.pin===t?drag.point:game().points[t];if(!p)return
      const [x,y]=xy(p)
      g.save();g.translate(x,y)
      g.fillStyle=t==='gold'?'#ae7400':t==='cops'?'#114acc':'#c24808'
      const pin=new Path2D('M0 0 Q-19 -16 -19 -27 A19 19 0 1 1 19 -27 Q19 -16 0 0')
      g.lineWidth=2;g.strokeStyle='#fff';g.fill(pin);g.stroke(pin)
      g.translate(-12,-39);g.fillStyle='white';g.fill(new Path2D(symbols[t]),'evenodd');g.restore()
    })
    g.fillStyle='white';g.font='12px system-ui';g.textAlign='left';g.fillText('100 m',15,h-26);g.fillRect(15,h-20,100*zoom,2)
  }
  function fit(){
    const p=stops()?.slice()??Object.values(game().points)
    if(!p.length){center=[800,-130];zoom=.72}
    if(p.length){
      for(const item of paths())p.push(...item.path)
      const x=p.map(q=>q[0]),z=p.map(q=>q[1])
      center=[(Math.max(...x)+Math.min(...x))/2,(Math.max(...z)+Math.min(...z))/2]
      zoom=clamp(Math.min((c.clientWidth-68)/(Math.max(...x)-Math.min(...x)+90),(c.clientHeight-130)/(Math.max(...z)-Math.min(...z)+90)),.04,2)
    }
    draw()
  }
  function scale(f:number){zoom=clamp(zoom*f,.04,3);draw()}
  let down:{x:number;y:number;p:Point;pin?:Pin|number;moved:boolean}|undefined
  c.onpointerdown=e=>{
    c.setPointerCapture(e.pointerId)
    const [x,y]=pos(e)
    const i=canMove()?stops()?.findIndex(q=>distance(q,[x,y])*zoom<=19):-1
    const pin=i!==undefined&&i>=0?i:pins.find(k=>editable(k)&&game().points[k]&&distance(game().points[k]!,[x,y+19/zoom])*zoom<=28)
    down={x:e.clientX,y:e.clientY,p:center,pin,moved:false}
  }
  c.onpointermove=e=>{
    if(!down)return
    const dx=e.clientX-down.x,dy=e.clientY-down.y
    if(Math.hypot(dx,dy)>5)down.moved=true
    if(!down.moved)return
    if(down.pin!==undefined){drag={pin:down.pin,point:pos(e)};draw();return}
    center=[clamp(down.p[0]-dx/zoom,left,right),clamp(down.p[1]-dy/zoom,top,bottom)]
    draw()
  }
  c.onpointercancel=()=>{down=drag=undefined;draw()}
  c.onpointerup=e=>{
    const d=down;down=drag=undefined
    if(!d||d.moved&&d.pin===undefined)return
    const p=pos(e)
    if(d.pin!==undefined&&!d.moved)return
    let best=Infinity,at=p
    for(const {r} of lines)for(let i=1;i<r.p.length;i++){
      const q=nearest(...p,r.p[i-1],r.p[i]),delta=distance(p,q)
      if(delta<best){best=delta;at=q}
    }
    if(best<45)place(at,d.pin)
    else place([NaN,NaN])
    draw()
  }
  c.onwheel=e=>{e.preventDefault();scale(e.deltaY<0?1.25:.8)}
  new ResizeObserver(()=>{if(c.clientWidth&&c.clientHeight)fit()}).observe(c)
  return {draw,fit,scale}
}
