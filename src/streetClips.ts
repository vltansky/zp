import neighbours from '../assets/neighbours.json' with {type:'json'}
import district from '../assets/districts.json' with {type:'json'}
import transit from '../assets/transit.json' with {type:'json'}
import vehicles from '../assets/passing-vehicles.json' with {type:'json'}
import bank from '../assets/street-sounds.json' with {type:'json'}
import {birdDurations,birdRecordings,birdSamples} from './localBirds.ts'
import {clipDuration,samples} from './recordings.ts'
import {resumeLater} from './startupWork.ts'

// Street clips follow the bird clips in the worklet's shared sample table.
const street:string[]=[]
function group(data:string[]){
  return data.map(pcm=>birdDurations.length+street.push(pcm)-1)
}
export const dogVoices=bank.dogs.map(group)
export const chatter=group(bank.voices)
export const carHorns=group(bank.cars),busHorns=group(bank.bus)
const [bus,trolley,tram]=group([vehicles.bus,vehicles.trolley,vehicles.tram])
export const vehicleClips={car:group(vehicles.car),bus,trolley,tram}
export const [busOpen,busClose,tramOpen,tramClose,doorWarning,doorCaution,terminus]=group(transit)
export const districtClips={peck:group(district.peck),wave:group(district.wave),gate:group(district.gate),door:group(district.door)}
export const children=group(neighbours.children)
export const vendors={produce:group(neighbours.produce),clothes:group(neighbours.clothes),all:group(neighbours.all)}
export const cityClips=()=>[...birdSamples(),...street.map(samples)]
export async function cityClipsAsync(){
  const all=[...birdRecordings,...street],out:Float32Array[]=[]
  let sliceStart=performance.now()
  for(const pcm of all){
    out.push(samples(pcm))
    if(performance.now()-sliceStart>=3){
      await resumeLater()
      sliceStart=performance.now()
    }
  }
  return out
}
export const durations=[...birdDurations,...street.map(clipDuration)]
