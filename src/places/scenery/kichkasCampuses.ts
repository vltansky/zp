import type {Building,City} from '../../types.ts'

const barvinok=311086237,music4=82513303,nursery=311086252,hospital4West=1414927945
const partialRoof=93_000_021_522

// August 2016, docs/places/kichkas-campuses.md. Keep newer surveyed
// heights and let the existing campus planner choose the front doors.
function measured(b:Building):Building{
  if(b.levels!=null||b.height!=null)return b
  if(b.id===music4&&b.type==='school')
    return {...b,levels:2,roof:'hipped',material:'render',colour:'#dedcd1'}
  if(b.id===nursery&&b.type==='yes'&&b.name==='Дитячий садок')
    return {...b,type:'kindergarten',levels:2,roof:'flat',material:'render',colour:'#e4e5db'}
  if(b.id===hospital4West&&b.type==='yes')
    return {...b,type:'hospital',levels:2,roof:'hipped',material:'brick'}
  return b
}

export function withKichkasCampuses(city:City):City{
  const site=city.campuses?.find(c=>c.id==='w'+barvinok&&c.type==='school')
  let buildings=city.buildings,hasSchool=false,partial=-1
  for(const [i,b] of city.buildings.entries()){
    if(b.id===barvinok)hasSchool=true
    if(b.id===partialRoof)partial=i
    const updated=measured(b)
    if(updated===b)continue
    if(buildings===city.buildings)buildings=buildings.slice()
    buildings[i]=updated
  }
  // The campus polygon itself is the 2016 H-shaped school footprint.
  // The supplemental roof survey only has its northern half.
  if(!hasSchool&&site?.p.length===12&&site.p[0][0]===3316.95){
    const school:Building={id:barvinok,p:site.p,type:'school',levels:2,name:'НВК «Барвінок»',number:'67-А'}
    if(buildings===city.buildings)buildings=buildings.slice()
    if(partial<0)buildings.push(school)
    else buildings[partial]=school
  }
  return buildings===city.buildings?city:{...city,buildings}
}
