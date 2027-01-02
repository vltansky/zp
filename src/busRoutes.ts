import {pidporozhniankaBus,pidporozhniankaTrips} from './places/traffic/bus34.ts'
import {metalurhivBus} from './places/traffic/bus38.ts'
import mapped from '../data/busLines.json' with {type:'json'}

// Paired platforms from Zaporizka Square towards the railway station.
// Bazarna has only one usable berth. Never mirror it across the road.
const platforms=[
  [1738581398,1026369792], [4282998690,1747507055], [1738581407,4281115356],
  [1738581416,5028826021], [1738581397,442085330], [1012848375,1012848663],
  [442086694,622289924], [1054380481,1054380500], [1747406412,1747406388],
  [255004934,1748616249], [255004948,255003710], [1748616255,1748616261],
  [1750215373,1747453742], [1323898559,4282923147], [1738581401,7445085830],
  [0,3048904253], [3048897386,2085527472], [3048897356,3048897355], [8254788187,9406282399]
] as const
const square=0,metal=2,shevchenko=4,steel=6,mall=7,vernadsky=10,press=12,university=13,bazar=15,busStation=16,rail=18
// Each platform pair belongs to two directed carriageways. Bazarna has
// only one berth, but vehicles still traverse the other side of the street.
const carriageways=[
  [25482515,970897779],[970897781,970897779],[163080377,213848575],
  [160348224,160348220],[213514944,213514945],[176305112,176305113],
  [176305112,379527272],[1300740705,163094768],[163094766,163094772],
  [163086995,808727824],[362227739,163288100],[23566460,163082798],
  [379531898,839905245],[379531898,839905245],[1442596890,23549513],
  [1082859189,1082859189],[199623510,23566462],[199623510,331972973],
  [199623510,331972973]
] as const
// The mapped 17 relation changes direction at the square and station.
// Order its shared two-way stretch separately for the two directions.
const avenue=mapped.find(r=>r.ref==='17')!.ways
function section(ways:readonly number[],first:number,last:number){
  const start=ways.indexOf(first),end=ways.indexOf(last)
  if(start<0||end<start)throw new Error('Check Sobornyi carriageways after bus import')
  return ways.slice(start,end+1)
}
const shared=section(avenue,29498195,542262042)
const south=[...section(avenue,25482515,723264320),...shared,...section(avenue,542262041,199623510)]
const north=[...section(avenue,331972973,542430385),542262041,...shared.slice().reverse(),23549513,...section(avenue,723264318,970897779)]
export const directions=new Map<number,number[][]>()
export const routes=[...mapped]
export const termini=new Map<number,Set<number>>()

// Local IDs are negative in snapshots. Keep the original 46 and 93 IDs,
// reserving 100+ for Cyrillic suffixes. Split runs end before each detour.
function runs(refs:string,...segments:[number,number][]){
  for(const ref of refs.split(' ')){
    const id=-parseInt(ref)-(ref.endsWith('а')?100:0)
    const trips:number[][]=[],ways:number[]=[]
    for(const [from,to] of segments){
      const span=platforms.slice(from,to+1)
      const out=span.map(pair=>pair[0]).filter(Boolean) as number[]
      const back=span.map(pair=>pair[1]).reverse() as number[]
      trips.push(out,back)
      ways.push(...section(south,carriageways[from][0],carriageways[to][0]))
      if(ref==='93'){
        // Municipal decision 292. Turn via Maiakovskoho to Peremohy,
        // returning through the short one-way median crossing.
        out.push(1747386735)
        back.unshift(1747386741)
        ways.push(49038316,1012112829,1012112830,1085308199,1012112833,36537347,
          36826483,1012112835,379527269,1353938031)
      }
      ways.push(...section(north,carriageways[to][1],carriageways[from][1]))
    }
    directions.set(id,trips)
    termini.set(id,new Set(trips.map(t=>t.at(-1)!)))
    routes.push({id,ref,stops:trips.flat(),ways})
  }
}
runs('46 61 75 81 88',[square,rail])
runs('93',[square,steel])
runs('1 9',[bazar,busStation])
runs('3 37',[bazar,rail])
runs('4',[metal,vernadsky])
runs('14 99',[press,rail])
runs('40 76 77 77а 80',[square,busStation])
runs('45 65',[square,metal])
runs('62',[metal,rail])
runs('63',[square,shevchenko],[university,busStation])
runs('63а',[metal,busStation])
runs('67',[square,metal],[university,rail])
runs('68 68а',[metal,mall])
runs('69 72 79 89',[square,vernadsky])
runs('74',[vernadsky,rail])
runs('83',[metal,shevchenko])
runs('85',[shevchenko,busStation])
// The first two ways let replacement vehicles approach the Metalurhiv
// rank off camera. End at Velychara before the unverified bridge section.
const baburka=[4126457164,13910002266,1182602769]
routes.push({id:-87,ref:'87',stops:baburka,ways:[839622647,916267610,162975639,1010165093]})
directions.set(-87,[baburka])
termini.set(-87,new Set([baburka.at(-1)!]))

routes.push(pidporozhniankaBus)
directions.set(pidporozhniankaBus.id,pidporozhniankaTrips)
termini.set(pidporozhniankaBus.id,new Set(pidporozhniankaTrips.map(t=>t.at(-1)!)))

routes.push(metalurhivBus)
directions.set(metalurhivBus.id,[metalurhivBus.stops])
termini.set(metalurhivBus.id,new Set([metalurhivBus.stops.at(-1)!]))

// Keep the directed OSM paths for anonymous runs. These municipal bus
// numbers postdate summer 2016 (docs/traffic.md). Trolley lines are separate.
export const laterBuses=new Set(['17','18','29'])
