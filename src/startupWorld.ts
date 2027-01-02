import {startup,progress} from './startup.ts'
import {World} from './geography.ts'
import {takeSurvey} from './streamSurvey.ts'
import {GroundQueue} from './groundQueue.ts'
import {resumeLater} from './startupWork.ts'
import {loadTown} from './places/towns/load.ts'
import {scenes} from './places/towns/scene.ts'
import {buildingHooks} from './places/registry.ts'
import {plantTown} from './townPlanting.ts'

// Both the starter street and the full renderer use this single preparation.
// takeSurvey snapshots the compressed bytes before the worker takes ownership.
// On mobile cold boot, deferWorker delays spawning GroundWorker until after
// reveal so boot avoids duplicate city.bin decoding and peak worker RAM.
export async function prepareWorld(map:Promise<Uint8Array<ArrayBuffer>>,gentle:boolean,deferWorker=false){
  const groundQueue=new GroundQueue(deferWorker?'deferred':'worker')
  try{
    const bytes=await map
    progress(20)
    const input=takeSurvey(bytes)
    groundQueue.start(bytes)
    if(gentle)await resumeLater()
    const {green2016,...survey}=await input
    if(survey.town){
      await loadTown(survey.town)
      // After the landmarks: an estimated tree must not hide a front or stand in a monument.
      survey.trees=plantTown(survey,[
        ...scenes.map(s=>({p:s.points,margin:s.margin+4})),
        ...survey.buildings.filter(b=>buildingHooks.has(b.id)).map(b=>({p:b.p,margin:20})),
      ])
      groundQueue.plant(survey.trees)
    }
    progress(23)
    const world=gentle?await World.background(survey):new World(survey)
    progress(27)
    // The 2016 survey covers Запоріжжя only. Another town draws plain ground.
    const mask=survey.town?'':green2016??await startup.cover
    if(mask===undefined)throw Error('Missing vegetation mask')
    startup.cover=undefined
    progress(29)
    return {world,green2016:mask,groundQueue}
  }catch(error){
    groundQueue.dispose()
    throw error
  }
}
