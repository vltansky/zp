import {tr} from '../i18n.ts'
import type {PageMode} from '../modes/page.ts'
import {mirror,type Mirror} from './mirror.ts'
import {arena} from './rules.ts'
import {seats,watchReach} from './wire.ts'

/** Paintball for the page. */
export const paintball:PageMode<Mirror>={
  id:'paintball',seats,ground:arena,reach:watchReach,mirror,
  words:{title:()=>tr('Пейнтбол'),call:()=>tr('Покликати всіх на пейнтбол　›'),sign:()=>tr('Записатися на пейнтбол'),enter:()=>tr('Вийти на поле'),
    left:()=>tr('До кінця раунду '),carry:()=>tr(' · Перенесемо на арену')},
  run:(lobby,pastimes)=>import('./onlineRun.ts').then(m=>m.onlineGame(lobby,pastimes)),
  watch:(lobby,scene,pastimes)=>import('./show.ts').then(m=>m.watch(lobby,scene,pastimes))
}
