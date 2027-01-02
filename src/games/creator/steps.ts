import {tr} from '../../i18n.ts'
import type {Design,Pin} from './gold.ts'

export const screens=['new','bases','gold','review','published'] as const
export type Screen=typeof screens[number]
const titles=[tr('Нова гра'),tr('Розставте бази'),tr('Розмістіть золото'),tr('Перед публікацією'),tr('Опубліковано')]
export const symbols={
  cops:'M12 1L22 5V11Q22 18 12 23Q2 18 2 11V5ZM12 4L5 7V11Q5 17 12 20Q19 17 19 11V7Z',
  robbers:'M1 7Q3 4 12 8Q21 4 23 7Q24 19 16 17L12 15L8 17Q0 19 1 7ZM4 10Q5 16 10 12Q7 9 4 10ZM20 10Q17 9 14 12Q19 16 20 10Z',
  gold:'M9 4H15L18 11H6ZM3 13H9L11 20H1ZM15 13H21L23 20H13Z'
}
const labels={cops:tr('База поліції'),robbers:tr('База грабіжників'),gold:tr('Золото')}
export function heading(step:Screen){
  const i=screens.indexOf(step)
  return '<span>'+(i+1)+'</span>'+titles[i]
}
const button=(id:string,label:string,enabled=true,primary=true)=>'<button id="'+id+'" class="'+(primary?'primary':'')+'" '+(enabled?'':'disabled')+'>'+label+'</button>'
const speed=(n:number)=>n===7?tr('Повільний'):n===10?tr('Звичайний'):tr('Швидкий')
const time=(n:number)=>n/60+tr(' хв')
export function modeButton(id:'newTrack'|'clear',title:string,action:string){
  const path=id==='clear'?symbols.cops:'M3 2h2v1h16v12H5v7H3ZM5 3v4h4V3Zm8 0v4h4V3ZM9 7v4h4V7Zm8 0v4h4V7ZM5 11v4h4v-4Zm8 0v4h4v-4Z'
  return '<button class="mode" id="'+id+'"><svg aria-hidden="true" viewBox="0 0 24 24"><path fill-rule="evenodd" fill="currentColor" d="'+path+'"/></svg><span>'+title+'<small>'+action+'</small></span><span aria-hidden="true">›</span></button>'
}
export function steps(step:Screen,d:Design,pin:Pin,ready:boolean,remix:boolean){
  const p=d.points
  const marker=(k:Pin)=>'<button data-pin="'+k+'" aria-pressed="'+(pin===k)+'"><svg viewBox="0 0 24 24" aria-hidden="true"><path fill-rule="evenodd" fill="currentColor" d="'+symbols[k]+'"/></svg>'+labels[k]+(p[k]?' ✓':'')+'</button>'
  function choice(label:string,key:'seconds'|'speed',values:number[],format:(n:number)=>string){
    return '<label>'+label+'<select data-option="'+key+'">'+values.map(v=>'<option value="'+v+'" '+(v===d[key]?'selected':'')+'>'+format(v)+'</option>').join('')+'</select></label>'
  }
  switch(step){
    case 'new':return modeButton('clear',tr('Поліція та грабіжники'),tr('Розставити бази й золото'))+
      (remix?button('copy',tr('Змінити цей маршрут'),true,false):'')+
      (Object.keys(p).length?button('resumeDraft',tr('Продовжити чернетку'),true,false):'')
    case 'bases':return '<div class="markers">'+marker('cops')+marker('robbers')+'</div>'+
      (p.cops&&p.robbers?button('next',titles[2]):'<p>'+tr('Натисніть на дорогу')+' · '+labels[pin]+'</p>')
    case 'gold':return p.gold?(ready?button('next',titles[3]):'<p>'+tr('Немає проїзного маршруту')+'</p>'):
      '<div class="markers">'+marker('gold')+'</div><p>'+tr('Натисніть на дорогу')+'</p>'
    case 'review':return choice(tr('Ліміт часу'),'seconds',[60,120,180],time)+choice(tr('Швидкість бота'),'speed',[7,10,14],speed)+
      '<b>'+tr('Пробний заїзд за бажанням')+'</b>'+
      '<div class="line"><button data-side="cops">'+tr('Поліція')+'</button><button data-side="robbers">'+tr('Грабіжники')+'</button></div>'+button('publish',tr('Опублікувати гру'),ready)
    case 'published':return '<div class="cover"></div><h2>'+tr('Поліція та грабіжники')+'</h2><p>✓ '+tr('Видно на мапі в розділі «Ігри»')+'</p><div class="line">'+button('playNow',tr('Грати'))+button('share',tr('Поділитися'),true,false)+'</div>'
  }
}
