import type {Area,City} from '../../types.ts'

// Esri Wayback 11351. Paved aprons end inside the kerb. The bus stop,
// footway, trolley roads and access to the basement keep their OSM plans.
export function kosmosAprons(city:City):Area[]{
  const areas:Area[]=[]
  for(const b of city.buildings){
    if(b.id===309261931&&b.p.length===8){
      // Light strip along the foyer widens into the square on the Radio side.
      areas.push({id:-b.id,type:'pedestrian',use:'forecourt',surface:'paving_stones',
        p:[b.p[0],b.p[7],b.p[6],[7653,6470],[7635,6493],[7624,6484],[7620,6481],
          [7596,6462],[7590,6458]]})
    }
    if(b.id===195056875&&b.p.length===10)areas.push({id:-b.id,type:'pedestrian',use:'forecourt',surface:'asphalt',
      p:[b.p[4],b.p[5],[7839,6860],[7814,6834],[7794,6852]]})
    if(b.id===195056876&&b.p.length===12)areas.push({id:-b.id,type:'pedestrian',use:'forecourt',surface:'asphalt',
      p:[b.p[11],b.p[0],[8581,7242],[8609,7249],[8608,7256],[8615,7258],[8617,7251],[8657,7260]]})
    if(b.id===195056680&&b.p.length===11)areas.push({id:-b.id,type:'pedestrian',use:'forecourt',surface:'asphalt',
      p:[b.p[1],b.p[2],[7752,6638],[7729,6615]]})
    if(b.id===300505633)areas.push({id:-b.id,type:'pedestrian',use:'forecourt',surface:'asphalt',
      p:[b.p[0],b.p[17],b.p[16],[8055,6785],[8039,6780],[8030,6788],[7980,6765],[7974,6751]]})
    if(b.id===195056869)areas.push({id:-b.id,type:'pedestrian',use:'forecourt',surface:'asphalt',
      p:[b.p[1],b.p[2],[7813,6675],[7806,6664],[7792,6654],[7776,6644]]})
  }
  return areas
}
