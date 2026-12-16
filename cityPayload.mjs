import {readFileSync} from 'node:fs'
import {gzipSync} from 'node:zlib'

const read=name=>JSON.parse(readFileSync(new URL('./data/'+name+'.json',import.meta.url),'utf8'))

// Both Vite and the standalone file receive the same immutable city snapshot.
// Manual placements stay in city.json when the independent survey is replaced.
export function cityPayload(){
  const city=read('city')
  // Append the supplementary survey without replacing hand-edited city geometry.
  city.areas.push(...read('hardscape'))
  city.details=read('details')
  city.trees=read('trees')
  city.signals=read('signals')
  city.green2016=readFileSync(new URL('./data/green-2016.bin',import.meta.url)).toString('base64')
  return gzipSync(JSON.stringify(city),{level:9}).toString('base64')
}
