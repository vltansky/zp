import type {Point} from '../types.ts'
import {icon} from '../controlIcons.ts'
import {decimal,tr} from '../i18n.ts'
import {banks} from './banks.ts'
import {chance,dawn,dusk,kinds,weight,type Fish} from './fishing.ts'
import {best} from './records.ts'

// One drawing for each kind in a 64×32 box: the outline, the fins, and what
// only a caught fish shows. Feelers belong to the outline and have no filling.
const drawings:{[id:string]:{body:string;fins:string;marks:string;eye:Point;feelers?:string}}={
  bleak:{body:'M8 16C15 11 34 10 47 15L55 10 53 16 55 22 47 17C34 22 15 21 8 16Z',fins:'M31 11.5 36 8 37 12.500ZM30 20.500 34 23.500 36 19.500Z',marks:'M17 13.500Q19 16 17 18.500M23 16H43',eye:[13,15]},
  roach:{body:'M7 16C14 8 32 7 46 14L56 8 53 16 56 24 46 18C32 25 14 24 7 16Z',fins:'M25 9 30 3 37 10.500ZM22 22.500 25 27 29 23ZM33 22.500 38 27 40 20.500Z',marks:'M17 11.500Q20 16 17 20.500M25 13Q27 15 25 17M31 13Q33 15 31 17M37 14Q39 16 37 18M28 17Q30 19 28 21',eye:[12.5,14.5]},
  goby:{body:'M6 17C7 11 14 9 22 10 32 11 40 13 47 14 54 10 59 12 59 16.500 59 21 54 23 47 19 36 21 24 24 15 23 9 22 6 20 6 17Z',fins:'M21 10 24 5 30 11ZM32 11.500 36 6 44 13.500Z',marks:'M6.500 18.500 12 18M19 14Q27 11 27 17 25 21 19 19M22 15.500 25 15M22 17.500H25M34 16h.01M39 17h.01M52 14V19',eye:[12,12.5]},
  perch:{body:'M6 17C12 10 20 7 28 8 36 9 42 12 47 14L56 9 53 16 56 23 47 18C38 23 18 26 6 17Z',fins:'M19 9 21 2.500 24 4 27 2.500 30 4 33 4.500 35 10ZM37 10.500 42 6 43 12.500ZM35 21.500 40 26 42 20Z',marks:'M16 12Q19 16 16 21M22 10V17M28 10V18M34 11V18M40 13V17',eye:[12,14.5]},
  crucian:{body:'M7 17C13 5 33 2 47 14L56 9 54 16 56 24 47 19C34 30 14 29 7 17Z',fins:'M21 7.500C25 .5 36 1 41 10ZM20 25.500 24 30 29 27ZM35 25.500 41 29 41 22.500Z',marks:'M17 11Q21 17 17 23M25 12Q27 14 25 16M31 12Q33 14 31 16M37 14Q39 16 37 18M28 18Q30 20 28 22M34 18Q36 20 34 22',eye:[12.5,15]},
  bream:{body:'M8 15C14 9 22 2 30 3 38 5 42 11 48 14L57 7 54 16 58 27 48 18C40 22 36 29 27 28 18 27 12 21 8 15Z',fins:'M30 3 36 1 40 9ZM30 28 36 31 47 19Z',marks:'M17 10Q21 15 17 20M24 15Q34 18 46 16',eye:[13,14]},
  zander:{body:'M4 16C13 10 28 10 49 14.500L59 9 56 16 59 23 49 17.500C30 22 14 22 4 16Z',fins:'M19 11 21 5 26 5.500 32 11.500ZM35 12 38 7 46 14ZM36 20.500 41 25 43 19Z',marks:'M4 16 11 17.500M17 12.500Q20 16 17 20M23 12V15M28 12V16M33 12.500V16M38 13.500V16M43 14V16',eye:[11,14]},
  pike:{body:'M3 16C9 14.500 13 13 18 11.500 30 10 40 11 50 14.500L60 9 57 16 60 23 50 17.500C40 21 28 22 18 20.500 12 19.500 8 18 3 16Z',fins:'M40 11.500 45 5 49 14ZM40 20.500 45 27 49 18Z',marks:'M3 16 12 17M20 12.500Q22 16 20 20M26 14h.01M30 17h.01M34 14h.01M38 17h.01M42 14.500h.01M26 19h.01M34 19h.01',eye:[14,14.5]},
  carp:{body:'M6 18C12 9 24 5 34 7 42 9 45 13 49 15L59 8 56 17 59 26 49 19C38 27 16 28 6 18Z',fins:'M22 8 26 1.500 41 5.500 44 12ZM21 25 25 30 30 25.500ZM36 24 42 28 43 22Z',marks:'M17 12Q21 17 17 23M25 12Q27 14 25 16M31 11Q33 13 31 15M37 13Q39 15 37 17M28 17Q30 19 28 21M34 17Q36 19 34 21',eye:[12,15.5],feelers:'M7 19.500 5 23.500M9.500 21 9 25'},
  catfish:{body:'M5 14C8 9 16 8 22 10 34 11 46 13 55 14 59 13 60 15 60 17 60 19 58 20 55 19 42 24 24 25 14 22 8 20 4 18 5 14Z',fins:'M22 10 24 5.500 28 10.500Z',marks:'M5.500 17 12 17.500M20 15Q24 17 20 20.500M30 18Q42 19 52 16.500',eye:[11,12.5],feelers:'M6 13C2 10 2 6 5 3M7 19.500 4 25M11 21 10 26'}
}
export function drawing(id:string,caught:boolean){
  const {body,fins,marks,eye:[x,y],feelers}=drawings[id]
  return '<svg aria-hidden="true" viewBox="0 0 64 32"><path class="whole" d="'+fins+body+'"/>'+(feelers?'<path d="'+feelers+'"/>':'')+
    (caught?'<path d="'+marks+'"/><circle cx="'+x+'" cy="'+y+'" r="1.1"/>':'')+'</svg>'
}

const waters=[false,true].flatMap(winter=>[false,true].map(night=>({winter,night})))
/** When to come for a fish, read from the odds themselves. They are the same at every spot. */
export function habits(f:Fish){
  const of=(winter:boolean,night:boolean)=>chance(f,{winter,night})
  const night=of(false,true)/of(false,false),cold=(of(true,false)+of(true,true))/(of(false,false)+of(false,true))
  return {
    time:night>1.4?'night' as const:night<.7?'day' as const:'any' as const,
    winter:!cold?'never' as const:cold<.2?'hardly' as const:cold<.7?'less' as const:cold>1.4?'more' as const:'same' as const,
    /** One bite in so many, at the best time. */
    oneIn:Math.round(1/Math.max(...waters.map(w=>chance(f,w))))
  }
}
const times={night:tr('Краще вночі'),day:tr('Краще вдень'),any:tr('Удень і вночі')}
const winters={never:tr('узимку не клює'),hardly:tr('узимку майже не клює'),less:tr('узимку рідше'),more:tr('узимку частіше'),same:tr('узимку майже так само')}
export function hint(f:Fish){
  const h=habits(f)
  return [times[h.time]+', '+winters[h.winter],tr('1 з ')+h.oneIn+tr(' поклювок')] as const
}

/** All ten kinds with the best weight in grams, 0 for a fish not caught yet. */
export const catches=(read:(name:string)=>number=best)=>kinds.map(f=>({fish:f,grams:read('fish-'+f.id)}))
export const caught=(read?:(name:string)=>number)=>catches(read).filter(c=>c.grams>0).length

const style=`
#finds .catch{display:grid;grid-template-columns:repeat(auto-fill,minmax(220px,1fr));gap:8px;margin:12px 0}
#finds .catch li{display:grid;grid-template-columns:82px 1fr;gap:12px;align-items:center;padding:8px 10px;border:1px solid var(--line);border-radius:11px}
#finds .catch li>*{display:block;width:auto;padding:0}
#finds .catch li>svg{width:82px;height:41px;fill:none;stroke:currentColor;stroke-width:1.3;stroke-linecap:round;stroke-linejoin:round;color:#9df5cc}
#finds .catch .whole{fill:#9df5cc26}
#finds .catch circle{fill:currentColor}
#finds .catch .unseen>svg{color:#65736f}
#finds .catch .unseen .whole{fill:currentColor}
#finds .catch .unseen b{color:var(--muted)}
#finds .catch strong{font-variant-numeric:tabular-nums}
`
export const catchBody=(read?:(name:string)=>number)=>
  '<p>'+tr('На всіх місцях із вудками клює однаково, важать лише пора року й година. Ніч для риби — з ')+dusk+':00'+tr(' до ')+dawn+':00. '+tr('Частка поклювок — для найкращого часу.')+'</p>'+
  '<ol class="catch">'+catches(read).map(({fish,grams})=>'<li'+(grams?'':' class="unseen"')+'>'+drawing(fish.id,grams>0)+'<span><b>'+fish.name+'</b>'+
    (grams?'<small>'+tr('Найбільша')+' <strong>'+weight(grams,decimal)+'</strong></small>':hint(fish).map(line=>'<small>'+line+'</small>').join(''))+'</span></li>').join('')+'</ol>'

interface Shelf{
  ui:{player:{x:number;z:number};atlas:{goal?:Point;render():void};mapFinds?:(id?:string)=>void;toast(s:string):void}
  dlg:HTMLDialogElement
  page(title:string,eyebrow:string,body:string,back?:()=>void):void
}
let styled=false
/** The book in the window of discoveries. `back` is the list it was opened from. */
export function openCatch({ui,dlg,page}:Shelf,back?:()=>void){
  if(!styled){
    styled=true
    const sheet=document.createElement('style')
    sheet.textContent=style
    document.head.append(sheet)
  }
  const far=(b:typeof banks[number])=>Math.hypot(b.p[0]-ui.player.x,b.p[1]-ui.player.z)
  const spot=banks.reduce((a,b)=>far(b)<far(a)?b:a)
  page(tr('Книга улову'),tr('Види')+': '+caught()+tr(' з ')+kinds.length,catchBody()+'<div class="acts">'+
    (back?'<button type="button" class="all">'+icon('back')+tr('Цікаві місця')+'</button>':'')+
    '<button type="button" class="see">'+icon('map')+tr('Місця на мапі')+'</button>'+
    (far(spot)>10?'<button type="button" class="way">'+icon('turn')+tr('Дорога до вудки')+'</button>':'')+'</div>',back)
  const on=(name:string,use?:()=>void)=>{const b=dlg.querySelector<HTMLButtonElement>('.acts .'+name);if(b&&use)b.onclick=use}
  on('all',back)
  on('see',()=>{dlg.close();ui.mapFinds?.('fish/'+banks.indexOf(spot))})
  on('way',()=>{dlg.close();ui.atlas.goal=spot.p;ui.atlas.render();ui.toast(tr('Дорога на мапі'))})
  dlg.querySelector<HTMLElement>('.close')!.focus()
}
