import {gunzipSync,gzipSync} from 'node:zlib'
import {World} from './src/geography.ts'
import {finish} from './src/startupWork.ts'
import {institutions} from './src/institutionPlan.ts'
import {cityPayload} from './cityPayload.mjs'

// Compute once per production snapshot instead of once per JS realm.
// Work on a separate parse so no plan mutation leaks into the raw survey.
export function indexedPayload(payload=cityPayload()){
  const raw=gunzipSync(Buffer.from(payload,'base64')).toString()
  const tracks=[],hosts=[]
  const {city,campus}=finish(World.prepare(JSON.parse(raw),tracks))
  city.buildings.forEach((building,i)=>{
    const institution=institutions.get(building)
    if(!institution)return
    const {campus:site,...info}=institution
    hosts.push([i,site?city.campuses.indexOf(site):-1,info])
  })
  const surveyIndex=JSON.stringify({tracks,hosts,campus})
  return gzipSync(raw.slice(0,-1)+',"surveyIndex":'+surveyIndex+'}',{level:9}).toString('base64')
}
