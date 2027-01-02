import * as T from 'three'
import {winter} from './season.ts'
import {hexOf,type Part,type Person} from './person.ts'

// What the scanned passers-by put on. The scan gives cut and folds, this gives
// the cloth, so that the same person is not met twice in the same clothes.
const palette=(colours:number[])=>colours.map(c=>new T.Color(c))
// Most of a winter street is black, navy and grey; the rest is muted.
const coats=palette([0x1b1c20,0x1b1c20,0x232a3a,0x1d2b45,0x2b2d31,0x4a4d52,0x4b2026,0x2c3d33,0x54503f,0x6d6250,0x2a4656,0x3d3147,0x70695f,0x8a2d33,0x35697c,0x9c8a70,0x3d5590,0x6a7757])
const hats=palette([0x202227,0x33363c,0x6b2530,0x3b5a75,0x8f8878,0x35503f,0x7c5d35,0x5c5f66,0x2a3350,0x8a5058])
// Nothing at all keeps the jeans of the scan.
const winterLegs=[...palette([0x191a1e,0x22283a,0x2a3650,0x2f3033,0x3c414a,0x3a2f29]),undefined]
const summerLegs=[...palette([0x28324a,0x1f2024,0x6e6552,0x4a4f57,0x3d5575]),undefined,undefined]
const shirts=palette([0x354762,0x8b8f94,0x5a2f35,0x2f3a34,0xb8b2a4,0x3f5f7c,0x6f6a58,0x26282d])
const crowns=[[.05,.036,.027],[.095,.062,.04],[.034,.029,.026],[.15,.1,.062]].map(c=>new T.Color(...c as [number,number,number]))
const mix=(n:number)=>Math.imul(n^(n>>>15),0x2c1b3c6d)>>>0
const pick=<C>(list:C[],seed:number)=>{const h=mix(seed);return list[((h^(h>>>13))>>>0)%list.length]}

export const coatOf=(seed:number)=>pick(coats,seed^0x3f1d)
/** A player's shirt. Passers-by wear the shirts of crowd.ts. */
const shirtOf=(seed:number)=>pick(shirts,seed^0x2e85)
export const hatOf=(seed:number)=>pick(hats,seed^0x71c3)
export const trousersOf=(seed:number)=>pick(winter?winterLegs:summerLegs,seed^0x1a2b)
/** Two of three grey heads get darker hair, so that they are not all sixty. */
export const hairOf=(seed:number)=>mix(seed^0x5bd1)%3?crowns[mix(seed^0x9e37)%crowns.length]:undefined
const chosen=(person:Person|undefined,part:Part)=>{const hex=person&&hexOf(part,person[part]);return hex===undefined?undefined:new T.Color(hex)}
/** Everything one player wears over a scan that can take these dyes. */
export const outfitOf=(look:{dyed:boolean;hat:boolean;grey:boolean;trousers:boolean},seed:number,person?:Person)=>({
  shirt:look.dyed?chosen(person,'top')??(winter?coatOf(seed):shirtOf(seed)):undefined,
  hair:look.hat?chosen(person,'hat')??hatOf(seed):look.grey?chosen(person,'hair')??hairOf(seed):undefined,
  legs:look.trousers?chosen(person,'legs')??trousersOf(seed):undefined})
