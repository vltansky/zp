import {selectRadio} from './radio.mjs'
import assert from 'node:assert/strict'

const finite=Number.isFinite
const vector=(a,n)=>Array.isArray(a)&&a.length===n&&a.every(finite)
function fields(obj,allowed){
  for(const k of Object.keys(obj))assert(allowed.includes(k),'Unknown field: '+k)
}

// Quantize once, before sampling paths, computing dissolves or enforcing a duration cap.
export function compile(input,city){
  fields(input,['width','height','fps','season','maxSeconds','shots','radio'])
  const {width=1600,height=900,fps=24,season='winter',maxSeconds,shots}=input
  for(const n of [width,height])assert(Number.isInteger(n)&&n>=64&&n%2===0,'Use even dimensions >=64 for H.264')
  assert(Number.isInteger(fps)&&fps>=10&&fps<=60,'Use 10–60 fps (simulation steps are capped at 100 ms)')
  assert(['winter','summer'].includes(season),'Invalid season')
  assert(Array.isArray(shots)&&shots.length,'Expected shots')
  const places=new Map(city.places.map(p=>[p.id,p]))
  const [west,north,east,south]=city.bounds
  const inside=([x,z])=>x>=west&&x<=east&&z>=north&&z<=south
  const names=new Set()
  let total=0,available=0
  const timeline=shots.map(s=>{
    fields(s,['id','seconds','place','anchor','keys','weather','hour','fade','linear','absolute','traffic','native','data'])
    const {id,seconds,place,weather='Clear',hour=12,fade=0,keys=[],linear=false,absolute=false,native=false,traffic=true}=s
    assert(typeof id==='string'&&/^[a-z0-9][a-z0-9_-]*$/i.test(id)&&!names.has(id),'Invalid or duplicate shot '+id)
    names.add(id)
    const stop=places.get(place)
    assert(place===undefined||stop,'Unknown place '+place)
    assert(finite(hour)&&hour>=0&&hour<24&&['Clear','Overcast','Mist','Rain','Storm'].includes(weather),id+' light/weather')
    assert([linear,absolute,native,traffic].every(v=>typeof v==='boolean'),id+' flags')
    const count=Math.round(seconds*fps),overlap=Math.round(fade*fps)
    assert(finite(seconds)&&Number.isSafeInteger(count)&&count>=1,id+' duration')
    assert(finite(fade)&&fade>=0&&(!fade||overlap>0)&&overlap<count&&(!overlap||overlap<available),id+' invalid dissolve')
    available=count-overlap
    assert(Array.isArray(keys)&&(keys.length||native||stop),id+' needs keys or a named place')
    const path=keys.length||native?keys:[{eye:[stop.p[0],1.7,stop.p[1]],aim:[stop.target[0],1.7,stop.target[1]]}]
    const drive=path[0]?.car!==undefined
    for(const k of path){
      fields(k,['eye','aim','fov','car','roll'])
      assert(vector(k.eye,3)&&inside([k.eye[0],k.eye[2]])&&vector(k.aim,3)&&k.eye.some((v,j)=>v!==k.aim[j]),id+' eye/aim')
      assert(finite(k.fov??52)&&(k.fov??52)>0&&(k.fov??52)<180&&finite(k.roll??0),id+' lens')
      assert(drive?vector(k.car,3)&&inside(k.car):k.car===undefined,id+' car requires [x,z,yaw] at every key')
    }
    const anchor=s.anchor??stop?.p??(path.length?[path[0].eye[0],path[0].eye[2]]:null)
    assert(vector(anchor,2)&&inside(anchor),id+' anchor outside city')
    const start=total-overlap
    total=start+count
    return {...s,anchor,path,hour,weather,drive,linear,absolute,native,traffic,start,count,overlap}
  })
  if(maxSeconds!==undefined)assert(finite(maxSeconds)&&total/fps<=maxSeconds,'Duration exceeds maxSeconds')
  return {width,height,fps,season,total,timeline,radio:selectRadio(input.radio)}
}

// Keys share equal intervals. Ease only the ends of the full trip to avoid stopping at every key.
export function sample(shot,t){
  const {path,linear}=shot
  if(!path.length)return {}
  const u=(linear?t:t*t*(3-2*t))*(path.length-1)
  const i=Math.floor(u),a=path[i],b=path[i+1]??a
  const mix=(x,y)=>x+(y-x)*(u-i)
  const vec=(x,y)=>x.map((v,j)=>mix(v,y[j]))
  const car=a.car&&vec(a.car,b.car)
  if(car){
    const d=b.car[2]-a.car[2]
    car[2]=a.car[2]+Math.atan2(Math.sin(d),Math.cos(d))*(u-i)
  }
  return {eye:vec(a.eye,b.eye),aim:vec(a.aim,b.aim),fov:mix(a.fov??52,b.fov??52),roll:mix(a.roll??0,b.roll??0),car}
}
