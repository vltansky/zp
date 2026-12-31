import city from './city.js'
import {spawnPath} from '../src/spawnStreets.ts'
import {onlinePath} from '../src/onlineCount.ts'
import {historyPath} from './history.js'
export {City,ChatHistory,CityMemory} from './city.js'
export default {
  fetch(request,env){
    // Only game sockets, the choice of a spawn and the player count are public here. Chat history
    // needs the owner's token. Feedback remains on the site.
    if(!['/','/'+spawnPath,'/'+onlinePath,historyPath].includes(new URL(request.url).pathname)||request.method!=='GET')return new Response(null,{status:404})
    return city.fetch(request,env)
  }
}
