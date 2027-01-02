import {tr} from '../i18n.ts'
import type {PageMode} from '../modes/page.ts'
import {mirror,type Mirror} from './mirror.ts'
import {arena} from './rules.ts'
import {seats,watchReach} from './wire.ts'

/** The snow fight for the page. */
export const snowfight:PageMode<Mirror>={
  id:'snowfight',seats,ground:arena,reach:watchReach,mirror,
  words:{title:()=>tr('Сніговий бій'),call:()=>tr('Покликати всіх на бій　›'),sign:()=>tr('Записатися на сніговий бій'),enter:()=>tr('Вийти на бій'),
    left:()=>tr('До кінця раунду '),carry:()=>tr(' · Перенесемо на арену')},
  run:(lobby,pastimes)=>import('./onlineRun.ts').then(m=>m.onlineGame(lobby,pastimes)),
  watch:(lobby,scene,pastimes)=>import('./show.ts').then(m=>m.watch(lobby,scene,pastimes))
}
