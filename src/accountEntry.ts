import {accountsEnabled,hostedAccounts,saveScope} from './playerSave.ts'

export type AccountEntry='menu'|'album'|'connect'
export type AccountProfile={nickname:string;car:string}
let currentProfile=():AccountProfile=>({nickname:'',car:''})

export function configurePlayerAccount(read:()=>AccountProfile){
  if(!accountsEnabled)return
  currentProfile=read
  const state=new URLSearchParams(location.search).get('account')
  if(hostedAccounts||saveScope||state==='connected'||state==='ready'||state==='error'){
    void import('./playerAccount.ts').then(account=>account.resume(read,state)).catch(console.error)
  }
}

export function openPlayerAccount(entry:AccountEntry){
  if(!accountsEnabled)return
  void import('./playerAccount.ts').then(account=>account.open(entry,currentProfile)).catch(console.error)
}
