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

export function withPisky(city:City):City{
  const site=city.campuses?.find(c=>c.id==='w112605947'&&c.type==='marketplace')
  if(!site||Math.hypot(site.p[0][0]-5521.16,site.p[0][1]-7390.13)>1||city.areas.some(a=>a.id===-112605947))return city
  const buildings=city.buildings.map(b=>{
    if(b.id===112678890&&b.p.length===41&&!b.entrances?.length){
      const [[x,z],[a,d]]=b.p,width=Math.hypot(x-a,z-d),t=schoolDoor(width)/width
      const door:Point=[a+(x-a)*t,d+(z-d)*t]
      return {...b,entrances:[door]}
    }
    // No. 48, not the adjacent 16-storey tower. Keep the generated doors,
    // room cells and balcony rhythm. Only the photographed wall tone changes.
    if(b.id===112569895&&!b.colour)return {...b,colour:'#b96353'}
    return b
  })
  for(const {id,west,east,north,south,height} of rows){
    const p=[marketPoint(west,north),marketPoint(east,north),marketPoint(east,south),marketPoint(west,south)]
    const row:Building={id,p,type:'kiosk',levels:1,roof:'flat',height}
    buildings.push(row)
  }
  return {...city,buildings,areas:[...city.areas,{id:-112605947,type:'pedestrian',use:'forecourt',surface:'asphalt',
    p:[marketPoint(0,14),marketPoint(24,14),marketPoint(34,23),marketPoint(32,196),marketPoint(0,196)]}]}
}
