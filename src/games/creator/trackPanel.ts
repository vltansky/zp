import {tr} from '../../i18n.ts'
import {winter} from '../../season.ts'
import {maxStops,type Track} from './course.ts'
import {maxDistance} from './planTrack.ts'

const pace=(n:number)=>n===12?tr('Повільний'):n===17?tr('Звичайний'):tr('Швидкий')
const sky=(rain:boolean)=>rain?(winter?tr('Снігопад'):tr('Дощ')):tr('Ясно')
export const raceSteps=['new','route','rules','review','published'] as const
export type RaceStep=typeof raceSteps[number]
export function trackHeading(step:RaceStep){
  const i=raceSteps.indexOf(step)
  return '<span>'+(i+1)+'</span>'+[tr('Нова гра'),tr('Прокладіть трасу'),tr('Налаштуйте правила'),tr('Перед публікацією'),tr('Опубліковано')][i]
}
export function trackPanel(step:RaceStep|'detail',d:Track,meters:number){
  const n=d.stops.length,ready=meters>0&&meters<=maxDistance
  const summary='<p>'+Math.round(meters)+tr(' м')+' · '+tr('Швидкість суперників')+' · '+pace(d.pace)+' · '+sky(d.rain)+'</p>'
  const next=(label:string)=>'<button id="next" class="primary" '+(ready?'':'disabled')+'>'+label+'</button>'
  switch(step){
    case 'route':return '<div class="line"><b>'+n+' / '+maxStops+' · '+Math.round(meters)+tr(' м')+'</b><button id="undoStop" '+(n?'':'disabled')+'>'+tr('Прибрати останню')+'</button></div><p>'+
      (!n?tr('Натисніть на дорогу для старту'):n===1?tr('Тепер позначте фініш'):!meters?tr('Немає проїзного маршруту'):!ready?tr('Скоротіть трасу до 3 км'):tr('Остання точка — фініш. Торкніться дороги, щоб продовжити.'))+'</p>'+
      (n>=2?next(tr('Налаштуйте правила')):'')
    case 'rules':return '<label>'+tr('Швидкість суперників')+'<select data-race="pace">'+[12,17,21].map(v=>'<option value="'+v+'" '+(v===d.pace?'selected':'')+'>'+pace(v)+'</option>').join('')+'</select></label>'+
      '<label>'+tr('Погода')+'<select data-race="rain">'+[false,true].map(v=>'<option value="'+Number(v)+'" '+(v===d.rain?'selected':'')+'>'+sky(v)+'</option>').join('')+'</select></label>'+next(tr('Перед публікацією'))
    case 'review':return summary+'<button id="driveTrack">'+tr('Пробний заїзд за бажанням')+'</button><button class="primary" id="publish" '+(ready?'':'disabled')+'>'+tr('Опублікувати гру')+'</button>'
    case 'published':return '<h2>'+tr('Перегони')+'</h2><p>✓ '+tr('Видно на мапі в розділі «Ігри»')+'</p><div class="line"><button class="primary" id="driveTrack">'+tr('Грати')+'</button><button id="share">'+tr('Поділитися')+'</button></div>'
    case 'detail':return (ready?summary:'<p>'+tr('Немає проїзного маршруту')+'</p>')+'<p>'+tr('Проїдьте ворота по черзі й випередьте трьох суперників.')+'</p><button id="driveTrack" class="on" '+(ready?'':'disabled')+'>'+tr('Грати')+'</button>'
    default:return ''
  }
}
