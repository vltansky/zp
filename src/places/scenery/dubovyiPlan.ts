import type {City,Point} from '../../types.ts'
import {key,size} from '../../grid.ts'

// See docs/places/dubovyi-hai.md. Local +z is into the park at the gate,
// perpendicular to the plane of the wheel at the rides.
export const gate:Point=[4525.4,4274.9],gateYaw=.658
export const wheel:Point=[4187.92,4962.5],wheelYaw=-.835
export const hub=15.4,radius=12.65,cabins=20,period=240
export const hasGrove=(city:City)=>city.roads.some(r=>r.id===109157484)
const project=([x,z]:Point,yaw:number)=>(u:number,v:number):Point=>
  [x+u*Math.cos(yaw)+v*Math.sin(yaw),z-u*Math.sin(yaw)+v*Math.cos(yaw)]
export const entry=project(gate,gateYaw),ride=project(wheel,wheelYaw)
// One half of the concave colonnade, repeated in both rows.
export const span=3.35,sweep=1.26
export const arc=(angle:number,r=14.4):Point=>[span+r*Math.sin(angle),r*Math.cos(angle)-14.4]
export const wing=Array.from({length:5},(_,i)=>arc(sweep*i/4))
export const rows=[0,2.35]
export function groveBarriers(line:(a:Point,b:Point,r:number)=>void){
  for(const side of [-1,1])for(const d of rows)for(const [x,z] of wing){
    const p=entry(x*side,z+d)
    line(p,p,x===span?.68:.39)
  }
  // Keep walkers and vehicles clear of the loading deck and A-frames.
  for(const d of [-2,0,2])line(ride(-4.9,d),ride(4.9,d),1.25)
}

const court=[entry(-17.6,-18),entry(17.6,-18),entry(17.6,-7),entry(14,-1),entry(8,3),entry(-8,3),entry(-14,-1),entry(-17.6,-7)]
const plaza:Point[]=[[4169,4913],[4180,4910],[4207,4942],[4206,4961],[4193,4976],[4174,4954],[4180,4945]]
const avenue:Point[]=[gate,[4571.56,4334.55],[4626.51,4402.02],[4638.5,4417.29]]
const walk:Point[]=[[4162.43,4950.53],[4211.84,5016.55],[4399.32,4840.59],[4420.46,4831.55],[4463.62,4796.08]]
const paving:[Point[],number][]=[[court,0],[plaza,0],[avenue,8],[walk,5.8]]
export function paintGrove(g:CanvasRenderingContext2D,i:number,j:number){
  if(i*size>4650||(i+1)*size<4150||j*size>5030||(j+1)*size<4240)return
  g.save()
  g.lineJoin='round'
  for(const [points,width] of paving){
    g.beginPath()
    g.moveTo(...points[0])
    for(const p of points.slice(1))g.lineTo(...p)
    if(!width)g.closePath()
    g.strokeStyle='#00009d'
    g.lineWidth=width+.65
    g.stroke()
    g.fillStyle=g.strokeStyle='#0000df'
    if(width){g.lineWidth=width;g.stroke()}else g.fill()
  }
  g.restore()
}

// Keep vegetation out of the full paved polygons, including the plaza's
// north end, which extends well beyond the wheel itself.
function inside(x:number,z:number,points:Point[]){
  let odd=false
  for(let i=0,j=points.length-1;i<points.length;j=i++){
    const [a,b]=points[i],[c,d]=points[j]
    if((b>z)!==(d>z)&&x<a+(c-a)*(z-b)/(d-b))odd=!odd
  }
  return odd
}
export function groveWidth(id:number,x:number,z:number,base:number){
  if(id===109157484)return 8.4
  if(id===56227432&&z>4796&&x>=4162&&x<4464&&(z>=4950||x>4211))return 5.8
  return base
}
export function groveClear(x:number,z:number){
  if(x<4150||x>4650||z<4240||z>5030)return false
  if(z<4425){
    const u=(x-gate[0])*.791-(z-gate[1])*.612,v=(x-gate[0])*.612+(z-gate[1])*.791
    return v>-19&&v<181&&Math.abs(u)<(v<5?19:5.1)
  }
  if(z>4790&&x<4470){
    for(let i=1;i<walk.length;i++){
      const [a,b]=walk[i-1],[c,d]=walk[i],dx=c-a,dz=d-b
      const t=Math.max(0,Math.min(1,((x-a)*dx+(z-b)*dz)/(dx*dx+dz*dz)))
      if((a+t*dx-x)**2+(b+t*dz-z)**2<11.56)return true
    }
  }
  if(x>4215||z<4905||z>4980)return false
  const u=(x-wheel[0])*.671+(z-wheel[1])*.741,v=-(x-wheel[0])*.741+(z-wheel[1])*.671
  return Math.abs(u)<16&&Math.abs(v)<6||inside(x,z,plaza)
}

// Groups of crowns on the two sides of the south walk. The aerial
// constrains the rows, not individual trunk positions.
const groveTrees:Point[]=[
  ...Array.from({length:14},(_,i)=>[entry(-7,9+i*8),entry(7,11+i*8)]).flat(),
  entry(-15,3),entry(15,3),entry(19,-2),entry(-20,-3),
  [4392,4787],[4384,4796],[4393,4803],[4384,4811],[4396,4815],[4404,4822],
  [4409,4810],[4418,4804],[4425,4794],[4433,4786],[4447,4793],[4438,4805],
  [4428,4813],[4443,4823],[4455,4810],[4459,4822],[4434,4833],[4440,4846],
  [4392,4840],[4383,4844],[4372,4852],[4366,4862],[4355,4867],[4346,4877]
]
export const grovePlanting=new Map<number,Point[]>()
for(const p of groveTrees){
  const id=key(Math.floor(p[0]/size),Math.floor(p[1]/size))
  const row=grovePlanting.get(id)
  if(row)row.push(p)
  else grovePlanting.set(id,[p])
}
