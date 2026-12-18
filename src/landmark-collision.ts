import {isFestivalBasin,festivalYaw,festivalHalf,gardenCenter,gardenArcs,gardenRadius} from './civicGardenPlan.ts'
import {lifeSquare,lifeBasin,carvings} from './lifePlan.ts'
import {post,menuEnds,driveAt,bollards} from './restaurantCourt.ts'
import {unityBarriers} from './unityPlan.ts'
import {monumentBarriers} from './monumentPlan.ts'
import {genericBarriers} from './genericMonumentPlan.ts'
import {parkBarriers,parkFountain} from './parkPlan.ts'
import {arcadeId,arcadeColumns} from './arcadePlan.ts'
import {clockAngle} from './boulevard.ts'
import {hallBeds} from './culturePlan.ts'
import {sportsBarriers} from './footballPlan.ts'
import {gymnasiumBarriers} from './gymnasiumPlan.ts'
import {pintaBarriers,pintaFountain} from './pintaPlan.ts'
import {aprilGallery,pavedAtPoliak,basinRadius,aprilKiosk} from './aprilPlan.ts'
import {distance,key,nearest,size} from './geography.ts'
import type {City,Point} from './types.ts'

type Capsule=[a:Point,b:Point,radius:number,bridge:boolean]
import {along,axis,midline,outside,roadLevel} from './damba.ts'
export const columns:Point[]=[[30,-499],[51,-518],[-30,-550],[-9,-567]]
export const fountainAngle=-.63

// Landmarks stay resident, independent of the streaming district's lifetime.
// Include adjacent cells at the boundary so a vehicle cannot straddle a barrier.
export function buildLandmarkObstacles(city:City){
  const cells=new Map<number,Capsule[]>()
  function line(a:Point,b:Point,radius:number,bridge=false){
    const margin=radius+2
    for(let i=Math.floor((Math.min(a[0],b[0])-margin)/size);i<=(Math.max(a[0],b[0])+margin)/size;i++){
      for(let j=Math.floor((Math.min(a[1],b[1])-margin)/size);j<=(Math.max(a[1],b[1])+margin)/size;j++){
        const id=key(i,j)
        if(!cells.has(id))cells.set(id,[])
        cells.get(id)!.push([a,b,radius,bridge])
      }
    }
  }
  const local=([x,z]:Point,angle:number)=>(u:number,v:number):Point=>[
    x+u*Math.cos(angle)+v*Math.sin(angle),z-u*Math.sin(angle)+v*Math.cos(angle)]
  if(city.buildings.some(b=>b.id===428980449)){
    line(...menuEnds,.21)
    const speaker=driveAt(6.5,2.53)
    line(speaker,speaker,.32)
    for(const p of [post,...bollards])line(p,p,p===post?.21:.1)
  }
  for(const {type,p} of city.items){
    if(type==='clock'){
      const toWorld=local(p,clockAngle)
      line(p,p,1.85)
      line(toWorld(-2.66,3.6),toWorld(2.66,3.6),.39)
      for(const side of [-1,1])line(toWorld(side*3.75,1.15),toWorld(side*5.65,1.15),1.12)
    }
    if(type==='fountain'){
      if(isFestivalBasin(...p)){
        const pos=local(p,festivalYaw),h=festivalHalf-.45
        // Fill the square as well as its rim so a jump cannot spawn in the bowl.
        for(let i=0;i<=32;i++){
          const v=h*(i/16-1)
          line(pos(-h,v),pos(h,v),.46)
        }
        continue
      }
      if(lifeSquare(...p)){
        line(p,p,lifeBasin)
        // Each carved slab sits on a plinth up to 4 m wide, across its radius.
        for(const {x,z,a} of carvings){
          const u=Math.cos(a)*1.25,v=-Math.sin(a)*1.25
          line([p[0]+x-u,p[1]+z-v],[p[0]+x+u,p[1]+z+v],.9)
        }
        continue
      }
      // Пинта's basin is sized in pintaBarriers.
      if(pintaFountain(...p))continue
      const park=parkFountain(...p)
      if(park!=='cascade')line(p,p,park==='pond'?.45:pavedAtPoliak(...p)?basinRadius:2.53)
    }
  }
  const arcade=city.buildings.find(b=>b.id===arcadeId)
  if(arcade?.p.length===10)for(const p of arcadeColumns(arcade.p))line(p,p,.56)
  if(city.buildings.some(b=>b.id===312042971)){
    const {start,end,width,depth}=aprilGallery
    const len=distance(start,end),u=(end[0]-start[0])/len,v=(end[1]-start[1])/len
    for(const offset of [width/2,len-width/2]){
      const pier=(d:number):Point=>[start[0]+offset*u+d*v,start[1]+offset*v-d*u]
      line(pier(width/2-.24),pier(depth-width/2-.24),width/2)
    }
  }
  hallBeds(line)
  line(gardenCenter,gardenCenter,gardenRadius)
  for(const arc of gardenArcs)for(let i=1;i<arc.length;i++)line(arc[i-1],arc[i],.92)
  monumentBarriers(line)
  unityBarriers(city.roads,line)
  genericBarriers(line)
  sportsBarriers(line)
  gymnasiumBarriers(line)
  pintaBarriers(line)
  parkBarriers(line)
  const basin=local([376,923],fountainAngle)
  for(const [u,v] of [[-2.6,1],[2.58,1],[.05,-1.1]]){
    const dish=basin(u,v)
    line(dish,dish,1.47)
  }
  for(const side of [-1,1])for(let i=0;i<19;i++){
    const a=(i+.5)*Math.PI/47
    const p=basin(side*Math.cos(a)*7.82,Math.sin(a)*6.86)
    line(p,p,.27)
  }
  for(let i=-13;i<14;i++){
    const a=i*.115
    const post=basin(-7.7*Math.sin(a),-7.07*Math.cos(a))
    line(post,post,.56)
  }
  for(const p of columns)line(p,p,1.26)
  line(columns[0],columns[2],.11)
  line(columns[1],columns[3],.11)
  // The median and rails use the same cross sections as the rendered deck.
  // Probes without a player height leave the lower road available to route scans.
  for(let s=4;s<779;s+=2.5){
    const t=s+2.5,bridge=s<299&&t>225||s<619&&t>579
    for(const side of [-1,1])line(axis(s,outside(s,side)),axis(t,outside(t,side)),.2,bridge)
    line(axis(s,midline(s)),axis(t,midline(t)),.39,bridge)
  }
  const underpasses=city.roads.filter(r=>r.id===351112601||r.id===529062062)
  return (x:number,z:number,r:number,height?:number)=>{
    // Use the rendered shell axes so the roof lip and apron leave the footway open.
    const {center:[kx,kz],along:[u,v],width,depth}=aprilKiosk
    const dx=x-kx,dz=z-kz
    const a=Math.max(0,Math.abs(dx*u+dz*v)-width/2)
    const b=Math.max(0,Math.abs(dz*u-dx*v)-depth/2)
    if(a*a+b*b<r*r)return true
    const c=cells.get(key(Math.floor(x/size),Math.floor(z/size)))
    return c?.some(([a,b,radius,bridge])=>{
      if(distance([x,z],nearest(x,z,a,b))>=r+radius)return false
      if(!bridge)return true
      if(height!==undefined)return height>=roadLevel(along(x,z))-2
      return !underpasses.some(({p,w})=>p.some((v,i)=>i>0&&distance([x,z],nearest(x,z,v,p[i-1]))<w/2+r))
    })??false
  }
}
