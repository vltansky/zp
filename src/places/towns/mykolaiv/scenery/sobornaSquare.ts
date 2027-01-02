import * as T from 'three'
import {Paving,paveAround,redPavers} from '../parts/paving.ts'
import {flowers,poplar} from '../parts/planting.ts'
import type {Scene} from '../../scene.ts'
import type {Point} from '../../../../types.ts'

// The square before its later rebuild: red paving around the mapped lawns.
const outline:Point[]=[[25955.8,-14017.1],[26055.9,-13970.5],[26085.2,-14025.2],[26019.9,-14055.2],[25981.1,-14072.9]]
const lawns:Point[][]=[
  [[26012.47,-13997.8],[26005.39,-14001.02],[26017.93,-14028.6],[26025.02,-14025.39]],
  [[26044.64,-14032.89],[26047.98,-14040.23],[26074.95,-14028.01],[26071.62,-14020.67]],
  [[26029.85,-14022.98],[26035.02,-14020.85],[26052.22,-13974.62],[26014.78,-13992.48]],
  [[26077.54,-14013.2],[26058.41,-13971.53],[26040.13,-14022.99],[26042.82,-14028.89]],
  [[25998.69,-13999.59],[25962.13,-14017.43],[26007.36,-14033.39],[26014.23,-14030.28]],
  [[25976.07,-14060],[26009.05,-14044.94],[26005.96,-14038.14],[25957.56,-14020.62]],
  [[25986.15,-14067.59],[26013.68,-14055.11],[26010.87,-14048.94],[25983.34,-14061.41]]
]
const granite=0xb5aca2,hedge=0x3f5a2b
// Centre lines of the beds: along the lawns beside the walk to the pedestal.
const beds:[Point,Point][]=[
  [[25988,-14063],[26009.5,-14053.2]],[[25981,-14055.5],[26004.5,-14044.8]],
  [[26049,-14034.5],[26071,-14024.5]],[[26009.5,-14001.5],[26019.8,-14024.5]]
]

const scene:Scene={name:'mykolaivSobornaSquare',points:[...outline,[26062,-14055]],margin:12,*draw(w,s,out){
  const paving=new Paving(w)
  paveAround(paving,outline,lawns)
  out.add(paving.mesh(redPavers))
  yield
  // Kerbs and hedges pitch with the slope instead of stepping down it.
  const run=(a:Point,b:Point,y:number,d:number,h:number,tint:number)=>{
    const step=2.5
    const len=Math.hypot(b[0]-a[0],b[1]-a[1]),n=Math.ceil(len/step),yaw=Math.atan2(b[0]-a[0],b[1]-a[1])
    s.at(0,0,0)
    for(let k=0;k<n;k++){
      const at=(t:number):Point=>[a[0]+(b[0]-a[0])*t/n,a[1]+(b[1]-a[1])*t/n]
      const from=w.ground(...at(k)),to=w.ground(...at(k+1)),[x,z]=at(k+.5),l=len/n
      s.put(x,(from+to)/2+y,z,d,h,Math.hypot(l,to-from)+.03,tint,undefined,undefined,0,
        new T.Quaternion().setFromEuler(new T.Euler(-Math.atan2(to-from,l),yaw,0,'YXZ')))
    }
  }
  for(const ring of lawns){
    const mid=ring.reduce(([x,z],p)=>[x+p[0]/4,z+p[1]/4],[0,0])
    const inset=(p:Point):Point=>{
      const r=Math.hypot(mid[0]-p[0],mid[1]-p[1])
      return [p[0]+(mid[0]-p[0])/r*1.4,p[1]+(mid[1]-p[1])/r*1.4]
    }
    for(let i=0;i<4;i++){
      run(ring[i],ring[(i+1)%4],.07,.18,.3,granite)
      run(inset(ring[i]),inset(ring[(i+1)%4]),.24,.5,.5,hedge)
    }
  }
  yield
  for(const [a,b] of beds){
    const x=(a[0]+b[0])/2,z=(a[1]+b[1])/2,len=Math.hypot(b[0]-a[0],b[1]-a[1])
    const u=(b[0]-a[0])/len,v=(b[1]-a[1])/len
    s.at(x,0,z,Math.atan2(u,v))
    flowers(s,len,1.6,d=>w.ground(x+u*d,z+v*d),[0xd8232f,0xd8232f,0xf3c02c])
  }
  // The dark poplar screen behind the empty pedestal.
  for(let k=0;k<11;k++){
    const x=26072-k*4.35,z=-14049.5-k*1.98
    if(Math.abs(k-7)<1||w.wall(x,z,1))continue
    poplar(s,x,w.ground(x,z),z,15+(k*5%4)*.9,k*1.9)
  }
}}
export {scene}
