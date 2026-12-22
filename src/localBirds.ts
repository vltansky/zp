import gull from '../assets/gull.json' with {type:'json'}
import swift from '../assets/swift.json' with {type:'json'}
import {samples,recordingRate} from './recordings.ts'
import {shoreline} from './shoreline.ts'
import type {Area,Point} from './types.ts'

// Both species appear in the Khortytsia reserve inventory. The recordings
// and the estimated summer calling windows are documented in audio-CREDITS.
export const birdSamples=()=>[...gull,...swift].map(samples)
export const birdRate=recordingRate
const birdActive=(hour:number,rain:boolean)=>!rain&&hour>=5&&hour<21

// The three large Dnipro polygons include the two arms around Khortytsia.
// Test actual water, excluding island holes, small ponds and fountains.
export function birdHabitat(areas:readonly Area[]){
  const river=areas.filter(a=>a.type==='water'&&Math.abs(a.p.reduce((sum,[x,z],i)=>{
    const [u,v]=a.p[(i+1)%a.p.length]
    return sum+x*v-z*u
  },0))>2e6).map(shoreline)
  return (x:number,z:number,items:readonly {type:string;p:readonly number[]}[],hour:number,rain:boolean,random:()=>number)=>{
    if(!birdActive(hour,rain))return
    const angle=random()*2*Math.PI
    for(const radius of [12,35,65])for(let i=0;i<8;i++){
      const a=angle+i*Math.PI/4
      const p:Point=[x+radius*Math.cos(a),z+radius*Math.sin(a)]
      if(river.some(hit=>hit(...p)))return {p,clip:Math.floor(random()*2)}
    }
    // Swifts nest in buildings and feed over courtyards, especially at dusk.
    if(hour>=7&&hour<18&&random()>.45)return
    const flats=items.filter(s=>s.type==='flat'&&Math.hypot(s.p[0]-x,s.p[1]-z)<38)
    if(!flats.length)return
    const {p}=flats[Math.floor(random()*flats.length)]
    return {p:[p[0],p[1]] as Point,clip:2+Math.floor(random()*2)}
  }
}
