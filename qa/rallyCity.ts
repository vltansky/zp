// A real city of the relay with fake sockets and its own clock, for the rally specs.
import type {TestContext} from 'node:test'
import {City} from '../relay/city.js'
import {revision} from '../src/cityWire.ts'
import {centre} from '../src/rally/drift.ts'
import type {Kind,Rally} from '../src/rally/plan.ts'

type Wire={type:string,name?:string,resume?:string,until?:number,rally?:true,rallyState?:Rally}&Partial<Rally>
export class Socket{
  got:Wire[]=[]
  closed?:[number,string]
  seq=0
  listeners=new Map<string,(e:unknown)=>void>()
  accept(){}
  send(raw:string){if(raw!=='pong')this.got.push(JSON.parse(raw))}
  close(code:number,reason:string){this.closed??=[code,reason]}
  addEventListener(type:string,run:(e:unknown)=>void){this.listeners.set(type,run)}
  say(event:object){this.listeners.get('message')!({data:JSON.stringify(event)})}
  gone(){this.listeners.get('close')!({})}
  last(type:string){return this.got.findLast(e=>e.type===type)}
  count(type:string){return this.got.filter(e=>e.type===type).length}
  get welcome(){return this.got[0]}
  get name(){return this.welcome.name!}
}
const epoch=Date.UTC(2027,5,1)
export function setup(t:TestContext){
  let now=epoch,ips=0
  t.mock.method(Date,'now',()=>now)
  const city=new City(null as never,{CHAT:'off'} as never)
  t.after(()=>clearInterval(city.timer))
  return {
    city,
    get now(){return now},
    // No flush when the last player has disconnected and the timer has stopped.
    idle(ms:number){now+=ms},
    join(extra='&rally=1',ip=`10.0.0.${++ips}`){
      const real=globalThis.Response
      let socket!:Socket
      Object.assign(globalThis,{WebSocketPair:class{0=new Socket();1=socket=new Socket()},Response:class{}})
      try{city.fetch({url:`https://relay/?stream=1&v=${revision}${extra}`,headers:{get:()=>ip}} as unknown as Request)}
      finally{globalThis.Response=real;Reflect.deleteProperty(globalThis,'WebSocketPair')}
      clearInterval(city.timer)
      return socket
    },
    // The relay's own timer, 25 ms at a time. `each` runs every 50 ms, as a game sends poses.
    run(ms:number,each?:()=>void){
      for(const end=now+ms;now<end;){
        now+=25
        if(each&&now%50===0)each()
        city.flush()
        // Silence is another rule's business.
        for(const p of city.peers.values())p.last=now
      }
    },
  }
}
export const ask=(s:Socket,act:string,kind:Kind='drift')=>s.say({type:'rally-request',kind,act})
export const park=(s:Socket,x=centre[0],z=centre[1],more={})=>s.say({type:'pose',seq:++s.seq,x,y:40,z,yaw:0,model:0,jump:true,...more})
