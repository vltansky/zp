import type {MapDetail} from '../../mapDetail.ts'
import type {Area,City,Point} from '../../types.ts'

// The memorial sits on the axis from the palace porch to the stop.
// The northern roundel is the centre of the park, not the paved forecourt.
// See docs/places/biriuk.md for measurements and estimates.
export const stone:Point=[4134,-4296]
export const tree:Point=[4124.4,-4379]
export const treeHeight=6.8
export const spruces:[number,number,number][]=[
  [4116.8,-4325.4,5.2],[4109,-4305,4.3],[4113,-4307,3.8],
  [4115,-4372,4.6],[4118,-4388,5.1],[4134,-4375,4.4]
]
export const court=-790213441
const ring=([x,z]:Point,r:number):Point[]=>Array.from({length:32},(_,i)=>[x+r*Math.cos(i*Math.PI/16),z+r*Math.sin(i*Math.PI/16)])
const paving=(p:Point[]):Area=>({type:'pedestrian',surface:'paving_stones',p})
function walk([x,z]:Point,[u,v]:Point,width:number){
  const d=width/(2*Math.hypot(u-x,v-z)),a=(v-z)*d,b=(x-u)*d
  return paving([[x+a,z+b],[x-a,z-b],[u-a,v-b],[u+a,v+b]])
}

// 2016-08-29 position of n4374769492. The 2025 revision moved the point
// 49 m to the south-west. The two frames are standard period estimates.
const playground:MapDetail={id:'osm/n4374769492',kind:'playground',estimated:true,
  p:[[4128.5,-4426.5],[4141.5,-4431.5],[4144.5,-4423],[4131.5,-4418]],
  play:[
    {kind:'tower',x:4133.6,z:-4423.6,angle:-.37,length:4.4,width:2.3},
    {kind:'swing',x:4139.4,z:-4425.8,angle:-.37,length:3.4,width:2}
  ]}

export function withBiriuk(city:City):City{
  if(!city.buildings.some(b=>b.id===311086729)||city.areas.some(a=>a.id===court))return city
  const areas:Area[]=[
    {...paving(ring(stone,8)),id:court,holes:[ring(stone,2.65)]},
    walk([4106,-4285.4],[4131,-4294.9],6.2),
    walk([4137,-4297.1],[4162,-4306.2],7.4),
    walk([4132,-4302],[4120,-4326],3.4),
    {...paving(ring([4116.8,-4325.4],7)),holes:[ring([4116.8,-4325.4],2.9)]},
    walk([4120,-4325],[4125,-4373],3.3),
    {...paving(ring(tree,9.2)),holes:[ring(tree,3.2)]},
    walk([4124.5,-4386],[4136,-4421],3)
  ]
  return {...city,areas:[...city.areas,...areas],details:[...city.details??[],playground]}
}

// The two planting holes have their own trees. Also keep oversailing
// generated trunks clear of the memorial and the play equipment.
export function clearBiriuk(x:number,z:number){
  return x>4103&&x<4147&&z> -4433&&z< -4287&&(
    Math.hypot(x-stone[0],z-stone[1])<8||
    Math.hypot(x-tree[0],z-tree[1])<9.5||
    spruces.some(([u,v])=>Math.hypot(x-u,z-v)<3.5)||
    Math.hypot(x-4136.5,z+4424.7)<9)
}
