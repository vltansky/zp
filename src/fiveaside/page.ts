import {tr} from '../i18n.ts'
import type {PageMode} from '../modes/page.ts'
import {mirror,type Mirror} from './mirror.ts'
import {pitch} from './rules.ts'
import {matchLength,seats,watchReach} from './wire.ts'

/** Five-a-side for the page. */
export const football:PageMode<Mirror>={
  id:'football',seats,length:matchLength,ground:pitch,reach:watchReach,mirror,
  words:{title:()=>tr('5 на 5'),call:()=>tr('Покликати всіх на матч　›'),sign:()=>tr('Записатися на 5 на 5'),enter:()=>tr('Вийти на поле'),
    left:()=>tr('До кінця матчу '),carry:()=>tr(' · Перенесемо на поле')},
  run:(lobby,pastimes)=>import('./onlineRun.ts').then(m=>m.onlineGame(lobby,pastimes)),
  watch:(lobby,scene,pastimes)=>import('./watch.ts').then(m=>m.watch(lobby,scene,pastimes))
}
