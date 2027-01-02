import type {MyChange} from './myChanges.ts'
import type {CarLook} from './carLook.ts'
import type {Visit} from './lastVisit.ts'
import type {SpawnChoice} from './spawnChoice.ts'
import type {Home} from './homeSave.ts'
import {accountsEnabled,hostedAccounts,saveScope} from './playerSave.ts'
import {retainGameData} from './installPrompt.ts'
import {watchGuest} from './guestReferral.ts'
import {referral} from './referral.ts'
import {markLogin,referralStep} from './referralFunnel.ts'
import {telemetry} from './telemetry.ts'

export type AccountEntry='menu'|'album'|'connect'|'delete'|'vip'
export type AccountProfile={nickname:string;car:string;avatar?:string;title?:string;home?:Home|null;spawn?:SpawnChoice|null;last?:Visit;changes?:MyChange[];look?:CarLook}
export const accountEntryKey='zp-account-entry'
export const pendingProfileKey='zp-account-pending-profile'
export const googleLoginKey='zp-google-login'
export function rememberProvider(provider?:string){
  if(provider==='google')sessionStorage.setItem(googleLoginKey,'1')
  else sessionStorage.removeItem(googleLoginKey)
}
export const wixReturnTo='/zp/?account=connected'
export const wixSocialUrl=(provider:'google'|'facebook')=>'/api/auth/login?'+new URLSearchParams({idp:provider,returnToUrl:wixReturnTo})

let currentProfile=():AccountProfile=>({nickname:'',car:''})

export function loginOffer(surface:'arrival'|'lobby'){
  if(hostedAccounts&&referral())referralStep('guest','shown',surface)
}

export function startLogin(way:string){
  const code=referral()
  if(telemetry)markLogin(code)
  if(code)referralStep('start','present',way)
  telemetry?.account('start',way)
}

export function prepareHostedSignIn(entry:AccountEntry,provider?:string){
  const current=currentProfile()
  try{
    sessionStorage.setItem(accountEntryKey,entry)
    if(hostedAccounts)sessionStorage.setItem(pendingProfileKey,JSON.stringify(current))
  }catch{/* Storage may be unavailable; sign-in still proceeds. */}
  if(provider!==undefined){
    const way=provider==='google'||provider==='facebook'?provider:'wix'
    try{sessionStorage.setItem('zp-account-way',way)}catch{/* The return then counts as wix. */}
    startLogin(way)
  }
  return current
}

export let applyNickname:(name:string,refused?:boolean)=>void=()=>{}
export let mountProfileSpawn:((root:HTMLElement)=>void)|undefined
// The lobby has no active play. Controls install the live pause check.
export let playing=()=>false
let resumed=false
let ready:((message:string)=>void)|undefined
// The start lobby calls this first, then the game takes the same account over.
export function configurePlayerAccount(read:()=>AccountProfile,onReady?:(message:string)=>void,setNick?:(name:string,refused?:boolean)=>void,spawn?:typeof mountProfileSpawn,active?:()=>boolean,point?:()=>readonly [number,number]){
  if(active)playing=active
  if(point&&active){
    watchGuest(point,active)
    // Firefox would ask the player. The other browsers decide by themselves.
    if(!/Firefox/.test(navigator.userAgent))void retainGameData()
  }
  mountProfileSpawn=spawn
  if(setNick)applyNickname=setNick
  if(!accountsEnabled)return
  currentProfile=read
  ready=onReady
  if(resumed)return
  resumed=true
  const state=new URLSearchParams(location.search).get('account')
  if(hostedAccounts||saveScope||state==='connected'||state==='ready'||state==='error'){
    void import('./playerAccount.ts').then(account=>account.resume(()=>currentProfile(),state,message=>ready?.(message))).catch(console.error)
  }
}

export function openPlayerAccount(entry:AccountEntry){
  if(!accountsEnabled)return
  void import('./playerAccount.ts').then(account=>account.open(entry,currentProfile)).catch(console.error)
}
