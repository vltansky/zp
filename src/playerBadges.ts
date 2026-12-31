import {discoveryIds,discoveryList,type AccountProgress} from './accountProgress.ts'
import {parse} from './games/progress.ts'
import {tr} from './i18n.ts'

const score=(raw:string|undefined)=>Number.isFinite(Number(raw))&&Number(raw)>0
const badge=(id:string,icon:string,title:string,hint:string,earned:boolean)=>({id,icon,title,hint,earned})

// The account stores only the selected ID. Recompute eligibility from merged
// records so earlier trips count and importing a save cannot duplicate awards.
export function badges(data:AccountProgress){
  const places=discoveryIds(data)
  const found=(...ids:string[])=>ids.every(id=>places.has(id))
  const photos=new Set(discoveryList(data['zp-album']))
  const tasks=Object.values(parse(data['zp-games']).best).filter(b=>b.stars>0)
  const races=parse(data['zp-racing']).best
  return [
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
