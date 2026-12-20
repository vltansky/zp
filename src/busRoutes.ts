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
const avenue=mapped.find(r=>r.ref==='17')!.ways
function section(first:number,last:number){
  const start=avenue.indexOf(first),end=avenue.indexOf(last)
  if(start<0||end<start)throw new Error('Check Sobornyi carriageways after bus import')
  return avenue.slice(start,end+1)
}
const corridor=section(723264318,542430385)
export const routes=[...mapped]
export const termini=new Map<number,Set<number>>()

// Local IDs are negative in snapshots. Keep the original 46 and 93 IDs,
// reserving 100+ for Cyrillic suffixes. Split runs end before each detour.
function runs(refs:string,...segments:[number,number][]){
  for(const ref of refs.split(' ')){
    const id=-parseInt(ref)-(ref.endsWith('а')?100:0)
    const stops:number[]=[],ends=new Set<number>()
    for(const [from,to] of segments){
      const span=platforms.slice(from,to+1)
      stops.push(...span.flat().filter(Boolean))
      ends.add(platforms[from][1])
      ends.add(platforms[to][0])
    }
    termini.set(id,ends)
    routes.push({id,ref,stops,ways:corridor})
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
// The Baburka rank is off the main carriageway. Only boarding is attested here.
routes.push({id:-87,ref:'87',stops:[4126457164],ways:mapped.find(r=>r.ref==='38')!.ways})
termini.set(-87,new Set([4126457164]))
