import city from './city.js'
export {City} from './city.js'
export default {
  fetch(request,env){
    // Only game sockets are public here. Feedback remains on the site.
    if(new URL(request.url).pathname!=='/'||request.method!=='GET')return new Response(null,{status:404})
    return city.fetch(request,env)
  }
}
