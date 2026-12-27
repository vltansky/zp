// Threshold in equivalent m/s for a unit car, mass fraction, repair delay in seconds.
const rules={
  sign:[7,.105,180],bin:[1.6,.08,45],board:[1,.045,45],bench:[5,.24,300],
  fence:[8,.27,300],hedge:[.6,.02,45],tree:[11,.32,300],lamp:[17,.46,600]
} as const
export type Kind=keyof typeof rules
export type Site={kind:Kind,x:number,z:number}
export type Strike=Site&{type:'strike',angle:number,power:number}
export type Repair={type:'repair',key:string}
export const resistance=(kind:Kind)=>rules[kind][1]
export function mode(kind:Kind,power:number){
  if(power<rules[kind][0])return kind==='sign'&&power>=3?'bend':'shake'
  if(kind==='bin'||kind==='board'||kind==='sign'&&power>=16)return 'fly'
  return 'fall'
}
// Centimetres survive page reconstruction and the wire round trip. Source ids
// alone can name both signs at opposite sides of the same crossing.
export const damageKey=({kind,x,z}:Site)=>kind+'/'+Math.round(x*100)+'/'+Math.round(z*100)
export function repairs(site:Site,age:number,players:Iterable<{x:number,z:number}>){
  if(age<rules[site.kind][2]*1000)return false
  for(const p of players)if(Math.hypot(p.x-site.x,p.z-site.z)<95)return false
  return true
}
export function readStrike(input:unknown):Strike|undefined{
  if(!input||typeof input!=='object')return
  const {type,kind,x,z,angle,power}=input as Strike
  if(type==='strike'&&typeof kind==='string'&&Object.hasOwn(rules,kind)&&
    [x,z,angle,power].every(Number.isFinite)&&Math.abs(x)<50000&&Math.abs(z)<50000&&
    Math.abs(angle)<=Math.PI&&power>0&&power<=100)return {type,kind,x,z,angle,power}
}
