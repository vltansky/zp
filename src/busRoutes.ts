import mapped from '../data/busLines.json' with {type:'json'}

// Both directions share the surveyed carriageways of 17. Keep local IDs
// negative so multiplayer snapshots cannot mistake them for OSM relations.
const avenue=mapped.find(r=>r.ref==='17')!.ways
function section(first:number,last:number){
  const start=avenue.indexOf(first),end=avenue.indexOf(last)
  if(start<0||end<start)throw new Error('Check Sobornyi carriageways after bus import')
  return avenue.slice(start,end+1)
}

// Zaporizka Square through Stalevariv, paired across the avenue.
const shared=[
  1026369792,1738581398,1747507055,4282998690,4281115356,1738581407,
  5028826021,1738581416,442085330,1738581397,1012848663,1012848375,442086694,622289924
]
export const routes=[...mapped,
  {id:-46,ref:'46',ways:section(723264318,542430385),stops:[...shared,
    1054380481,1054380500,1747406388,1747406412,255004934,1748616249,255003710,255004948,
    1748616261,1748616255,1747453742,1750215373,1323898559,4282923147,1738581401,7445085830,
    3048904253,2085527472,3048897386,3048897356,3048897355,8254788187,9406282399]},
  {id:-93,ref:'93',ways:section(379527272,176305112),stops:shared}
]
