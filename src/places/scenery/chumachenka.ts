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

// The September 2016 pin sits near the front. Two street views put the
// freestanding shop east of the pavement, clear of no. 124. Estimated outline.
const grocery:Building={
  id:-4407407394,type:'retail',levels:1,height:3.65,roof:'flat',colour:'#dfd7bc',
  p:[[8975.4,7071.7],[8973.35,7081.47],[8980.2,7082.94],[8982.25,7073.17]]
}

export function withChumachenka(city:City):City{
  if(!city.buildings.some(b=>b.id===195056758))return city
  const buildings=city.buildings.map(b=>b.id===195056758&&b.type==='yes'?
    {...b,type:'office',roof:b.roof??'hipped'}:b)
  if(city.roads.some(r=>r.id===334477351))
    for(const row of rows)if(!buildings.some(b=>b.id===row.id))buildings.push(row)
  if(buildings.some(b=>b.id===195056728)&&!buildings.some(b=>b.id===grocery.id)&&
    city.items.some(i=>i.node===4407407394))buildings.push({...grocery})
  return {...city,buildings}
}
