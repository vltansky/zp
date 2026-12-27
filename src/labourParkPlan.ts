import type {Point,Road} from './types.ts'

export const labourAxis=87175745

// The old north–south axis is on the 2010 OSM map. The shared junction
// beside the restaurant is adjusted in promenadeLane below.
const earthTrails=new Set([
  556890860,556890862,556890863,
  556890868,556890869,556890870,556890871,1354158900,
  1354158875,1354158876,1354158877,1354158878,1354158879,1354158882,
  1354158886,1354158887,1354162207,1354162208,1496951647,1496951648,
])

// June 2015: worn ground around the mound, before the August paving.
const hillWalks=new Set([556890867,1158144379,1158144380,1158144381])

export function labourParkRoad(road:Road):Road{
  if(road.surface||road.widthTagged)return road
  // The diagonal dirt shortcut previously ended on the old east approach.
  // Extend it to the realigned paving to avoid a gap at the junction.
  if(road.id===1354158880)return {...road,p:[...road.p.slice(0,-1),[587.76,492.82]],surface:'ground'}
  if(road.id===1158144125||road.id===1158144126){
    // The 273° sightline runs between tractor and pipe. Move both ends
    // of the shared junction together so routing and paving still meet.
    const p=road.p.map(([x,z]):Point=>{
      if(x===556.2&&z===494.88)return [x,491.45]
      if(x===590.79&&z===495.27)return [x,492.95]
      return [x,z]
    })
    return {...road,p,w:3.6,surface:'paving_stones'}
  }
  if(road.id===87175749)return {...road,surface:'paving_stones',w:6}
  if(road.id===556890874)return {...road,surface:'paving_stones',w:5.8}
  if(road.id===labourAxis)return {...road,surface:'asphalt',w:5}
  if(road.id===fieldWalk)return {...road,surface:'asphalt',w:5.6}
  if(road.id===556890861)return {...road,surface:'asphalt',w:4.6}
  if(hillWalks.has(road.id))return {...road,surface:'compacted'}
  if(earthTrails.has(road.id))return {...road,surface:'ground',w:Math.min(1.45,road.w)}
  return road
}

export function labourParkSouth(x:number,z:number){
  // Keep the street-side sidewalks and the sculpture garden north of
  // Патріотична on their own furniture plans.
  return x>Math.max(331,388-Math.max(0,z-678)*.68)&&x<589&&z>=305&&z<881
}

// Dry fountain between the transverse path and the former cafe. See
// docs/places/balka-raduga.md. Local +Z looks out over the open apron.
export const fieldWalk=556890859
export const balkaCentre:Point=[462,725]
export const fountainAngle=1.04
export const radius=10.6,depth=9,apronLength=5.6
export const dishes=[[-3.8,.31,.8],[3.8,.29,.8],[0,.86,-1.45]]
export function nearBalka(x:number,z:number,r=14){
  return (x-balkaCentre[0])**2+(z-balkaCentre[1])**2<r*r
}

// Smooth transitions leave the adjoining streets and level landings intact.
// Control sections and the survey spread are in docs/places/balka-raduga.md.
function blend(t:number){return t<=0?0:t>=1?1:t*t*(3-2*t)}
function valleyCut(x:number,z:number){
  if(x<=385||x>=590||z<=100||z>=805)return 0
  let upper=0
  if(z<450){
    // The fence walk starts below the service yard. Beyond the round bed
    // narrow the cut to the alley, clear of the terrace and fortress mound.
    const alley=blend((z-178)/54)
    const west=414+61*alley
    const east=580-44*blend((z-245)/65)
    upper=1.3*blend((x-west)/(38-14*alley))*blend((east-x)/(65-38*alley))*blend((z-100)/48)
    if(z<=365)return upper
  }
  // The eastern bank rises in the last 37 m beside the street. Keep
  // the bottom broad through the sports court and into the southern fork.
  const north=blend((565-z)/75),south=blend((z-565)/75),bend=blend((z-640)/60)
  const west=440-55*bend
  const floor=530+12*north-20*south-72*bend
  const depth=1.55+.34*north-.2*south
  const lower=depth*blend((x-west)/(floor-west))*blend((590-x)/37)*
    blend((805-z)/75)
  return upper+(lower-upper)*blend((z-365)/85)
}

// Level the concrete bowl on the lowered grade, then ease its edge back
// into the same surface as the adjacent footpaths and collision floor.
export function balkaGrade(surface:(x:number,z:number)=>number){
  const y=surface(...balkaCentre)-valleyCut(...balkaCentre)
  return (x:number,z:number)=>{
    const cut=valleyCut(x,z)
    if(!nearBalka(x,z,85))return -cut
    const run=Math.hypot(x-balkaCentre[0],z-balkaCentre[1])-15
    const delta=surface(x,z)-cut-y
    // On the uphill bank a fixed-width blend formed a steep lip. Let
    // the bank meet the natural slope at most 13.5 cm higher per metre.
    const rise=delta<0?delta*blend(run/12):Math.min(delta,.135*Math.max(0,run))
    return rise-delta-cut
  }
}

// Grassy bank on the outside of the retaining arc. It tapers to grade
// at both ends, leaving the flat approach and the wide path clear.
export const wallTop=(a:number)=>1.82-.87*Math.sin(a)
export const bankRise=(a:number)=>(wallTop(a)-.29)*Math.min(1,Math.max(0,3*Math.cos(a)))
const cos=Math.cos(fountainAngle),sin=Math.sin(fountainAngle)
export function balkaGround(x:number,z:number,y:number,height:(x:number,z:number)=>number){
  const dx=x-balkaCentre[0],dz=z-balkaCentre[1]
  const u=(dx*cos-dz*sin)/radius,v=(dx*sin+dz*cos)/depth
  if(v>0)return y
  const r=Math.hypot(u,v)
  if(r<1.04||r>1.46)return y
  const t=Math.max(0,(r-1.04)/.42)
  return Math.max(y,height(...balkaCentre)+bankRise(Math.atan2(-u,-v))*(1-t)-.24*t)
}

// The aerial shows the width of the upper promenade and a planted circle.
// The historical fountain's exact footprint is an estimate within C4.
export const jumpingCentre:Point=[487,174]
export const grateWidth=6,grateDepth=4
export const roundGarden:Point=[467.2,156.8]
export const gardenRadius=13.7
export const upperCourt:Point[]=[
  [442,150],[473,126],[497,118],[508,134],[502,144],[504,165],
  [508,221],[506.7,232],[506.7,343],[511.3,360],[512,369],[506,370],
  [490.5,348],[490.5,300],[480.4,290],[480.7,248],[489,232],[489,222],[486,188],[479,183],[470,181],[441,164],
]
export const gardenRing:Point[]=Array.from({length:64},(_,i)=>{
  const a=i*Math.PI/32
  return [roundGarden[0]+gardenRadius*Math.cos(a),roundGarden[1]+gardenRadius*Math.sin(a)]
})
export function clearUpperCourt(x:number,z:number){
  if(z>=222&&z<370)return x>=(z>345?490+(z-345)*.55:z>240&&z<300?480:489)&&x<=(z>345?512:508)
  return x>439&&x<510&&z>118&&z<223&&(
    Math.hypot(x-roundGarden[0],z-roundGarden[1])<22||
    Math.hypot(x-jumpingCentre[0],z-jumpingCentre[1])<8||
    z>=139&&Math.abs(x-494.66-(z-143.38)*.063)<9.5)
}

// Long central islands visible in the aerial. Keep the east-west crossings
// open, including the two paths meeting the walk near the restaurant.
export const medianX=498.6
export const medians=[[235,254],[263,283],[295,312],[330,344]] as const
export const artFrames:Point[]=[186,190,194,205,209].map(z=>[505.8+(z-200)*.063,z])

// The imported single centreline runs through the planting strip. Lead
// pedestrians down the east lane and keep the diagonal connected to it.
export function promenadeLane(r:Road):Road{
  if(r.id!==labourAxis&&r.id!==556890864)return r
  const p:Point[]=[]
  for(const v of r.p){
    if(v[0]!==497.48||v[1]!==243.55){p.push(v);continue}
    if(r.id===labourAxis)p.push([503,231])
    p.push([503,243.55])
    if(r.id===labourAxis)p.push([503,309])
  }
  return {...r,p}
}

export function promenadeBarriers(line:(a:Point,b:Point,r:number)=>void){
  for(const [a,b] of medians)line([medianX,a+1.35],[medianX,b-1.35],1.46)
  for(const [x,z] of artFrames)line([x-.056,z-.9],[x+.056,z+.9],.1)
}
