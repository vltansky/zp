import type {Building,City,Point} from '../../types.ts'

// North-west corner of OSM 112605947. Follow the market boundary parallel
// to footway 403388366. The canopy groups end short of service 113269266.
export function marketPoint(east:number,south:number):Point{
  return [5521.16+east+.05*south,7390.13+south-.05*east]
}

// Undated aerial roof groups, not a tenancy list. Leave the transverse
// gaps and the long central walking lane open. See docs/places/pisky.md.
export const rows=[
  [4,16,17,41],[4,16,44,57],[4,16,67,81],[4,16,84,96],
  [4,16,110,134],[4,16,137,151],[4,16,155,172],[4,16,175,193],
  [20,27,24,54],[20,30,68,96],[20,29,110,140],[20,28,144,180]
].map(([west,east,north,south],i)=>({
  id:-1126059470-i,west,east,north,south,
  height:i===2||i===3?3.56:3.08,
  roof:[0x84716a,0x43726a,0x795248,0xbcb9a7,0xa18e81,0x8b9189][i%6]
}))

// The porch stands in the re-entrant courtyard, not on the west end
// nearest the through path. Match the second bay measured from the east.
export function schoolDoor(width:number){
  return .7+1.5*(width-1.4)/14
}

// Distances are fractions along reversed OSM edges, shared by entrances,
// the pavement and the façade. The old generated destinations led to the
// south end of 97 and the north end of 103, away from the photographed doors.
export const fronts=new Map([
  [1586481,{edge:21,at:.375,size:22,levels:3}],
  [112579543,{edge:6,at:.095,size:14,levels:4}],
  [372857613,{edge:5,at:.5,size:12,levels:3}]
])

export function approachPoint(b:Building,offset:number,depth:number):Point{
  const {edge,at}=fronts.get(b.id)!
  const [x,z]=b.p[(edge+1)%b.p.length],[a,d]=b.p[edge]
  const width=Math.hypot(a-x,d-z),u=(a-x)/width,v=(d-z)/width
  return [x+u*(width*at+offset)-v*depth,z+v*(width*at+offset)+u*depth]
}

// The August 2016 outline includes the cantilever over the paved lane.
// Its long edge runs along the wall from the east corner to the west.
export const canopyId=113418389
export const canopyPost=[-10.9,4.7,.3,.3] as const
const canopyWall:Point[]=[[5231.14,8468.49],[5235.95,8466.49],[5248.79,8478.12],[5234.74,8483.32]]

export function withPisky(city:City):City{
  const site=city.campuses?.find(c=>c.id==='w112605947'&&c.type==='marketplace')
  if(!site||Math.hypot(site.p[0][0]-5521.16,site.p[0][1]-7390.13)>1||city.areas.some(a=>a.id===-112605947))return city
  const aprons:City['areas']=[]
  let yard=-1,hasHall=false
  const buildings=city.buildings.map((b,i)=>{
    if(b.id===canopyId&&b.p.length===11){
      aprons.push({id:-b.id,type:'pedestrian',use:'forecourt',surface:'asphalt',
        // Join both service lanes at the ends of the paved forecourt.
        p:[canopyWall[1],[5234.3,8460.5],[5238.4,8458.8],[5245.3,8459.4],
          [5252.4,8462.5],[5254.4,8464.1],[5259,8475],[5252,8481.32],canopyWall[2]]})
      return {...b,p:canopyWall,levels:1,height:4.35,roof:'flat'}
    }
    // The larger outline includes open ground on all four sides of the
    // blue roof beside school 103. August 2016 views in docs/places/pisky.md.
    if(b.id===917203993&&b.type==='yes')yard=i
    if(b.id===476610909&&b.p.length===8){
      hasHall=true
      return {...b,levels:4,height:15,roof:'gabled'}
    }
    if(b.id===112565560&&b.p.length===4)return {...b,levels:1,height:3.4,roof:'flat'}
    // Сахара, 16 August 2016. The corner entrance opens on the path
    // by the avenue. Leave the planting strip outside the long north wall.
    if(b.id===113199747&&b.p.length===18){
      const p=b.p
      aprons.push({id:-b.id,type:'pedestrian',use:'forecourt',surface:'paving_stones',
        p:[p[0],p[1],p[2],[4885.9,7406.8],[4873.2,7408.3],[4872.23,7417.74],[4872.5,7426.4]]},
      {type:'pedestrian',use:'forecourt',surface:'asphalt',
        p:[p[3],p[4],p[5],p[6],p[7],[4947,7390],[4920,7393]]})
      return {...b,name:'Сахара'}
    }
    const front=fronts.get(b.id)
    if(front&&front.size===b.p.length){
      const p=(u:number,v:number)=>approachPoint(b,u,v)
      // Leave the projecting classroom wing to the west of the 103 entrance.
      const [left,right,depth]=b.id===112579543?[-4.6,39,22]:b.id===1586481?[-8,15,13]:[-9,9,8]
      aprons.push({id:-b.id,type:'pedestrian',use:'forecourt',surface:'asphalt',
        p:[p(left,0),p(right,0),p(right,depth),p(left,depth)]})
      return {...b,levels:front.levels,entrances:b.entrances?.length?b.entrances:[p(0,0)]}
    }
    if(b.id===112678890&&b.p.length===41&&!b.entrances?.length){
      const [[x,z],[a,d]]=b.p,width=Math.hypot(x-a,z-d),t=schoolDoor(width)/width
      const door:Point=[a+(x-a)*t,d+(z-d)*t]
      return {...b,entrances:[door]}
    }
    // August 2016 panoramas, docs/places/pisky.md. No. 3 has eight balcony
    // rows over the ground floor. No. 15 has six taller maisonette rows
    // beneath roughly the same roofline as the adjoining nine-storey block.
    if(b.levels==null&&b.height==null&&b.type==='apartments'){
      if(b.id===113194801)return {...b,levels:9}
      if(b.id===1465188506)return {...b,levels:7,height:9*3.05}
    }
    // No. 48, not the adjacent 16-storey tower. Keep the generated doors,
    // room cells and balcony rhythm. Only the photographed wall tone changes.
    if(b.id===112569895&&!b.colour)return {...b,colour:'#b96353'}
    return b
  })
  if(hasHall&&yard>=0)buildings.splice(yard,1)
  for(const {id,west,east,north,south,height} of rows){
    const p=[marketPoint(west,north),marketPoint(east,north),marketPoint(east,south),marketPoint(west,south)]
    const row:Building={id,p,type:'kiosk',levels:1,roof:'flat',height}
    buildings.push(row)
  }
  return {...city,buildings,areas:[...city.areas,...aprons,{id:-112605947,type:'pedestrian',use:'forecourt',surface:'asphalt',
    p:[marketPoint(0,14),marketPoint(24,14),marketPoint(34,23),marketPoint(32,196),marketPoint(0,196)]}]}
}
