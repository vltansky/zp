import {drivenBy,vipCar} from './carChoice.ts'
import {hostedAccounts} from './playerSave.ts'
import {tr} from './i18n.ts'
import {own,readBadge} from './roleBadge.ts'

// Anyone may look at the VIP cars, only a member with a pass may take one. The
// relay checks the same pass, so for others a changed client drives a 968.
export const vipOpen=()=>!!readBadge(own.badge)
export const locked=(index:number)=>vipCar(index)&&!vipOpen()
// The account answers after the menu is drawn, so locks are drawn again then.
export const watchVip=(draw:()=>void,signal?:AbortSignal)=>window.addEventListener('zp-badge',draw,{signal})
// Kept apart from transport.ts: the start screen must not pull in the texts of the chooser.
export const vipNote=()=>hostedAccounts?tr('VIP · запросіть 10 друзів'):tr('Лише для VIP')
export const driveNote=(index:number)=>({rear:tr('Задній привід'),front:tr('Передній привід'),all:tr('Повний привід')})[drivenBy(index)]
