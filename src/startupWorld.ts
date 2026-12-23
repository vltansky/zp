import {startup} from './startup.ts'
import {World} from './geography.ts'
import {takeSurvey} from './streamSurvey.ts'
import {GroundQueue} from './groundQueue.ts'
import {resumeLater} from './startupWork.ts'

// Both the starter street and the full renderer use this single preparation.
// takeSurvey snapshots the compressed bytes before the worker takes ownership.
export async function prepareWorld(map:Promise<Uint8Array<ArrayBuffer>>,gentle:boolean){
  const groundQueue=new GroundQueue()
  try{
    const bytes=await map
    const input=takeSurvey(bytes)
    groundQueue.start(bytes)
    if(gentle)await resumeLater()
    const {green2016,...survey}=await input
    const world=gentle?await World.background(survey):new World(survey)
    const mask=green2016??await startup.cover
    if(!mask)throw Error('Missing vegetation mask')
    startup.cover=undefined
    return {world,green2016:mask,groundQueue}
  }catch(error){
    groundQueue.dispose()
    throw error
  }
}
