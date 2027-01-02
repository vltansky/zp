import {own} from '../../roleBadge.ts'
import {telemetry} from '../../telemetry.ts'
import type {Track} from './course.ts'
import type {Layout} from './gold.ts'

export interface Game{
  id:string;design:Layout|Track;author:string;mine:boolean;players:number;likes:number;runs:number
  vote:number|null;official:boolean;eligible:boolean
}
interface Reply{games:Game[];game:Game;key:string;admin:boolean;existing?:boolean}
const local=['127.0.0.1','localhost'].includes(location.hostname)
const url=local?'http://127.0.0.1:8796/games':'https://zp-creator.vl-tansky.workers.dev/games'
const storage='zp-gold-identity'
export async function api(op:string,body:object={}):Promise<Reply>{
  try{
    let player=localStorage.getItem(storage)
    if(!player){player=crypto.randomUUID();localStorage.setItem(storage,player)}
    const res=await fetch(url,{method:'POST',headers:{'Content-Type':'application/json'},signal:AbortSignal.timeout(8000),
      body:JSON.stringify({...body,op,player,races:true,badge:!local&&own.badge.startsWith('admin.')?own.badge:undefined})})
    const result=await res.json()
    if(!res.ok)throw Error(result.error||String(res.status))
    return result
  }catch(error){
    telemetry?.used('gold-error',op)
    throw error
  }
}
