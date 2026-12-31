import city from './city.js'
import {spawnPath} from '../src/spawnStreets.ts'
import {historyPath} from './history.js'
export {City,ChatHistory,CityMemory} from './city.js'
export default {
  fetch(request,env){
    // Only game sockets and the choice of a spawn are public here. Chat history
    // needs the owner's token. Feedback remains on the site.
    if(!['/','/'+spawnPath,historyPath].includes(new URL(request.url).pathname)||request.method!=='GET')return new Response(null,{status:404})
    return city.fetch(request,env)
  }
}
