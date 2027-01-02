import type {Area,City,Point,Road} from '../../types.ts'
import type {MapDetail,PlayUnit} from '../../mapDetail.ts'
import type {TreeRow} from '../../treeSurvey.ts'

// Along the long courtyard facade from the north-west end, then out into
// the yard. Positions are estimates from the player's recollection and
// reference photos; see docs/places/baburka.md.
const id=102808893, nurseryId=102808894
const origin:Point=[-4524.88,2940.17],end:Point=[-4425.9,3030.99]
const len=Math.hypot(end[0]-origin[0],end[1]-origin[1])
const u=(end[0]-origin[0])/len,v=(end[1]-origin[1])/len
const at=(s:number,d:number):Point=>[origin[0]+u*s-v*d,origin[1]+v*s+u*d]
const rect=(a:number,b:number,c:number,d:number):Point[]=>[at(a,c),at(b,c),at(b,d),at(a,d)]
const angle=Math.atan2(v,u)
const prefix='preobrazhenskoho/'
function unit(kind:PlayUnit['kind'],s:number,d:number,length:number,width:number):PlayUnit{
  const [x,z]=at(s,d)
  return {kind,x,z,angle,length,width}
}

// The parking is beside the short end wall of the adjacent building, not
// beside the first entrances. Join it to the widened end of the yard lane.
const laneStation=(d:number)=>146.62+(152.02-146.62)*(d-9.34)/(35.21-9.34)
const parking:Area={type:'parking',id:-id,surface:'asphalt',
  p:[at(laneStation(11)+2,11),at(laneStation(11)+7.3,11),
    at(laneStation(28)+7.3,28),at(laneStation(28)+2,28)],
  parking:{id:-id,access:'yes',surface:'asphalt',
    cars:[14,18,22,26].map(d=>[...at(laneStation(d)+4.8,d),-angle])}}

// The public play strip faces the last four entrances and stops short of
// the nursery boundary. Reuse the game's two-roof bridge, slide and swing.
const playground:MapDetail={id:prefix+'19-play',kind:'playground',estimated:true,surface:'grass',
  p:rect(59,128,16,38),play:[
    unit('swing',81,27,2.2,2),
    unit('slide',94,21,3.3,.8),
    unit('bridge',104,29,7.8,2.2),
  ]}

// Four common waste containers and an approximate mesh collection cage,
// on a small hardstanding away from the children's equipment and lane.
const binPad:Area={type:'pedestrian',surface:'asphalt',p:rect(107,117,12.3,16)}
const bins:MapDetail[]=[108.4,110,111.6,113.2].map((s,i)=>({
  id:prefix+'19-bin-'+i,kind:'waste_disposal',estimated:true,p:[at(s,14.4)],angle}))
const cage=rect(114.35,115.75,13.7,15.1)
bins.push({id:prefix+'19-bottle-cage',kind:'fence',estimated:true,material:'wire',fenceType:'chain_link',
  height:1.35,p:[...cage,cage[0]]})

// Reuse the mapped footprints of three of the shade shelters and the outline of
// the shed in the left rear ground. The other two sites are approximate.
// Open fronts face the corresponding nursery play yard, not the boundary.
type Pavilion=[s:number,d:number,length:number,depth:number,open:1|-1,turn?:boolean]
const pavilions: Pavilion[]=[
  [42.54,49.17,7.7,4.2,1,true],
  [40.15,71.16,7,6.2,-1],
  [64.87,50.02,9.1,3.8,1,true],
  [77.3,105.8,9.2,6.3,-1],
  [113.5,105,8,5,-1],
  [166,74,8,5,-1],
]
const pavilionAreas:Area[]=[],pavilionDetails:MapDetail[]=[]
for(const [i,[s,d,length,depth,open,turn]] of pavilions.entries()){
  const a=angle+(turn?Math.PI/2:0),c=Math.cos(a),q=Math.sin(a)
  const [x,z]=at(s,d)
  const point=(l:number,w:number):Point=>[x+l*c-w*q,z+l*q+w*c]
  const corners=[point(-length/2,-depth/2),point(length/2,-depth/2),
    point(length/2,depth/2),point(-length/2,depth/2)]
  const name=prefix+'nursery-shelter-'+(i+1)
  pavilionAreas.push({type:'pedestrian',surface:'paving_stones',p:corners})
  pavilionDetails.push({id:name,kind:'shelter_roof',estimated:true,
    p:[[x,z],...corners],angle:a,shelterRoof:{length,depth}})
  const half=length/2-.22,back=-open*(depth/2-.22),front=-back
  pavilionDetails.push({id:name+'-walls',kind:'wall',estimated:true,
    height:2.13,material:'concrete',p:[point(-half,front),point(-half,back),point(half,back),point(half,front)]})
}
const pool:Area={id:-nurseryId,type:'water',p:rect(100,104.1,46.2,50.3)}
const rim=rect(99.8,104.3,46,50.5)
const poolPad:Area={type:'pedestrian',surface:'paving_stones',p:rect(97.8,106.3,44,52.5)}
const poolRim:MapDetail={id:prefix+'nursery-pool-rim',kind:'wall',material:'concrete',
  estimated:true,height:.27,p:[...rim,rim[0]]}

// A row of remembered broadleaf trees just outside the kindergarten fence.
// Keep the stems out of the play footprint, and retain the through lane.
function trees(id:number,points:Point[]):TreeRow{
  return {id,form:'unknown',p:points,stems:points.map(([x,z],i)=>[x,z,8+i%4,5+i%3])}
}
const yardTrees=trees(-10280889301,[59,66.5,74,81.5,88,98.5,106,113,124,131].map(s=>at(s,39)))
const exitTrees=trees(-10280889302,[at(140.5,16),at(141.8,24),at(144,31.8)])

export function withPreobrazhenskoho19(city:City):City{
  const b=city.buildings.find(b=>b.id===id)
  const exit=city.roads.find(r=>r.id===397935155)
  if(!b||b.number!=='19'||b.p.length!==6||b.p[4][0]!==origin[0]||b.p[4][1]!==origin[1]||
    b.p[3][0]!==end[0]||b.p[3][1]!==end[1]||!city.roads.some(r=>r.id===397935151)||
    !exit||exit.p.length!==6||city.areas.some(a=>a.id===parking.id))return city
  const road:Road={...exit,id:-397935155,type:'service',w:4.4,widthTagged:true,surface:'asphalt',p:exit.p.slice(-2)}
  const roads=[...city.roads.map(r=>r===exit?{...r,p:r.p.slice(0,-1)}:r),road]
  const areas=[...city.areas,parking,binPad]
  const details=[...city.details??[],playground,...bins]
  const survey=city.trees
  const vegetation=survey?{...survey,rows:[...survey.rows??[],yardTrees,exitTrees]}:survey
  // Three generic buildings and a shed inside the nursery are the low open
  // shelters, not houses. Leave all neighboring buildings untouched.
  const mapped=[200241877,200241905,200241914]
  const shed=93000025041
  const nursery=city.buildings.find(b=>b.id===nurseryId&&b.type==='kindergarten'&&b.number==='19-А')
  const replace=!!nursery&&city.campuses?.some(c=>c.id==='w781853670')&&mapped.every(id=>city.buildings.some(b=>b.id===id&&b.type==='yes'))
  const buildings=replace?city.buildings.filter(b=>!mapped.includes(b.id)&&b.id!==shed):city.buildings
  if(replace){areas.push(...pavilionAreas,poolPad,pool);details.push(...pavilionDetails,poolRim)}
  return {...city,buildings,roads,areas,details,trees:vegetation}
}
