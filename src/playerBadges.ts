import {nextTuning} from './tuning.ts'
import {allHours,playSeconds,unlimited} from './playRewards.ts'
import {statsSummary,trackPlayerStats} from './playerStats.ts'
import {discoveryIds,discoveryList,type AccountProgress} from './accountProgress.ts'
import {parse} from './games/progress.ts'
import {tr} from './i18n.ts'

const score=(raw:string|undefined)=>Number.isFinite(Number(raw))&&Number(raw)>0
const badge=(id:string,icon:string,title:string,hint:string,earned:boolean)=>({id,icon,title,hint,earned})

export function timeAwards(seconds:number){
  const award=(key:keyof typeof playSeconds,icon:string,title:string,hint:string)=>{
    const target=playSeconds[key]
    return {...badge('time-'+key,icon,title,hint,seconds>=target),target}
  }
  return [
    award('guest','map',tr('Гість міста'),tr('5 хв · Титул')),
    award('mint','car',tr('Свій у дворі'),tr('15 хв · М’ятна фарба')),
    award('purple','car',tr('Місцевий'),tr('30 хв · Темно-фіолетова фарба')),
    award('plate','keys',tr('Старожил'),tr('1 год · Власний номер авто')),
    award('gold','car',tr('Корінний запоріжець'),tr('2 год · Золотиста фарба')),
    award('frame','star',tr('Легенда міста'),tr('5 год · Рамка ніку в таблиці гравців')),
    award('pearl','car',tr('Почесний громадянин'),tr('10 год · Перлинна фарба')),
  ]
}

// The account stores only the selected ID. Recompute eligibility from merged
// records so earlier trips count and importing a save cannot duplicate awards.
export function badges(data:AccountProgress){
  const places=discoveryIds(data)
  const found=(...ids:string[])=>ids.every(id=>places.has(id))
  const photos=new Set(discoveryList(data['zp-album']))
  const tasks=Object.values(parse(data['zp-games']).best).filter(b=>b.stars>0)
  const races=parse(data['zp-racing']).best
  return [
    ...timeAwards(unlimited()?allHours:statsSummary(data['zp-stats']).seconds),
    badge('scout','map',tr('Слідопит'),tr('Відкрийте перше цікаве місце.'),places.size>0),
    badge('guide','history',tr('Екскурсовод'),tr('Відкрийте 20 цікавих місць.'),places.size>=20),
    badge('romantic','heart',tr('Романтик'),tr('Знайдіть Годинник закоханих і Сходи закоханих.'),found('clock','lovers-stairs')),
    badge('sotsmisto','building',tr('Знавець Соцміста'),tr('Знайдіть Круглий будинок, Будинок із вежею та Сталевара.'),found('round-house','tower','steelworker')),
    badge('bridges','boat',tr('Два береги'),tr('Знайдіть Арковий міст і мости Преображенського.'),found('arch-bridge','preobrazhensky-bridge')),
    badge('photographer','camera',tr('Фотограф'),tr('Знайдіть перший об’єкт для фотоальбому.'),photos.size>0),
    badge('domino','domino',tr('Дворовий репортер'),tr('Знайдіть доміно у дворі через об’єктив.'),photos.has('yard')),
    badge('chronicler','eye',tr('Фотолітописець'),tr('Зберіть 10 різних знахідок у фотоальбомі.'),photos.size>=10),
    badge('helper','walk',tr('На підхваті'),tr('Виконайте перше завдання у місті.'),tasks.length>0),
    badge('ace','star',tr('На всі три'),tr('Здобудьте три зірки за одне завдання у місті.'),tasks.some(b=>b.stars===3)),
    badge('all-rounder','keys',tr('Майстер на всі руки'),tr('Виконайте три різні завдання у місті.'),tasks.length>=3),
    badge('racer','car',tr('Пілот Кубка'),tr('Здобудьте зірку в перегонах Кубка Запоріжжя.'),Object.values(races).some(b=>b.stars>0)),
    badge('rain','rain',tr('Ас під дощем'),tr('Здобудьте три зірки у «Вечірньому фіналі».'),races['race-3']?.stars===3),
    badge('taxi','turn',tr('За викликом'),tr('Заробіть перші гроші в режимі «Таксі».'),score(data['zp-taxi-best'])),
    badge('turbo','nitro',tr('Турбоводій'),tr('Заробіть перші гроші в режимі «Турбо Таксі».'),score(data['zp-turbo-taxi-best'])),
  ]
}

export function trackPlayRewards(position:Parameters<typeof trackPlayerStats>[0]){
  trackPlayerStats(position,(before,after)=>{
    if(position()?.car)window.dispatchEvent(new Event('zp-reward-drive'))
    // Nothing is left to unlock for an administrator.
    if(unlimited())return
    const target=nextTuning(before)
    const award=timeAwards(after).find(b=>b.earned&&before<b.target)
    if(award)window.dispatchEvent(new CustomEvent('zp-reward',{detail:award}))
    // Deliver the base reward first so the workshop can share its notice.
    if(target&&target<=after)window.dispatchEvent(new CustomEvent('zp-tuning-unlock',{detail:{target,after,shared:award?.target===target}}))
  })
}
