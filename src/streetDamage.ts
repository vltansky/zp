// Threshold in equivalent m/s for a unit car, mass fraction, repair delay in seconds.
const rules={
  sign:[7,.105,180],bin:[1.6,.08,120],board:[1,.045,120],bench:[5,.24,300],
  fence:[8,.27,300],hedge:[.6,.02,120],tree:[11,.32,300],lamp:[17,.46,600],
  billboard:[19,.81,900],shelter:[10,1,720],signal:[13,1,600],branch:[14,1,600],
  table:[5,.22,240],stall:[8,.34,600],kiosk:[9,1,720],window:[10,1,600],gate:[18,1,900]
} as const
export type Kind=keyof typeof rules
export type Site={kind:Kind,x:number,z:number}
export type Strike=Site&{type:'strike',angle:number,power:number,via?:string,work?:'up'|'folded'}
export type Repair={type:'repair',key:string}
export const resistance=(kind:Kind)=>rules[kind][1]
export function mode(kind:Kind,power:number){
  if(kind==='billboard'&&power>=10&&power<19||kind==='window'&&power>=4&&power<10||
     kind==='gate'&&power>=8&&power<18)return 'bend'
  if(power<rules[kind][0])return kind==='sign'&&power>=3?'bend':'shake'
  if(kind==='bin'||kind==='board'||kind==='sign'&&power>=16)return 'fly'
  if(kind==='branch'||kind==='kiosk'||kind==='gate'||kind==='window'||kind==='shelter')return 'break'
  return 'fall'
}
// Centimetres survive page reconstruction and the wire round trip. Source ids
// alone can name both signs at opposite sides of the same crossing.
export const damageKey=({kind,x,z}:Site)=>kind+'/'+Math.round(x*100)+'/'+Math.round(z*100)
export function repairs(site:Site,age:number,players:Iterable<{x:number,z:number}>,stage=false){
  if(age<(stage?300:rules[site.kind][2])*1000)return false
  for(const p of players)if(Math.hypot(p.x-site.x,p.z-site.z)<95)return false
  return true
}
// A broken display spends the second half of its recovery behind a
// temporary work platform. A second collision never extends the timer.
export function needsWork(hit:Strike){
  return hit.kind==='window'&&!hit.work&&mode(hit.kind,hit.power)==='break'
}
export function accepts(old:Strike|undefined,hit:Strike){
  if(!old)return true
  if(hit.work==='up')return needsWork(old)
  if(hit.work==='folded')return old.work==='up'&&hit.power>=10
  return !old.work&&old.power<hit.power
}
export function readStrike(input:unknown):Strike|undefined{
  if(!input||typeof input!=='object')return
  const {type,kind,x,z,angle,power,via,work}=input as Strike
  if(work!==undefined&&(kind!=='window'||work!=='up'&&work!=='folded'))return
  if(via!==undefined&&(typeof via!=='string'||via.length>48))return
  if(type==='strike'&&typeof kind==='string'&&Object.hasOwn(rules,kind)&&
    [x,z,angle,power].every(Number.isFinite)&&Math.abs(x)<50000&&Math.abs(z)<50000&&
    Math.abs(angle)<=Math.PI&&power>0&&power<=100)return {type,kind,x,z,angle,power,...via!==undefined&&{via},...work&&{work}}
}

// One secondary impact in the swept path. Both peers and the relay enforce
// the same reach, direction and energy loss. Secondary hits cannot propagate.
export function reach(hit:Strike){
  if(hit.via||mode(hit.kind,hit.power)!=='fall')return 0
  return hit.kind==='lamp'?8:hit.kind==='billboard'?6.3:hit.kind==='signal'?6:hit.kind==='tree'?4:0
}
export function contactDistance(hit:Strike,site:Site){
  const length=reach(hit)
  if(!length)return Infinity
  const x=site.x-hit.x,z=site.z-hit.z,s=Math.sin(hit.angle),c=Math.cos(hit.angle)
  const along=x*s-z*c,side=Math.abs(x*c+z*s)
  const width=site.kind==='shelter'||site.kind==='kiosk'?1.8:site.kind==='stall'?1.1:.4
  if(along<.55||along>length+width||side>width+(hit.kind==='billboard'?1.3:.23))return Infinity
  return along
}
export function secondary(hit:Strike,site:Site):Strike{
  return {type:'strike',kind:site.kind,x:site.x,z:site.z,angle:hit.angle,power:Math.min(16,hit.power*.57),via:damageKey(hit)}
}
