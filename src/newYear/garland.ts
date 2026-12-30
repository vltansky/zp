import * as T from 'three'
import {device} from '../deviceProfile.ts'
import {random} from '../geography.ts'
import {baubles,Kit,star} from './kit.ts'
import {Bulbs,festive} from './bulbs.ts'
import {foliage} from './spruce.ts'
import {celebrationYear} from './showPlan.ts'

export function rail(k:Kit,colour:number,r:number,points:number[][]){
  const path=new T.CatmullRomCurve3(points.map(p=>new T.Vector3().fromArray(p)))
  k.put(new T.TubeGeometry(path,points.length*4,r,7,false),colour,0,0,0)
}

// A narrow, backlit inscription suspended from the truss.
function inscription(){
  const c=document.createElement('canvas')
  const scale=Math.min(1,device.textureSize/1536)
  c.width=1536*scale;c.height=384*scale
  const ctx=c.getContext('2d')!
  ctx.scale(scale,scale)
  ctx.textAlign='center';ctx.textBaseline='middle'
  ctx.font='italic bold 99px Georgia,"Times New Roman",serif'
  ctx.lineWidth=11;ctx.strokeStyle='#542908'
  ctx.strokeText('З Новим роком, Запоріжжя!',768,83,1480)
  ctx.fillStyle='#fff2c0'
  ctx.fillText('З Новим роком, Запоріжжя!',768,83,1480)
  ctx.font='bold 238px Georgia,serif'
  ctx.lineWidth=17
  ctx.strokeText(String(celebrationYear),768,259)
  const grad=ctx.createLinearGradient(0,164,0,347)
  for(const [p,ink] of [[0,'#ffc55e'],[.4,'#fff8cc'],[.58,'#e78a24'],[1,'#ffde75']] as const)grad.addColorStop(p,ink)
  ctx.fillStyle=grad;ctx.fillText(String(celebrationYear),768,259)
  const map=new T.CanvasTexture(c)
  map.colorSpace=T.SRGBColorSpace
  return new T.Mesh(new T.PlaneGeometry(6.4,1.6),new T.MeshBasicMaterial({map,alphaTest:.36,color:new T.Color(2.3,1.94,1.55)}))
}

export function garland(g:T.Group,h:number,k:Kit,lights:Bulbs){
  const roll=random(2027),bronze=0x92602b
  const xyz:number[]=[],uv:number[]=[],norm:number[]=[],rgb:number[]=[],lit:number[]=[],indices:number[]=[]
  const balls:{at:number[];r:number;colour:number}[]=[]
  const bough=(x:number,y:number,z:number,angle:number)=>{
    const first=xyz.length/3,c=Math.cos(angle),s=Math.sin(angle),tilt=(roll()-.5)*2.5
    const l=.32+roll()*.42,w=.1+roll()*.11,shade=.5+.87*roll()
    for(const t of [0,1])for(const side of [-1,1]){
      const d=w*side*Math.cos(tilt)
      xyz.push(x+c*l*t-s*d,y+s*l*t+c*d-.068*t,z+side*w*Math.sin(tilt)+t*.08)
      uv.push(t,side>0?1:0);norm.push(s*Math.sin(tilt),-c*Math.sin(tilt),Math.cos(tilt))
      rgb.push(shade,shade,shade);lit.push(.27,.19,.095,roll()*.73)
    }
    indices.push(first,first+2,first+1,first+1,first+2,first+3)
  }
  const swag=(x:number,y:number,angle:number,i:number)=>{
    for(let j=0;j<6;j++)bough(x+roll()*.23-.11,y+roll()*.2-.1,roll()*.36-.14,angle+(roll()-.5)*2.9)
    const offset=.2*Math.cos(i*.83)
    if(i%3===0){
      const r=.054+roll()*.084,drop=.12+.125*(1+Math.cos(i*7))
      balls.push({at:[x+offset,y-drop,.325],r,colour:[0x990e15,0xd39939,0xe9ce96,0xc22331][i%4]})
      k.rod(.003,.003,drop,bronze,x+offset,y-drop*.5+r,.325,0,0,0,5)
    }
    lights.add(x-offset,y+.17*Math.sin(i*.47),.39,festive.gold,.16+.15*roll(),roll(),.22)
  }
  const arch=(x:number)=>h+4.81-.061*x*x
  const beam=Array.from({length:13},(_,i)=>{const x=(i-6)*.815;return [x,arch(x),0]})
  rail(k,bronze,.08,beam)
  for(let i=0;i<=148;i++){
    const x=(i-74)*.065
    swag(x,arch(x),x<0?Math.PI+.44:-.44,i)
    if(i%5===0){
      const drop=.12+roll()*.66
      for(let j=0;j<drop;j+=.105)lights.add(x,arch(x)-.25-j,.07,festive.white,.14,roll(),.35)
    }
  }
  for(const side of [-1,1]){
    const x=side*4.8
    k.rod(.092,.135,3.55,0x142826,x,h+1.76,0)
    k.rod(.24,.31,.43,bronze,x,h+.2,0)
    for(let i=0;i<45;i++)swag(x,h+3.47-i*.064,-Math.PI/2,i)
    for(let i=0;i<4;i++){
      const a=side*(2.16+i*.645),b=arch(a),l=i%2?.99:1.37
      k.rod(.009,.009,l,bronze,a,b-l/2,0)
      const snow=new T.Mesh(star(.17+.05*(i%2),.023),new T.MeshBasicMaterial({color:new T.Color(3,1.55,.42),side:T.DoubleSide}))
      snow.position.set(a,b-l,.03);g.add(snow)
    }
    lights.swag([x,h+3.5,0],[side*4.95,h+3.18,2.8],.34,.12,[festive.gold,festive.white],.18)
  }
  const geo=new T.BufferGeometry()
  for(const [name,data,stride] of [['position',xyz,3],['uv',uv,2],['normal',norm,3],['color',rgb,3],['glow',lit,4]] as const)
    geo.setAttribute(name,new T.Float32BufferAttribute(data,stride))
  geo.setIndex(indices)
  const lettering=inscription()
  lettering.position.set(0,h+3.53,.45)
  for(const x of [-2.35,2.35])k.rod(.012,.012,.58,bronze,x,h+4.32,.41)
  k.box(6.2,.03,.04,bronze,0,h+3.70,.41)
  const branches=new T.Mesh(geo,foliage())
  branches.castShadow=branches.receiveShadow=true
  g.add(lettering,branches,baubles(balls))
}
