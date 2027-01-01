import {accountPath,hostedAccounts,saveScope} from './playerSave.ts'
import {countPlay,guestId,referral} from './referral.ts'
import {referralStep} from './referralFunnel.ts'
import {guestSeconds} from './referralRewards.ts'

const receiptKey='zp-guest-receipt'
const sharedKey='zp-invite-shared'
type Point=()=>readonly [number,number]
type Receipt={status:string;ticket?:string;seconds?:number;overlap?:boolean;burst?:boolean;shared?:boolean}
const outcomes=new Set(['duplicate','member','limit','unknown','expired','invalid'])

// One sample per five seconds. Reject stationary input, map jumps and the
// first sample after a pause. No positions or directions leave the game.
export function movementWindow(){
  let last:readonly [number,number]|undefined
  return (x:number,z:number,active:boolean)=>{
    const previous=last
    last=active?[x,z]:undefined
    if(!previous||!active)return false
    const distance=Math.hypot(x-previous[0],z-previous[1])
    return distance>=1&&distance<=500
  }
}

let position:Point|undefined,playing=()=>false
let clock:ReturnType<typeof countPlay>|undefined
function moving(){
  const sample=movementWindow()
  return ()=>{
    const [x,z]=position!()
    return sample(x,z,!document.hidden&&playing())
  }
}

export function sharedInvite(){
  if(!hostedAccounts||!saveScope)return
  // Only a player who shared recently reports movement. A missing overlap
  // is inconclusive, including when the friend uses an old link.
  try{localStorage.setItem(sharedKey,String(Date.now()+day))}catch{return}
  watchInviter(saveScope)
}
const day=86400000
function watchInviter(member:string){
  if(clock||!position)return
  const until=()=>{try{return Number(localStorage.getItem(sharedKey))}catch{return 0}}
  if(!(until()>Date.now()))return
  clock=countPlay(async()=>{
    if(!(until()>Date.now())){clock?.stop();clock=undefined;return}
    await fetch(accountPath+'/invite-motion',{method:'POST',headers:{'X-ZP-Member':member},signal:AbortSignal.timeout(10000)})
  },moving(),()=>60)
}

// Restored game controls may replace the pose reader. Keep a single timer
// for the page, and leave the signed-in timer and VIP usage entirely separate.
export function watchGuest(point:Point,active:()=>boolean){
  if(!hostedAccounts)return
  position=point
  playing=active
  if(saveScope)return watchInviter(saveScope)
  const code=referral(),guest=guestId()
  if(!code||!guest||clock)return
  let ticket:string|undefined,remaining=guestSeconds,finished=false
  try{
    const saved=localStorage.getItem(receiptKey)
    if(saved==='done')return
    ticket=saved??undefined
  }catch{return}
  const finish=(reason:string)=>{
    finished=true
    clock?.stop()
    referralStep('progress',reason)
    try{localStorage.setItem(receiptKey,'done')}catch{/* The server still deduplicates. */}
  }
  const send=async(seconds:number)=>{
    if(finished)return
    if(referral()!==code)return finish('expired')
    try{
      const response=await fetch(accountPath+'/guest',{method:'POST',headers:{'Content-Type':'application/json'},
        keepalive:true,signal:AbortSignal.timeout(10000),body:JSON.stringify({guest,code,ticket,seconds:Math.min(seconds,65)})})
      if(!response.ok)throw Error('Guest play HTTP '+response.status)
      const result:Receipt=await response.json()
      if(result.status==='qualified'){
        referralStep('risk',result.burst?'burst':result.shared?'shared':'single',result.overlap?'overlap':'unobserved')
        return finish('qualified')
      }
      if(result.status==='network_missing'){
        referralStep('progress','network_missing')
        return
      }
      if(outcomes.has(result.status))return finish(result.status)
      if(result.status!=='progress'||!result.ticket||typeof result.seconds!=='number')throw Error('Missing guest receipt')
      if(!ticket)referralStep('progress','started')
      if(remaining===guestSeconds&&result.seconds>0)referralStep('progress','active')
      remaining=guestSeconds-result.seconds
      ticket=result.ticket
      try{localStorage.setItem(receiptKey,ticket)}catch{/* Keep playing in this tab. */}
    }catch(error){
      referralStep('progress','error')
      throw error
    }
  }
  // Bootstrap before adding time. Retry a failed start on the next moving interval.
  const started=send(0).catch(()=>{})
  clock=countPlay(async seconds=>{await started;await send(seconds)},moving(),()=>Math.min(60,remaining))
}
