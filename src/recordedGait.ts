import {Object3D,Quaternion,Vector3} from 'three'
import takes from '../data/recordedGait.json' with {type:'json'}

// How recorded people carry the trunk and the arms while they walk and wait:
// a different person in each gait and each way of waiting. The feet and the
// height of the hips stay with stride.ts, or the shoes would slide.
// Made by data/recorded_gait.mjs, relative to the mean of each recording.
export type Carriage={hips:Vector3;chest:Vector3;head:Vector3;
  // Upper arm and forearm directions of the left and the right side.
  arms:Record<1|-1,{upper:Vector3;fore:Vector3}>;sway:Vector3}
const walks=takes.walks as Record<string,number[][]>,waits=takes.waits as Record<string,number[][]>

function read(name:string,phase:number){
  const swing=walks[name]
  if(swing)return swing.map(w=>{
    let v=0
    for(let h=0;h<w.length/2;h++){const a=2*Math.PI*(h+1)*phase;v+=w[2*h]*Math.cos(a)+w[2*h+1]*Math.sin(a)}
    return v
  })
  const rows=waits[name]
  if(!rows)return
  const t=phase*rows.length,i=Math.floor(t),u=t-i,row=(k:number)=>rows[(i+k+rows.length)%rows.length]
  const [a,b,c,d]=[row(-1),row(0),row(1),row(2)]
  return b.map((y,j)=>y+.5*u*(c[j]-a[j]+u*(2*a[j]-5*y+4*c[j]-d[j]+u*(3*(y-c[j])+d[j]-a[j]))))
}
export function carriage(name:string,phase:number,weight=1):Carriage|undefined{
  const row=weight>0&&read(name,phase)
  if(!row)return
  const v=(i:number)=>new Vector3(row[i]??0,row[i+1]??0,row[i+2]??0).multiplyScalar(weight)
  const arms={1:{upper:v(9),fore:v(12)},[-1]:{upper:v(15),fore:v(18)}} as Carriage['arms']
  return {hips:v(0),chest:v(3),head:v(6),arms,sway:v(21)}
}

const turn=(v:Vector3)=>{const a=v.length();return new Quaternion().setFromAxisAngle(a?v.clone().divideScalar(a):v,a)}
// Each part turns as recorded against the ground. The spine shares the turn
// between the hips and the chest, the neck the one between the chest and the head.
export function carry({hips,chest,head}:Carriage,bone:(name:string)=>Object3D,rotate:(o:Object3D,q:Quaternion)=>void){
  rotate(bone('pelvis'),turn(hips))
  const torso=chest.clone().sub(hips)
  for(const [name,share] of [['spine_01',.3],['spine_02',.4],['spine_03',.3]] as const)rotate(bone(name),turn(torso.clone().multiplyScalar(share)))
  const gaze=head.clone().sub(chest)
  for(const name of ['neck_01','head'])rotate(bone(name),turn(gaze.clone().multiplyScalar(.5)))
}
