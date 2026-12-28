import {readFileSync} from 'node:fs'
import {World} from '../src/geography.ts'
import type {City} from '../src/types.ts'
import {prepare} from './prepared.ts'

type Layer='details'|'signals'|'trees'
const read=(name:string)=>JSON.parse(readFileSync(new URL('../data/'+name+'.json',import.meta.url),'utf8'))
const made=new Map<string,{city:City;world:World}>()
// The surveyed map with extra data/<layer>.json files under the same names, and
// its World. One read-only copy per process for each set of layers.
export function surveyWith(...layers:Layer[]){
  const key=layers.sort().join()
  if(!made.has(key)){
    const city:City=Object.freeze({...read('city'),...Object.fromEntries(layers.map(name=>[name,read(name)]))})
    made.set(key,{city,world:prepare('survey '+key,new World(city))})
  }
  return made.get(key)!
}
