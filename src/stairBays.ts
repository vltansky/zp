import type {Face} from './masonry.ts'
import type {Elevation,Point} from './types.ts'

const parities=new WeakMap<readonly Point[],number>()
// Five window bays of a walk-up (3.44 m pitch): the shortest wall that can hold a fallback door.
const doorWall=5*3.44
// OSM starts a ring on any vertex. With even edges only, a slab whose long
// walls fall on odd edges got no stair door at all. Keep even edges wherever
// one can hold a door, so no drawn door moves. Otherwise use the parity of
// the longest wall. Cached per ring because the renderer asks per bay.
export function entryParity(ring:readonly Point[]){
  let parity=parities.get(ring)
  if(parity===undefined){
    let even=0,longest=0
    parity=0
    for(const [i,[x,z]] of ring.entries()){
      const [u,v]=ring[(i+1)%ring.length],length=Math.hypot(u-x,v-z)
      if(i%2===0)even=Math.max(even,length)
      if(length>longest){longest=length;parity=i%2}
    }
    if(even>=doorWall)parity=0
    parities.set(ring,parity)
  }
  return parity
}
// Unplanned facades and their approach masks must agree on the same bay.
// The edge index refers to `ring`, the clockwise ring including short edges.
export const facadeEntry=(count:number,index:number,edge:number,ring:readonly Point[])=>
  count>=5&&index%7===2&&edge%2===entryParity(ring)

// Only unpinned openings can be discarded. The broad circle encloses the
// walking strip and saves repeated wall queries on an unobstructed facade.
export function clearThreshold(x:number,z:number,u:number,v:number,blocked?:(x:number,z:number,r:number)=>boolean,wet?:(x:number,z:number)=>boolean){
  const near=.46,far=1.77,radius=.32,mid=(near+far)/2
  // A wall-free strip can still end in the river. Include the outside
  // edge of the pedestrian footprint, and let wet() honour bridge decks.
  if(wet&&[near,mid,far,far+radius].some(d=>wet(x-v*d,z+u*d)))return false
  if(!blocked)return true
  if(!blocked(x-v*mid,z+u*mid,(far-near)/2+radius))return true
  const n=Math.ceil((far-near)/.1)
  for(let i=0;i<=n;i++){
    const d=near+i*(far-near)/n
    if(blocked(x-v*d,z+u*d,radius))return false
  }
  return true
}

// Use a half-open span so a shared corner belongs to only one wall.
export function entryOffsets(f:{x:number;z:number;u:number;v:number;length:number},openings?:Point[]){
  return (openings??[]).flatMap(([x,z])=>{
    const u=(x-f.x)*f.u+(z-f.z)*f.v
    // An oblique endpoint can project a few ulps short of the wall length.
    return Math.abs((x-f.x)*f.v-(z-f.z)*f.u)<.29&&u>=0&&u<f.length-1e-9?[u]:[]
  })
}

type Bay={x:number;span:number;entry:boolean}

// The landing surround and canopy are 2.49 m wide. Keep the door on the
// approach axis and distribute the remaining windows between stair strips.
export function stairBays(width:number,count:number,positions:number[]):Bay[]|undefined{
  if(!positions.length)return
  const pitch=width/count
  const half=1.4
  const bays:Bay[]=[]
  let start=0
  function fill(end:number){
    const length=end-start
    if(length<2.46)return
    const n=Math.max(1,Math.round(length/pitch))
    const span=length/n
    for(let i=0;i<n;i++)bays.push({x:start+(i+.5)*span,span,entry:false})
  }
  // OSM ring order is unrelated to the local wall axis. Narrow corners
  // and paired shop doors retain their original renderer.
  for(const x of positions.slice().sort((a,b)=>a-b)){
    if(x-half<start||x+half>width)return
    fill(x-half)
    bays.push({x,span:2*half,entry:true})
    start=x+half
  }
  fill(width)
  return bays
}

// At a shallow inward bend the previous wall can cover the left jamb.
// Measure its projection one metre from the axis (half the surround),
// allowing for the 56 mm plinth strip and 9 mm of clearance.
export function jambExtension(f:Face,[px,pz]:Point){
  const dx=f.x-px,dz=f.z-pz,run=dx*f.u+dz*f.v,out=dx*f.v-dz*f.u
  return out>0&&run>2*out?Math.max(0,(out+.065*Math.hypot(dx,dz))/run-.17):0
}

// A surveyed entrance may sit between bays. On a slope its lintel
// can reach the next row. Keep the window head at its original height.
export function aboveSchoolDoor(f:Face,elevation:Elevation,entrances:readonly number[],x:number,width:number,nominal:number,height:number){
  let sill=nominal
  for(const at of entrances){
    if(Math.abs(at-x)>=width/2+1.55)continue
    const ground=elevation(f.x+f.u*at,f.z+f.v*at)
    sill=Math.max(sill,ground+3.46)
  }
  return nominal+height-sill<.65?undefined:sill
}

// A mapped door on the next wall owns its whole canopy. Trim the
// last wide civic window at the jamb, keeping its other edge.
export function beforeDoor(x:number,fullWidth:number,wall:number){
  const trim=Math.max(0,x+fullWidth/2+1.28-wall)
  return trim&&fullWidth-trim<.65?undefined:{width:fullWidth-trim,windowX:x-trim/2}
}
