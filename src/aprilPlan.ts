import {blockSidewalk,unlined} from './blockSidewalk.ts'
import {galleryPaving} from './galleryPlan.ts'
import {inside,nearest} from './geography.ts'
import type {Building,City,Point} from './types.ts'

export type Tower={number:'214'|'171А';foot:[Point,Point,Point,Point];center:Point;storeys:8}

// In this extract the northern tower is a separate way. The southern one is
// the first bay of 171. Project its hidden corner onto the actual back wall.
export function avenueTower({id,p}:Building):Tower|undefined {
  if(id!==312042971&&id!==92417267)return
  const [a,b,c]=p
  const last=id===312042971?p[3]:nearest(a[0]+c[0]-b[0],a[1]+c[1]-b[1],a,p[14])
  const foot:Tower['foot']=[a,b,c,last]
  const x=foot.reduce((v,[u])=>v+u/4,0),z=foot.reduce((v,[,u])=>v+u/4,0)
  return {number:id===312042971?'214':'171А',foot,center:[x,z],storeys:8}
}

// Approximate square and planter outlines from the municipal M2000 plan.
// The surface painter stamps streets afterwards, preserving the mapped kerbs.
// The 2012 camera fit places the near basin 94 m away. At 23.76° and
// 900 px high, its roughly 205 px rim suggests an outer diameter near 9 m.
export const basinRadius=4.42
export const plaza:Point[][]=[
  // Overlap the covered path at the mouth of the arch. The former
  // diagonal left a wedge of lawn between the paving and the 173 wall.
  [[61,-396],[98,-448],[170,-391],[167,-379],[151,-366],[146,-366],[68,-402]],
  [[102,-473],[134,-509],[143,-504],[195,-429],[186,-414],[168,-416]]
]
// West apron around 173A, including the low triangular lawn on the plan.
export const westApron:Point[]=[[2,-458],[26,-497],[90,-451],[65,-425],[33,-431],[2,-447]]
// The seven cutouts are local fits to the two basins on the M2000 sheet.
// The north row is registered 3.6 m toward the avenue. Using the basin
// centre alone puts the rear edges of the lawns inside the OSM wing.
export const squareBeds:Point[][]=[
  [[69.63,-414.41],[72.22,-419.16],[78.60,-416.62],[76.36,-411.70]],
  [[78.60,-411.02],[80.84,-415.60],[91.36,-411.02],[89.11,-406.28]],
  [[91.36,-405.26],[93.60,-410.18],[98.08,-407.97],[96.18,-403.23]],
  [[98.77,-402.72],[100.84,-406.96],[143.42,-387.30],[140.84,-382.55]],
  [[132.49,-490.43],[136.46,-493.65],[164.22,-456.20],[160.08,-453.65]],
  [[161.29,-451.45],[165.60,-454.67],[174.22,-442.64],[169.91,-439.42]],
  [[170.94,-437.55],[175.25,-440.77],[181.29,-433.15],[177.67,-428.57]]
]
export const beds:Point[][]=[
  [[18,-462],[31,-489],[46,-458],[49,-446],[19,-459]],
  [[38,-484],[60,-470],[51,-460]],
  [[54,-451],[63,-462],[75,-455],[74,-447],[65,-440],[58,-443]],
  ...squareBeds
]
// The map locates the short rows. Heights, individual gaps and trees in
// the longer unmarked strips come from the 2011–2015 street photographs.
export const plantings:[number,number,number][]=[
  [75.36,-415.58,4.85],[82.07,-413.55,5.17],[88.08,-410.33,4.37],[94.61,-407.13,5.21],
  [104.17,-402.61,4.74],[111.68,-398.47,4.59],[119.46,-394.17,4.27],[134.23,-387.33,3.24],
  [136.63,-489.15,6.4],[140.56,-483.76,6.85],[144.54,-478.74,6.15],[150.26,-470.66,6.41],
  [156.27,-464.18,5.8],[159.84,-457.46,6.2],[167.48,-447.12,5.6],[176.13,-435.21,5.2]
]
export function pavedAtPoliak(x:number,z:number){
  return x>0&&x<203&&z< -363&&z> -510&&(inside(x,z,westApron)||inside(x,z,galleryPaving)||plaza.some(p=>inside(x,z,p)))
}

// Archive record 1848 fixes the old kiosk on the plaza approach. The shell
// runs along the street, with the service window facing the footway.
export const aprilKiosk={center:[14.23,-336.79] as Point,along:[-.611,.792] as Point,width:3.2,depth:2.5}
export function aprilKioskPoint(along:number,out:number):Point{
  const {center:[x,z],along:[u,v]}=aprilKiosk
  return [x+u*along-v*out,z+v*along+u*out]
}

// A short paved spur links the inferred serving side with the street footway.
export const aprilKioskApron:Point[]=[
  aprilKioskPoint(-2.08,-1.5),aprilKioskPoint(2.08,-1.5),
  aprilKioskPoint(2.08,3.42),aprilKioskPoint(.99,3.42),aprilKioskPoint(.99,7.8),
  aprilKioskPoint(-.94,7.8),aprilKioskPoint(-.94,3.42),aprilKioskPoint(-2.08,3.42)
]
// Clear days retain contrast across the open square. The smooth transition
// extends beyond the bridge so a page load or a corner never changes the haze.
export function aprilHaze(x:number,z:number){
  const t=Math.max(0,Math.min(1,(Math.hypot(x-86,z+460)-123)/146))
  // Keep the cross street at city hall visible down Sobornyi. Fade to
  // normal streaming haze before reaching the courtyards on Pravdy.
  const [u,v]=nearest(x,z,[86,-460],[613,-35])
  const s=Math.max(0,Math.min(1,(Math.hypot(x-u,z-v)-54)/124))
  return Math.min(.52+.48*t*t*(3-2*t),.69+.31*s*s*(3-2*s))
}

export interface TheatreSection {top:number;gables:number[];at:number}
export function theatreSection({id,p}:Building,at:number,height:(x:number,z:number)=>number):TheatreSection|undefined {
  if(id!==680080215||at<0||at>1&&at<11)return
  const [x,z]=p[at],other=p[(at+p.length-1)%p.length]
  const length=Math.hypot(x-other[0],z-other[1])
  // The frontage drops almost seven metres along the avenue. Hold the
  // uphill roof above the corner pavement, then step down at each setback.
  const top=height(...p[0])+19.02-(at>1?2.41:0)
  // The 2012 view has fifteen axes on the uphill wing. Place each small
  // pediment over a balcony. The wider eastern portico has its own axis.
  const gables=at===0?[2.5,7.5,12.5].map(t=>length*t/15):at===12?[5.5,10.5,15.5,20.5,25.5].map(t=>length*t/29):[]
  return {top,gables,at}
}

interface Post {p:Point;angle:number;cap:boolean;road:number}
const postCache=new WeakMap<City,Post[]>()

// Kerb positions follow the outer mapped traffic lanes on all four sides.
// Pitch and the intermittent cap slabs are estimates from the 2011–12 views.
export function squarePosts(city:City){
  const cached=postCache.get(city)
  if(cached)return cached
  const posts:Post[]=[]
  const rows=[
    [160348224,0,1,1,9.1,78.4],[213514945,-1,-2,-1,9.3,80.1],
    [488555843,1,0,-1,8.85,42.1],[32591156,0,1,1,8.9,42.2]
  ] as const
  const openings=city.items.filter(i=>i.type==='crossing'||i.type==='bus_stop').map(i=>i.p)
  // A row can end exactly on the continuation of the cross-street pavement,
  // even when the nearest marked crossing is several metres away.
  const ends:Point[]=[]
  for(const road of city.roads)if(unlined.has(road.id)&&road.w>5){
    for(const side of [-1,1]){
      const path=blockSidewalk(road,side)
      ends.push(path[0],path.at(-1)!)
    }
  }
  for(const [road,from,to,sign,start,end] of rows){
    const r=city.roads.find(r=>r.id===road)
    if(!r)continue
    const a=r.p.at(from),b=r.p.at(to)
    if(!a||!b)continue
    const len=Math.hypot(b[0]-a[0],b[1]-a[1])
    if(len<end-3)continue
    const dx=(b[0]-a[0])/len,dz=(b[1]-a[1])/len
    const angle=-Math.atan2(dz,dx),offset=sign*(r.w/2+.99)
    const n=Math.round((end-start)/2.06)
    for(let i=0;i<=n;i++){
      const v=start+(Math.min(end,len-.12)-start)*i/n
      const p:Point=[a[0]+v*dx-offset*dz,a[1]+v*dz+offset*dx]
      if(openings.some(([x,z])=>Math.hypot(p[0]-x,p[1]-z)<3.25))continue
      if(ends.some(([x,z])=>Math.hypot(p[0]-x,p[1]-z)<1.05))continue
      if(squareBeds.some(bed=>inside(...p,bed)))continue
      // The ends of the two rows meet at the corner. Do not merge away
      // the pedestrian gap if either approach is replaced in a new survey.
      if(posts.some(({p:[x,z]})=>Math.hypot(p[0]-x,p[1]-z)<1.75))continue
      posts.push({p,angle,road,cap:i%9===2||i%11===7})
    }
  }
  postCache.set(city,posts)
  return posts
}

// The positions use the May 2012 view. September 2015 frames 175 and 179
// resolve the poster across the fountain on the right towards the station.
// Campaigns and mounting heights varied. Leave the boarding apron free.
export const plazaBoards:{p:Point;yaw:number;kind:'watch'|'arista'}[]=[
  {p:[202.87,-395.97],yaw:-2.017,kind:'watch'},
  {p:[182.78,-373.17],yaw:-2.129,kind:'arista'}
]
export function squareMast(x:number,z:number){
  const u=x-98.36,v=z+462.125
  const s=.776*u+.631*v,t=Math.abs(.776*v-.631*u)
  return s> -31&&s<189&&t>10&&t<16
}
