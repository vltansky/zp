import {distance,inside,nearest,type World} from './geography.ts'
import {paved} from './groundGrid.ts'
import {onPaving,pavement} from './pavement.ts'
import {finishFor,looseRoad} from './roadFinish.ts'
import {winter} from './season.ts'
import {strides} from './stride.ts'
import type {Road} from './types.ts'

// Integrate resolved travel, not keypresses. Starting half a stride in
// gives the first foot time to land after a pause or change of mode.
export function cadence(){
  let phase=.5
  return (metres:number,dt:number,tread?:number)=>{
    if(dt<=0||metres<=dt*.13){phase=.5;return false}
    phase+=metres/(tread??(metres>dt*2.65?1.23:strides[0].length/2))
    if(phase<1)return false
    phase%=1
    return true
  }
}

export function roadStep(r:Road){
  if(r.type==='steps')return 'stair'
  if(r.surface==='metal')return 'metal'
  const finish=finishFor(r)
  if(finish==='gravel')return 'gravel'
  if(looseRoad(r))return 'soil'
  return finish==='asphalt'||finish==='authored'?'asphalt':'stone'
}

export function stepSurface(w:World,x:number,z:number){
  const {edge,d}=w.street(x,z)
  if(winter){
    if(edge&&d<=edge.r.w/2)return roadStep(edge.r)==='asphalt'?'slush':'packed'
    return paved(x,z)||onPaving(pavement(w,w.near(x,z)).walks,x,z)?'packed':'snow'
  }
  if(edge&&d<=edge.r.w/2)return roadStep(edge.r)
  const cell=w.near(x,z)
  if(paved(x,z)||onPaving(pavement(w,cell).walks,x,z)||
    cell.walks.some(a=>a.to&&distance([x,z],nearest(x,z,a.p,a.to))<.82)||
    cell.areas.some(a=>a.use&&inside(x,z,a.p)&&!a.holes?.some(h=>inside(x,z,h))))return 'stone'
  return 'grass'
}

// Centre frequency, peak gain and decay of the scuff following heel impact.
// These are synthesized impressions, not recordings of particular sites.
export const scuff={
  grass:[2800,.038,.18],soil:[790,.058,.14],gravel:[3600,.071,.15],
  stone:[1650,.084,.093],snow:[2350,.062,.17],packed:[2950,.054,.1],slush:[1080,.076,.145],stair:[1120,.106,.15],metal:[3100,.085,.13],asphalt:[930,.085,.11]
} as const
