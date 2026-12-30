import * as T from 'three'
import {random,type World} from '../geography.ts'
import {Bulbs,festive} from './bulbs.ts'
import {baubles,Kit,pool,star} from './kit.ts'
import type {Site} from './plan.ts'
import {board,shine} from './signs.ts'
import {radiusAt,spruce,type Tree} from './spruce.ts'

// The smaller trees of the districts, each with the fence and toys it had.

type Ground=(dx:number,dz:number)=>number
type Rails={colour:number;h:number;rails:readonly number[];pales?:number;thin?:number;turn?:number}

/** Posts and rails along a regular polygon; `pales` upright bars per side. */
export function fence(kit:Kit,y:Ground,radius:number,n:number,{colour,h,rails,pales=0,thin=.03,turn=0}:Rails){
  for(let i=0;i<n;i++){
    const a=turn+i/n*2*Math.PI,b=turn+(i+1)/n*2*Math.PI
    const c=Math.cos(a)*radius,d=Math.sin(a)*radius,e=Math.cos(b)*radius,f=Math.sin(b)*radius
    const l=Math.hypot(e-c,f-d),yaw=-Math.atan2(f-d,e-c),from=y(c,d),to=y(e,f),tilt=Math.atan2(to-from,l)
    kit.box(thin*2,h+.06,thin*2,colour,c,from+h/2,d,yaw)
    for(const v of rails)kit.box(l,thin*1.3,thin*1.3,colour,(c+e)/2,(from+to)/2+v,(d+f)/2,yaw,0,tilt)
    for(let k=1;k<=pales;k++){
      const t=k/(pales+1)
      kit.box(thin,h*.9,thin*.8,colour,c+(e-c)*t,from+(to-from)*t+h*.52,d+(f-d)*t,yaw)
    }
  }
}

/** Garlands wind down the crown; bulbs sit just outside the needles. */
export function wind(bulbs:Bulbs,t:Tree,y:number,strands:{colour:T.Color[];turns:number;from:number;wide:number}[],gap:number){
  for(const [k,{colour,turns,from,wide}] of strands.entries()){
    let a=from,s=.98,i=0
    while(s>.05){
      const r=radiusAt(t,s,a)+.05
      bulbs.add(Math.cos(a)*r,y+t.h*s-.12*r+(t.made?0:.15*Math.sin(5*a+k)+.07*Math.cos(11*a)),Math.sin(a)*r,colour[i%colour.length],wide,(i*.21+k*.3)%1,.45)
      const da=gap/Math.max(r,.35)
      a+=da;s-=da/(2*Math.PI*turns);i++
    }
  }
}
export const spot=(t:Tree,s:number,a:number,out=1.02)=>{const r=radiusAt(t,s,a)*out;return [Math.cos(a)*r,t.h*s-.1*r,Math.sin(a)*r] as const}

/** Balls of light tube piled into a cone, as on the boulevard. */
function coils({h,r}:Site,kit:Kit,bulbs:Bulbs,base:number){
  const colours=[festive.blue,festive.ice,festive.green,festive.gold,festive.blue,festive.red],wire=0x59636b
  kit.rod(.05,r*.45,h*.95,0x2b3238,0,base+h*.475,0,0,0,0,10)
  let y=base,tier=0
  while(y<base+h*.97){
    const s=(y-base)/h,ball=.2+.52*(1-s),reach=Math.max(0,(r-ball)*(1-s)),n=reach<.12?1:Math.max(3,Math.round(2*Math.PI*reach/(ball*1.75)))
    for(let i=0;i<n;i++){
      const a=(i+tier%2/2)/n*2*Math.PI,x=n>1?Math.cos(a)*reach:0,z=n>1?Math.sin(a)*reach:0,colour=colours[(i*5+tier*2)%6]
      for(const q of [0,Math.PI/2])kit.put(new T.TorusGeometry(ball,.014,3,12),wire,x,y+ball,z,a+q)
      const m=Math.round(16+46*ball)
      for(let k=0;k<m;k++){
        const v=1-2*(k+.5)/m,w=Math.sqrt(1-v*v),b=k*2.39996
        bulbs.add(x+Math.cos(b)*w*ball,y+ball+v*ball,z+Math.sin(b)*w*ball,k%9?colour:festive.white,.17,(k*.13+i*.4)%1,.4)
      }
    }
    y+=ball*1.35;tier++
  }
}

function toys(place:Site,t:Tree,g:T.Group,kit:Kit,base:number){
  if(!place.toys)return
  const {count,kinds,colours}=place.toys,r=random(place.seed),balls:{at:number[];r:number;colour:number}[]=[]
  for(let i=0;i<count;i++){
    const s=.07+.84*(i/count)**1.2,a=i*2.39996,[x,v,z]=spot(t,s,a,1.02),kind=kinds[i%kinds.length],colour=colours[Math.floor(r()*colours.length)]
    const y=base+v,yaw=Math.PI/2-a
    if(kind==='ball')balls.push({at:[x,y,z],r:(.1+.04*r())*Math.min(1,.45+t.h/14),colour})
    else if(kind==='box'){kit.box(.24,.24,.24,colour,x,y,z,yaw+r());kit.box(.25,.25,.05,0xb3121d,x,y,z,yaw+r())}
    else if(kind==='candy'){
      const roll=r()*.7-.35
      kit.rod(.06,.06,.34,colour,x,y,z,yaw,0,roll,8)
      for(const q of [-1,1])kit.rod(q>0?.09:.02,q>0?.02:.09,.12,0xe9edf2,x-Math.cos(yaw)*Math.sin(roll)*.22*q,y+Math.cos(roll)*.22*q,z+Math.sin(yaw)*Math.sin(roll)*.22*q,yaw,0,roll,8)
    }else for(let k=0;k<3;k++)kit.box(.09,.5,.05,colour,x,y,z,yaw,0,k*Math.PI/3)
  }
  if(balls.length)g.add(baubles(balls))
}

/** Builds one tree at the origin of `g`; returns the discs that stop a walker. */
export function district(place:Site,g:T.Group,kit:Kit,y:Ground,world:World):[number,number,number][]{
  const {name,at:[x,z],h,r,fence:kind,out=0,yaw=0,made}=place,ground=y(0,0),bulbs=new Bulbs()
  const t:Tree={...place,glow:new T.Color(.6,.42,.24)},stops:[number,number,number][]=[]
  const square=()=>{
    // One disc in the middle and one towards each corner.
    stops.push([0,0,out])
    for(let i=0;i<4;i++){const a=yaw+Math.PI/4+i*Math.PI/2;stops.push([Math.cos(a)*out*.85,Math.sin(a)*out*.85,out*.42])}
  }
  if(place.coils){
    const top=Math.max(y(out,0),y(-out,0),y(0,out),y(0,-out),ground)+.45
    kit.box(out*2,1.4,out*2,0x4a4d50,0,top-.7,0,-yaw).box(out*2+.12,.08,out*2+.12,0x6d7073,0,top,0,-yaw)
    coils(place,kit,bulbs,top+.05)
    square()
  }else{
    const base=ground+(kind==='bed'?.35:0),crown=spruce(t)
    crown.position.y=base
    g.add(crown)
    toys(place,t,g,kit,base)
    if(place.hang)for(let i=0;i<7;i++){
      const a=i/7*2*Math.PI,[u,v,w]=spot(t,.12,a)
      bulbs.swag([0,base+h,0],[u,base+v,w],.05,.12,[festive.white],.26)
    }else wind(bulbs,t,base,[{colour:[festive.white,festive.gold],turns:made?8:6,from:0,wide:.42},{colour:[festive.red,festive.green,festive.blue],turns:made?6:5,from:3,wide:.42}],.36)
    if(place.top)for(const a of [0,Math.PI/2]){
      const tip=new T.Mesh(star(.08+h*.045,.02+h*.01),new T.MeshStandardMaterial({color:place.top,roughness:.4,side:T.DoubleSide}))
      tip.position.y=base+h+h*.03;tip.rotation.y=a
      g.add(tip)
    }
    const corner=out*Math.SQRT2,turn=yaw+Math.PI/4
    switch(kind){
      case 'rail':
        // Two galvanised rails in the park, green ones by the circus.
        fence(kit,y,corner,4,{colour:made?0x3f8a5c:0x9aa1a6,h:1.05,rails:[.45,1.03],pales:1,thin:.035,turn});square()
        break
      case 'iron':
        fence(kit,y,out,8,{colour:0x1b1d20,h:1.35,rails:[.15,1.2],pales:13,thin:.022});stops.push([0,0,out])
        break
      case 'pickets':
        fence(kit,y,out,10,{colour:0xe4e6e6,h:1,rails:[.25,.8],pales:12,thin:.05});stops.push([0,0,out])
        break
      case 'bed':
        // The spruce grows in a round bed with a stone kerb.
        for(let i=0;i<36;i++){
          const a=i/36*2*Math.PI,u=Math.cos(a)*out,w=Math.sin(a)*out
          kit.box(2*Math.PI*out/36-.02,.75,.32,i%2?0xb9b2a4:0xaea799,u,y(u,w)+.08,w,Math.PI/2-a)
        }
        kit.rod(out-.15,out-.15,.7,0xeef2f7,0,ground-.02,0,0,0,0,36);stops.push([0,0,out+.15])
        break
      case 'banners':{
        fence(kit,y,out,6,{colour:0x8d9499,h:1.05,rails:[.1,1.03],thin:.03})
        const paper=new T.MeshStandardMaterial({map:board(['З Новим роком','і Різдвом Христовим!'],'#ffffff','#1f7f9c'),roughness:.8,side:T.DoubleSide})
        const side=out,apothem=out*Math.cos(Math.PI/6)+.05
        for(let i=0;i<6;i++){
          const a=(i+.5)/6*2*Math.PI,u=Math.cos(a)*apothem,w=Math.sin(a)*apothem,sheet=new T.Mesh(new T.PlaneGeometry(side*.92,.85),paper)
          sheet.position.set(u,y(u,w)+.57,w);sheet.rotation.y=Math.PI/2-a;sheet.name='Greeting'
          g.add(sheet)
        }
        stops.push([0,0,out])
        break
      }
      default:stops.push([0,0,r*.8])
    }
  }
  const geometry=kit.size?[kit.mesh(name)]:[]
  g.add(...geometry,bulbs.points('Garland'),pool(world,x,z,Math.max(r*3.2,out*2),shine([1,.55,.2],[.9,.25,.14])))
  return stops
}
