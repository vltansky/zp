import {leaf} from './climbers.ts'
import {hash,type Face,type Vertex} from './masonry.ts'
import type {Elevation} from './types.ts'

// Yellow heads are visible beside the end loggia in the lane panorama.
// Exact cultivar, seed pattern and orientation of the rays are estimates.
function sunflower(f:Face,[x,y,z]:Vertex,seed:number){
  const yaw=hash(seed+741)*1.87-.97,tilt=hash(seed+41)*.56-.12
  const c=Math.cos(yaw),s=Math.sin(yaw),ct=Math.cos(tilt),st=Math.sin(tilt)
  const scale=.82+.29*hash(seed+802)
  const point=(a:number,r:number,h:number):Vertex=>{
    const u=scale*r*Math.cos(a),v=scale*r*Math.sin(a),d=scale*h*ct-v*st
    return [x+c*u+s*d,y+ct*v+scale*h*st,z-s*u+c*d]
  }
  const rays=17+seed%4
  for(let i=0;i<rays;i++){
    const a=i*2*Math.PI/rays
    const width=.195+hash(seed+i)*.047
    const bend=.019*(hash(seed+i*21)-.45)
    const tone=i%3?0xffcc39:0xf7b523
    const low=point(a,.038,.003),left=point(a-width,.077,bend),right=point(a+width,.077,bend)
    const ridge=point(a,.078,bend+.009)
    const tip=point(a+.04,.092+.028*hash(seed+i*34),bend-.007)
    // Front and back share the same fold, including when the camera
    // walks around the flower and looks through the row from the wall.
    for(const [u,v] of [[left,ridge],[ridge,right]]){
      f.poly(low,u,tip,v,tone)
      f.poly(v,tip,u,low,0xf1b837,.87)
    }
    const b=(i+1)*2*Math.PI/rays
    const edge=point(a,.044,.009),next=point(b,.044,.009)
    const center=point(0,0,.026),back=point(0,0,-.016)
    f.poly(center,edge,next,center,i%3?0x754827:0x865723)
    f.poly(back,next,edge,back,i%2?0x657f36:0x587035)
    const seedling=point(a,.022,.021)
    f.poly(seedling,point(a-.09,.031,.015),point(a,.035,.015),point(a+.09,.031,.015),0xbf8535)
  }
}

function stalk(f:Face,u:number,y:number,d:number,h:number,seed:number,bloom:boolean){
  const dx=(hash(seed)*2-1)*.14,dz=(hash(seed+102)-.5)*.17
  const shades=[0x5a905c,0x568958,0x467353,0x547458,0x7a995e,0x427346]
  const center=(t:number):Vertex=>[u+dx*t,y+h*t,d+dz*t]
  const edge=(i:number,t:number):Vertex=>{
    const a=(i%3)*Math.PI*2/3+hash(seed+4),r=(bloom?.013:.009)*(1-.39*t)
    const [x,b,z]=center(t)
    return [x+r*Math.sin(a),b,z+r*Math.cos(a)]
  }
  for(let i=0;i<3;i++)f.poly(edge(i,-.048),edge(i+1,-.048),edge(i+1,1),edge(i,1),i===2?0x567137:0x667839)
  const n=Math.floor(h*10)+3
  for(let j=0;j<n;j++){
    const t=.071+.908*j/n,a=5*hash(403+seed)+j*2.39
    const length=(.119+hash(seed*148+j)*.181)*(1.15-t*.46)
    const angle=.89+t*.93+.29*Math.sin(5*j+seed),wind=.27-t*.51
    const [x,b,z]=center(t)
    // Pin the notch of the textured blade to the stalk. Offsetting the
    // centre alone leaves disconnected floating leaves at grazing angles.
    const lift=length*.396,reach=Math.sin(angle)*lift
    leaf(f,[x-Math.cos(a)*reach,b-Math.cos(angle)*lift,z-Math.sin(a)*reach-wind*lift],
      length*.78,length,angle,a,shades[(seed+j)%6],wind)
  }
  if(bloom)sunflower(f,center(1),seed)
}

// Planting stays on the building page so the foliage and masonry survive
// the same visibility transitions. Root heights are sampled from the ground.
export function planting(f:Face,height:Elevation){
  const ground=(u:number,d:number)=>height(f.x+f.u*u-f.v*d,f.z+f.v*u+f.u*d)
  for(const [x,n,h,depth] of [[2.52,20,1.7,1.72],[4.18,14,1.31,1.96],[8.65,13,1.16,1.95],
    [15.59,14,1.32,1.05],[17.21,21,1.28,.97],[18.49,14,1.28,1.08],[20.83,19,2.43,1.28],[26.21,27,1.51,1.73]]){
    for(let i=0;i<n;i++){
      const seed=Math.round(70*x)+i,u=x+hash(seed)*1.68-.84,d=depth+hash(seed+433)*.74
      stalk(f,u,ground(u,d),d,h*(.41+.62*hash(seed+140)),seed,x<5&&i%4===1)
    }
  }
  for(let i=0;i<39;i++){
    const u=1+i*1.18
    if(i===13||i===20||i===27)continue
    const y=ground(u,3.77)
    f.box(u,y-.096,1.163,.149+hash(i)*.09,3.78,.176,hash(i+30)>.48?0x8e8a7b:0x7e786b,true)
  }
}
