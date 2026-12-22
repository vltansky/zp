import type {Area,Point} from './types.ts'

const court:Point=[929.2,990.6]
const polar=(r:number,a:number):Point=>[court[0]+r*Math.cos(a),court[1]+r*Math.sin(a)]
const arc=(start:number,end:number,inner:number,outer:number):Point[]=>{
  const count=Math.ceil((end-start)*10)
  const edge=(r:number)=>Array.from({length:count+1},(_,i)=>polar(r,start+(end-start)*i/count))
  return [...edge(outer),...edge(inner).reverse()]
}

// Local axes along the boulevard facade and out toward the footway.
const forecourt=(along:number,out:number):Point=>[929.14+.616*along+.788*out,1037.22-.788*along+.616*out]

// The report fixes the side of drive 529064346. Estimate one row
// outside its 3.8 m running width and stop short of the bend at both ends.
const bay=(along:number,out:number):Point=>[918.52-.785*along-.62*out,1044.49-.62*along+.785*out]
const parkingId=-474971661
const parking:Area={id:parkingId,type:'parking',p:[bay(3,1.5),bay(37,1.5),bay(37,7),bay(3,7)],
  parking:{id:parkingId,access:'permissive',surface:'asphalt',cars:[18,21,27,32].map(u=>[...bay(u,4.45),.902])}}

// The outline, paved arc and green field are registered against the 2020
// aerial. Only the visible arc is modelled. Keep the crossing between beds.
export const alefYardAreas:Area[]=[
  parking,
  // Reported paved school yard, from the corner of No. 14 to No. 12.
  {type:'pedestrian',p:[forecourt(66.27,-12),forecourt(100.6,-12),forecourt(100.6,9),forecourt(66.27,9)]},
  // Short approach between the low wing stair and the path round the court.
  {type:'pedestrian',p:[[930,974.3],[933.4,970.1],[935.8,972],[932.5,976.1]]},
  {type:'pitch',p:[[874,942],[887,925.5],[926.2,955],[911.8,972.7]]},
  {type:'pedestrian',p:[[898.4,970.9],[919.1,975.6],[925.9,981.5],[924.4,983.3],[917.7,977.8],[897.9,973.6]]},
  {type:'pedestrian',p:[[925.4,980.8],[930.7,975],[926.8,967.9],[928.5,966.8],[933.2,975.5],[927.4,982.8]]},
  {type:'pedestrian',p:arc(-3.92,-.88,8.6,10.35)},
  {type:'flowerbed',p:arc(-3.78,-2.58,10.35,11.75)},
  {type:'flowerbed',p:arc(-1.74,-1.01,10.35,11.75)},
  {type:'flowerbed',p:[[898.4,979.2],[901.2,981.3],[902.1,980.1],[899.4,978.1]]},
]

// The ground photo identifies the striped frame. Width and stand position
// are inferred inside the field, outside the approach to the court.
export const alefGoal:Point=[915.7,956.8]
export const alefGoalAngle=-.91
export const alefGoalWidth=2.95
