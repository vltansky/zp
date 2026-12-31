import type {Building,City} from '../../types.ts'

// #332. The two straight runs follow the bend of the south service lane.
// Front edges run west so their gates open north, towards the drive.
const rows:Building[]=[
  {id:-33447735101,type:'garages',levels:1,height:2.85,garageEdges:[0],
    // Stop short of the forest track at the west end (docs/places/chumachenka.md).
    p:[[9376,7715.5],[9335,7704.5],[9333.45,7710.3],[9374.45,7721.3]]},
  {id:-33447735102,type:'garages',levels:1,height:2.85,garageEdges:[0],
    p:[[9422,7716.6],[9379,7716.2],[9379,7722.2],[9422,7722.6]]}
]

export function withChumachenka(city:City):City{
  if(!city.buildings.some(b=>b.id===195056758))return city
  const buildings=city.buildings.map(b=>b.id===195056758&&b.type==='yes'?
    {...b,type:'office',roof:b.roof??'hipped'}:b)
  if(city.roads.some(r=>r.id===334477351))
    for(const row of rows)if(!buildings.some(b=>b.id===row.id))buildings.push(row)
  return {...city,buildings}
}
