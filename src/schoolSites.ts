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
  // Named building outlines and school nodes inside generic footprints.
  [103801283,78],[112577405,94],[475669939,39],
  [353802200,15],[354789990,52],[379096451,65],
  // Reviewed individually. The pin for 70 falls outside its entrance,
  // and 72 shares an address with a separate sports hall.
  [378530127,70],[60908526,72]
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

// Use the clockwise facade ring used by Face. Prefer the widest clear
// elevation, then the bay nearest its centre. Ring order breaks ties.
export function schoolEntry(ring:Point[],blocked?:(x:number,z:number,r:number)=>boolean):Point|undefined{
  let best=0,door:Point|undefined
  for(const [i,[x,z]] of ring.entries()){
    const [u,v]=ring[(i+1)%ring.length],length=Math.hypot(u-x,v-z)
    if(length<=best||length<10)continue
    const dx=(u-x)/length,dz=(v-z)/length
    const count=Math.floor(length/2.7),pitch=length/count
    for(let j=0;j<count;j++){
      const bay=Math.floor(count/2)+(j%2?-(j+1)/2:j/2)
      const t=(bay+.5)*pitch
      if(t<2.65||t>length-2.65)continue
      const a=x+dx*t,b=z+dz*t
      if(blocked&&[1.2,2.4,3.6].some(d=>blocked(a-dz*d,b+dx*d,.85)))continue
      best=length
      door=[a,b]
      break
    }
  }
  return door
}
