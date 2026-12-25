import * as T from 'three'
import type {World} from '../geography.ts'
import type {Site} from '../landmarks.ts'
import {cross,dryPool,dryPoolSize,flagpoles} from './plan.ts'

const round=new T.CylinderGeometry(.5,.5,1,10)
const stone=new T.DodecahedronGeometry(.5)
const taper=new T.CylinderGeometry(.26,.5,1,10)
const scroll=new T.TorusGeometry(.5,.07,5,12,Math.PI*1.5)
const lift=(x:number)=>new T.Quaternion().setFromEuler(new T.Euler(x,0,0))

// The bowl has stood empty for years: worn blue paint on the sloping stone,
// bare concrete below. The terrain is a 4 m grid, so the bowl is not cut into
// it and the coping stands a little higher than on the photographs.
export function emptyFountain(w:World,s:Site){
  const {width:W,depth:D,rim}=dryPoolSize,corners=[dryPool(0,0),dryPool(W,0),dryPool(W,D),dryPool(0,D)]
  const levels=corners.map(p=>w.ground(...p)),y=Math.max(...levels),low=Math.min(...levels)
  const [a,b]=corners,yaw=Math.atan2(a[1]-b[1],b[0]-a[0]),[x,z]=dryPool(W/2,D/2)
  s.at(x,y,z,yaw)
  const foot=low-y-.3
  // Coping on a wall of grey granite, laid in slabs with open joints.
  for(const [length,across,turn] of [[W,D,0],[D,W,Math.PI/2]] as const)for(const side of [-1,1]){
    const place=(u:number,v:number):[number,number]=>turn?[v,u]:[u,v]
    const [cx,cz]=place(0,side*(across/2-.2))
    s.put(cx,(foot+.4)/2,cz,length,.4-foot,.36,0x7d7a75,undefined,undefined,turn)
    const n=Math.round(length/1.25)
    for(let i=0;i<n;i++){
      const [px,pz]=place((i+.5)*length/n-length/2,side*(across/2-.24)),shade=(i*7+(side>0?3:0))%5
      s.put(px,.46,pz,length/n-.03,.12,.56,[0x9b9790,0x8f8b85,0xa5a098,0x949089,0x88857f][shade],undefined,undefined,turn)
    }
    // Sloping inner wall. Old blue paint holds in patches on the lower half.
    const inner=across/2-.45-rim/2
    const [ix,iz]=place(0,side*inner),pitch=Math.atan2(.34,rim)
    const q=new T.Quaternion().setFromEuler(new T.Euler(0,turn,0)).multiply(lift(-side*pitch))
    s.put(ix,.22,iz,length-.9,.06,Math.hypot(rim,.34),0x5c6061,undefined,undefined,0,q)
    for(let i=0;i<46;i++){
      // Rubble set into the slope.
      const u=(i*.618%1-.5)*(length-3),v=side*(inner+((i*.37)%1-.5)*1.1),[tx,tz]=place(u,v),d=(Math.abs(v)-inner)/rim
      s.put(tx,.235+d*.34,tz,.34+(i%4)*.07,.1,.3+(i%3)*.06,[0x6b6762,0x57544f,0x767069,0x4f5659][i%4],stone,undefined,i)
    }
    for(let i=0;i<9;i++){
      const u=((i*.618+.13*side+turn)%1-.5)*(length-4)
      const [tx,tz]=place(u,side*(inner-.12+(i%3)*.1))
      s.put(tx,.225,tz,.7+(i*5%4)*.4,.066,.5+(i%3)*.18,i%2?0x54707f:0x3f6177,undefined,undefined,0,q)
    }
  }
  s.put(0,.02,0,W-2*rim-.7,.08,D-2*rim-.7,0x605e59)
  // Rusty stubs of the pipes.
  for(let i=0;i<5;i++)s.put(0,.16,(i-2)*2.6,.09,.24,.09,0x6f4a35,round)
}

function cloth(){
  const g=new T.PlaneGeometry(1,1,12,3).translate(.5,0,0),p=g.attributes.position
  for(let i=0;i<p.count;i++){
    const x=p.getX(i)
    p.setZ(i,Math.sin(x*8+p.getY(i))*.05*x);p.setY(i,p.getY(i)-x*x*.12)
  }
  g.computeVertexNormals()
  return g
}
const fabric=new T.MeshStandardMaterial({roughness:.8,side:T.DoubleSide})

export function flags(w:World,s:Site){
  const wave=cloth()
  for(const {p:[x,z],height,flag} of flagpoles){
    s.at(x,w.ground(x,z),z,-.5)
    s.put(0,.2,0,1.1,.4,1.1,0x9a9a96)
    s.put(0,height/2,0,.3,height,.3,0xdfe1e2,taper)
    s.put(0,height+.1,0,.22,.22,.22,0xc9a63f,round)
    if(flag==='state'){
      s.put(.08,height-.95,0,4.2,1.4,3.4,0x2f6fc4,wave,fabric)
      s.put(.08,height-2.35,0,4.2,1.4,3.4,0xf0cd2e,wave,fabric)
    }else s.put(.08,height-1.6,0,4,2.6,3.2,0xb2203a,wave,fabric)
  }
  s.at(0,0,0)
}

const signs=new Map<string,T.MeshStandardMaterial>()
function notice(){
  const known=signs.get('cross')
  if(known)return known
  const c=document.createElement('canvas')
  c.width=256;c.height=192
  const g=c.getContext('2d')!
  g.fillStyle='#e9e6db';g.fillRect(0,0,256,192)
  g.strokeStyle='#2c7d72';g.lineWidth=6;g.strokeRect(6,6,244,180)
  g.fillStyle='#24312f';g.font='bold 25px sans-serif';g.textAlign='center'
  for(const [i,t] of ['ТУТ БУДЕ','ЗБУДОВАНИЙ','ХРАМ ХРИСТА','СПАСИТЕЛЯ'].entries())g.fillText(t,128,48+i*39,226)
  const map=new T.CanvasTexture(c)
  map.colorSpace=T.SRGBColorSpace
  const made=new T.MeshStandardMaterial({map,roughness:.7})
  signs.set('cross',made)
  return made
}
const sheet=new T.PlaneGeometry()

export function parkCross(w:World,s:Site){
  const [x,z]=cross.p,h=cross.height,green=0x2f9486
  s.at(x,w.ground(x,z),z,cross.yaw)
  s.put(0,.1,0,1.3,.35,1.3,0xa5a39c)
  s.put(0,h/2,0,.2,h,.2,green)
  s.put(0,h*.79,0,2.2,.2,.2,green)
  // Forged scrolls fill the corners between the arms and the ends.
  for(const [dx,dy,a] of [[1,1,0],[-1,1,Math.PI/2],[-1,-1,Math.PI],[1,-1,-Math.PI/2]])
    s.put(dx*.34,h*.79+dy*.34,0,.44,.44,.5,green,scroll,undefined,0,new T.Quaternion().setFromAxisAngle(new T.Vector3(0,0,1),a))
  for(const d of [-1,1])s.put(d*1.12,h*.79,0,.3,.3,.12,green,round,undefined,0,lift(Math.PI/2))
  s.put(0,h+.05,0,.3,.12,.3,green,round,undefined,0,lift(Math.PI/2))
  s.put(0,1.35,.14,1,.75,.05,0x2f7f74)
  s.put(0,1.35,.17,.94,.7,1,0xffffff,sheet,notice())
}
