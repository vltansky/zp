import gull from '../assets/gull.json' with {type:'json'}
import sparrow from '../assets/sparrow.json' with {type:'json'}
import {decodeCrowns} from './treeSurvey.ts'
import {key,size} from './grid.ts'
import type {World} from './geography.ts'
import swift from '../assets/swift.json' with {type:'json'}
import {samples,recordingRate,clipDuration} from './recordings.ts'
import {shoreline} from './shoreline.ts'
import type {Area,Point} from './types.ts'

// All three species appear in the Khortytsia reserve inventory. The recordings
// and the estimated summer calling windows are documented in audio-CREDITS.
const recordings=[...gull,...swift,...sparrow]
export const birdRecordings:readonly string[]=recordings
export const birdSamples=()=>recordings.map(samples)
export const birdDurations=recordings.map(clipDuration)
export const birdRate=recordingRate
export const firstSparrow=gull.length+swift.length
// Flocks that have just left the ground (src/birds.ts), for the clap of their
// wings. The sound can be off for minutes, so only the latest few are kept.
export const takeoffs:{x:number;z:number;count:number}[]=[]
export const birdActive=(hour:number,rain:boolean)=>!rain&&hour>=5&&hour<21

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

// Scan only when a call is due. Most street and park trees live in the
// canopy survey, separate from individually mapped trees and planted rows.
export function sparrowCalls(world:World){
  let last=-1
  return (x:number,z:number,items:readonly {type:string;p:readonly number[]}[],hour:number,rain:boolean,random:()=>number,replyTo?:Point)=>{
    if(!birdActive(hour,rain))return
    let perch:Point|undefined,best=Infinity
    const consider=(u:number,v:number)=>{
      if(replyTo&&Math.hypot(u-replyTo[0],v-replyTo[1])<5)return
      const distance=Math.hypot(u-x,v-z)
      if(distance>70||distance>=best)return
      const score=distance+random()*15
      if(score<best){best=score;perch=[u,v]}
    }
    for(const item of items)if(item.type==='tree')consider(item.p[0],item.p[1])
    for(let i=Math.floor((x-70)/size);i<=Math.floor((x+70)/size);i++){
      for(let j=Math.floor((z-70)/size);j<=Math.floor((z+70)/size);j++){
        const page=world.cells.get(key(i,j))?.crowns
        if(page)for(const [u,v] of decodeCrowns(i,j,page))consider(u,v)
      }
    }
    if(!perch)return
    let index=Math.floor(random()*(sparrow.length-(last<0?0:1)))
    if(last>=0&&index>=last)index++
    last=index
    return {p:perch,clip:firstSparrow+index}
  }
}
