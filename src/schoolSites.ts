import type {City,Point} from './types.ts'

// Building way, school number. Never use addr:housenumber as the school
// number. The campus polygon and the classroom block often have separate IDs.
export const schools=new Map<number,number>([
  [118932679,89],[163552842,30],[163553702,31],[164362734,79],
  [103801287,28],[164367166,71],[164447526,20],[214166884,14],
  [214171481,83],[214175263,17],[273097791,23],[60905820,44],
  [60905891,76],[127568418,11],[163207055,18],[158445532,42],
  [478605155,60],[111976387,66],[60905852,25],[117092419,27],
  [1195063276,46],[98977339,49],[161851503,12],[163552838,62],
  // Campus way 154388619 «Гімназія №50» has no building tag; the classroom block is 901653413.
  [901653413,50]
])

export function civicLabels(city:City){
  const names=new Map([
    [47497166,'ОРТ Алеф'],[52501586,'ДК Дніпроспецсталь'],[5390583,'РАЦС'],
    [428980449,'McDonald’s'],[680080215,'Думка'],[163553722,'Соборний, 220']
  ])
  const labels:[Point,string][]=[]
  for(const b of city.buildings){
    const n=schools.get(b.id)
    const label=n?'№'+n:names.get(b.id)
    if(!label)continue
    const centre:Point=[0,0]
    for(const [x,z] of b.p){centre[0]+=x/b.p.length;centre[1]+=z/b.p.length}
    labels.push([centre,label])
  }
  return labels
}
