import city from './city.js'
import {spawnPath} from '../src/spawnStreets.ts'
export {City} from './city.js'
export default {
  fetch(request,env){
    // Only game sockets and the choice of a spawn are public here. Feedback remains on the site.
    if(!['/','/'+spawnPath].includes(new URL(request.url).pathname)||request.method!=='GET')return new Response(null,{status:404})
    return city.fetch(request,env)
  }
}
