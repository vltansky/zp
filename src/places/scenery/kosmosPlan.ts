import type {Area,City} from '../../types.ts'

// Esri Wayback 11351. Paved aprons end inside the kerb. The bus stop,
// footway, trolley roads and access to the basement keep their OSM plans.
export function kosmosAprons(city:City):Area[]{
  const areas:Area[]=[]
  for(const b of city.buildings){
    if(b.id===300505633)areas.push({id:-b.id,type:'pedestrian',use:'forecourt',surface:'asphalt',
      p:[b.p[0],b.p[17],b.p[16],[8055,6785],[8039,6780],[8030,6788],[7980,6765],[7974,6751]]})
    if(b.id===195056869)areas.push({id:-b.id,type:'pedestrian',use:'forecourt',surface:'asphalt',
      p:[b.p[1],b.p[2],[7813,6675],[7806,6664],[7792,6654],[7776,6644]]})
  }
  return areas
}
