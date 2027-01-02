import {validTuning} from './finishCodes.ts'
// Shared with the relay. Send only catalogue IDs, never labels or arbitrary text.
export const playSeconds={guest:300,mint:900,purple:1800,plate:3600,gold:7200,frame:18000,pearl:36000} as const
export const districts=['baburka','kosmos','shevchyk','sotsmisto','center','pisky','osypenko','pavlo','borodyn','velykyi','zavod','voznesenka'] as const
export type District=typeof districts[number]
export type PublicStyle={title?:string;plate?:string;district?:District;tuning?:number}
const titles=new Map<string,number>(Object.entries(playSeconds).map(([key,time])=>['time-'+key,time]))
for(const id of 'scout guide romantic sotsmisto bridges photographer domino chronicler helper ace all-rounder racer rain taxi turbo'.split(' '))titles.set(id,0)
export const allowedTitle=(id:string,seconds:number)=>seconds>=(titles.get(id)??Infinity)
export const isDistrict=(id:unknown):id is District=>districts.some(d=>d===id)
export const validDigits=(value:unknown):value is string=>typeof value==='string'&&/^[0-9]{4}$/.test(value)
export function validStyle(value:unknown,seconds:number):value is PublicStyle{
  if(!value||typeof value!=='object'||Array.isArray(value))return false
  const fields=Object.entries(value)
  return fields.length>0&&fields.every(([key,v])=>{
    if(key==='tuning')return validTuning(v,seconds,true)
    if(key==='plate')return seconds>=playSeconds.plate&&validDigits(v)
    if(key==='district')return isDistrict(v)
    return key==='title'&&typeof v==='string'&&allowedTitle(v,seconds)
  })
}
