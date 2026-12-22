import bank from '../assets/street-sounds.json' with {type:'json'}
import {birdDurations,birdSamples} from './localBirds.ts'
import {clipDuration,samples} from './recordings.ts'

// Street clips follow the bird clips in the worklet's shared sample table.
const street:string[]=[]
function group(data:string[]){
  return data.map(pcm=>birdDurations.length+street.push(pcm)-1)
}
export const dogVoices=bank.dogs.map(group)
export const chatter=group(bank.voices)
export const carHorns=group(bank.cars),busHorns=group(bank.bus)
export const cityClips=()=>[...birdSamples(),...street.map(samples)]
export const durations=[...birdDurations,...street.map(clipDuration)]
