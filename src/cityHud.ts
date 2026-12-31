import {tr} from './i18n.ts'
import type {Role} from './roleBadge.ts'
import {blockedChat} from './chatFilter.ts'

// A nickname replaces the guest number, unless someone else has the same one.
// One that copies a number is ignored, so nobody can pass for another guest.
export function shownName(id:string,nick='',shared=false){
  const guest=id.replace(/^(?:Гість|Вкладка)/,tr)
  if(!nick||blockedChat(nick)||/^(?:Гість|Guest|Вкладка|Tab) ?\d+$/i.test(nick))return guest
  return shared?nick+' · '+guest:nick
}

// The badge is drawn beside the name, never inside it, so a nickname cannot copy it.
export function markRole(name:HTMLElement,role?:Role){
  if(name.dataset.role===role)return
  if(role)name.dataset.role=role
  else delete name.dataset.role
  if(role)name.dataset.badge=role==='vip'?'VIP':tr('Адмін')
  else delete name.dataset.badge
}

// Ukrainian count of people: 1 гравець, 2 гравці, 5 гравців, 21 гравець.
export function players(n:number){
  const ten=n%10,hundred=n%100
  const word=ten===1&&hundred!==11?tr('гравець'):ten>=2&&ten<=4&&(hundred<12||hundred>14)?tr('гравці'):tr('гравців')
  return n+' '+word
}

export type Link='connecting'|'reconnecting'|'online'|'tabs'|'solo'|'outdated'|'full'|'banned'|'noTabs'
export type Hud={status:string,action:string,tone:'online'|'pending'|'offline',online:boolean,name:string}

// The status names the session, the button names what pressing it does.
export function hud(link:Link,count=0,name=''):Hud{
  const off=(status:string,action=tr('У місто'))=>({status,action,tone:'offline' as const,online:false,name:''})
  switch(link){
  case 'online':return {status:tr('Онлайн · ')+players(count),action:tr('У соло'),tone:'online',online:true,name}
  case 'tabs':return {status:tr('Вкладки · ')+players(count),action:tr('У соло'),tone:count>1?'online':'pending',online:count>1,name}
  case 'connecting':return {status:tr('З’єднання…'),action:tr('У соло'),tone:'pending',online:false,name:''}
  case 'reconnecting':return {status:tr('Відновлення…'),action:tr('У соло'),tone:'pending',online:false,name:''}
  case 'outdated':return off(tr('Оновіть гру'),tr('Повторити'))
  case 'full':return off(tr('Місто зайняте'),tr('Повторити'))
  case 'banned':return off(tr('Вхід призупинено'),tr('Повторити'))
  case 'noTabs':return off(tr('Вкладки недоступні'),tr('Повторити'))
  case 'solo':return off(tr('Соло'))
  }
}

type Member={type:string,name:string,roster?:{name:string}[]}
// Everyone in the room, including this player, keyed for chat order.
export function roster(peers:Map<string,number>,event:Member,self:string){
  if(event.type==='welcome'){
    peers.set(self,0)
    for(const peer of event.roster??[])peers.set(peer.name,0)
  }else if(event.type==='join'&&!peers.has(event.name))peers.set(event.name,0)
  else if(event.type==='leave')return peers.delete(event.name)
  else return false
  return true
}
