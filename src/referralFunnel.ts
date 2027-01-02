import {telemetry} from './telemetry.ts'

type Step='progress'|'risk'|'share'|'landing'|'open'|'session'|'guest'|'start'|'return'|'fail'|'profile'|'initialize'|'credit'|'play'
export function referralStep(step:Step,reason:string,way=''){
  telemetry?.account(`ref_${step}`,way,reason)
}

// Compare locally across the redirect. Never use the snapshot to assign credit
// or send it to analytics. Abandoned attempts stop matching after one hour.
const key='zp-ref-login'
export function markLogin(code:string|undefined,now=Date.now()){
  try{
    sessionStorage.setItem(key,(code??'')+':'+now)
  }catch{/* A callback without a marker is inconclusive. */}
}

export function loginRetention(code:string|undefined,now=Date.now()){
  try{
    const [before,at]=(sessionStorage.getItem(key)??'').split(':')
    sessionStorage.removeItem(key)
    const age=now-Number(at)
    if(age>=0&&age<3600000){
      if(!before)return code?'added':'none'
      return !code?'lost':code===before?'retained':'changed'
    }
  }catch{/* A new tab or blocked storage cannot prove loss. */}
  return code?'unmatched':'unknown'
}

// Old sites may return an empty response until the paired deployment finishes.
const outcomes=new Set(['credited','existing','duplicate','unknown','self','invalid','disabled','failed'])
export function creditResult(value:unknown){
  return typeof value==='string'&&outcomes.has(value)?value:'unconfirmed'
}
