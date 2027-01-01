import city from './city.js'
import {citiesPath} from '../src/cityWire.ts'
import {spawnPath} from '../src/spawnStreets.ts'
import {historyPath} from './history.js'
import {path as telemetryPath} from '../src/telemetryWire.ts'
import {telemetry} from './telemetry.js'
export {City,ChatHistory,CityMemory} from './city.js'
export default {
  fetch(request,env){
    if(new URL(request.url).pathname===telemetryPath)return telemetry(request,env)
    // Besides statistics, only game sockets, the choice of a spawn and the player
    // counts are public here. Chat history needs the owner's token. Feedback remains on the site.
    const {pathname}=new URL(request.url)
    // Moderation by the owner uses POST /mod and GET /mod/online, both with the owner's token.
    if(pathname==='/mod'||pathname==='/mod/online'||pathname==='/mod/meetups')return city.fetch(request,env)
    if(!['/','/'+spawnPath,'/'+citiesPath,historyPath].includes(pathname)||request.method!=='GET')return new Response(null,{status:404})
    return city.fetch(request,env)
  }
}
