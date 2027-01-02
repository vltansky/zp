import {tr} from './i18n.ts'
const icons=new Map([
 ['ball','M12 3a9 9 0 1 1 0 18 9 9 0 0 1 0-18M12 8l4 3-1.500 4.500h-5L8 11ZM12 3v5M16 11l4.800-1.500M14.500 15.500l3 4M9.500 15.500l-3 4M8 11 3.200 9.500'],['flag','M6 21V4h11l-2.500 4 2.500 4H6'],
 ['camera','M3 6h4l2-3h6l2 3h4v14H3zM16 13a4 4 0 1 1-8 0 4 4 0 1 1 8 0'],
 ['map','M3 5l6-2 6 3 6-2v15l-6 2-6-3-6 2zM9 3v15m6-12v15'],
 ['search','M10.5 17a6.5 6.5 0 1 1 0-13 6.5 6.5 0 0 1 0 13ZM15.5 15.5 21 21'],
 ['sun','M16 12a4 4 0 1 1-8 0 4 4 0 1 1 8 0M12 2v2m0 16v2M2 12h2m16 0h2M5 5l1.6 1.6M17.4 17.4L19 19M5 19l1.6-1.6M17.4 6.6L19 5'],
 ['moon','M20 15A9 9 0 0 1 9 3 9 9 0 1 0 20 15Z'],
 ['cloud','M6 18a4 4 0 0 1-1-8 7 7 0 0 1 13-1 4.5 4.5 0 0 1 0 9Z'],
 ['settings','M3 6h4m4 0h10M3 12h10m4 0h4M3 18h4m4 0h10M7 6a2 2 0 1 0 4 0 2 2 0 1 0-4 0m6 6a2 2 0 1 0 4 0 2 2 0 1 0-4 0m-6 6a2 2 0 1 0 4 0 2 2 0 1 0-4 0'],
 ['install','M12 3v12m-5-5 5 5 5-5M4 15v5h16v-5'],['homeScreen','M3 10l9-7 9 7v10H3z M9 20v-7h6v7'],
 ['full','M9 4H4v5m11-5h5v5M4 15v5h5m6 0h5v-5'],
 ['close','M5 5l14 14M5 19 19 5'],['back','M15 5l-7 7 7 7'],
 ['eye','M2 12c3-5 6-7 10-7s7 2 10 7c-3 5-6 7-10 7s-7-2-10-7ZM15 12a3 3 0 1 1-6 0 3 3 0 1 1 6 0'],
 ['monument','M7 21h10M9 21l1-6h4l1 6M10 15 9 9l3-2 3 2-1 6M14 4.500a2 2 0 1 1-4 0 2 2 0 1 1 4 0'],['building','M3 21h18M5 21V10l7-6 7 6v11M10 21v-6h4v6'],
 ['history','M12 6c-2-2-5-2-9-2v14c4 0 7 0 9 2 2-2 5-2 9-2V4c-4 0-7 0-9 2v14'],['leisure','M3 7h18v3a2 2 0 0 0 0 4v3H3v-3a2 2 0 0 0 0-4ZM14 7v10'],
 ['share','M12 15V4M8 8l4-4 4 4M5 12v8h14v-8'],['people','M12 8a3 3 0 1 1-6 0 3 3 0 1 1 6 0M3 20v-2c0-3 2.500-5 6-5s6 2 6 5v2M15.500 5.200a3 3 0 0 1 0 5.600M18 13.600c2 .7 3 2.300 3 4.400v2'],
 ['minus','M5 12h14'],['plus','M5 12h14M12 5v14'],
 ['car','M3 17v-5l2-2 2-5h10l2 5 2 2v5H3ZM5 10h14M6 13.5h2m8 0h2M5 17v2M19 17v2'],
 ['bus','M5 4h14v13H5zM5 11h14M8 17v3m8-3v3M8 14h.01m8 0h.01'],['swap','M7 4 3 8l4 4M3 8h14m0 12 4-4-4-4m4 4H7'],
 ['boat','M3 14h18l-3 6H6ZM7 14V9h7l3 5M10 9V5'],['stork','M3 14c3-4.5 7-4.500 10.500-2.500 2-1.500.5-4.500 1.500-6.500.6-1.300 2.400-1.300 3 0L22 7.500M13.500 11.500c0 3.500-3.500 5-7 4L3 14M8.500 16v5m3-5.700V21m-3 0H10m1.500 0H13'],['heli','M4 5h16M12 5v3M5 9l4 1h6a4 4 0 0 1 4 4v2h-8a5 5 0 0 1-3-4L4 11ZM9 20h11M12 16v4m5-4v4'],
 ['walk','M15 4a1.6 1.6 0 1 1-3.2 0A1.6 1.6 0 0 1 15 4ZM6 13l1.5-4 5-1.5L16 12h3M13 8l-2 6 4 3 1.3 5M11 14l-2 5-4 2'],
 ['right','M9 5l7 7-7 7'],['down','M12 4V20m-7-7 7 7 7-7'],['up','M12 20V4m-7 7 7-7 7 7'],['jump','M12 16V4m-6 6 6-6 6 6M5 20h14'],
 ['turn','M7 21v-8a4 4 0 0 1 4-4h8m-5-5 5 5-5 5'],['uturn','M17 21V9a5 5 0 0 0-10 0v8m-4-4 4 4 4-4'],
 ['rain','M6 15a4 4 0 0 1-1-8 7 7 0 0 1 13-1 4.5 4.5 0 0 1 0 9M8 18l-1 3m5-3-1 3m5-3-1 3'],
 ['storm','M6 15a4 4 0 0 1-1-8 7 7 0 0 1 13-1 4.5 4.5 0 0 1 0 9M13 10l-3 5h4l-3 6'],
 ['tent','M12 3v2M12 5 3.500 11h17zM5 11v9M19 11v9M5 15h14M3.500 11v1.500M20.500 11v1.500'],
 ['snow','M12 3v18M4.2 7.5l15.600 9M19.800 7.500l-15.600 9M9.500 4.500 12 7l2.500-2.500M9.500 19.500 12 17l2.500 2.500M4 11l3.400-.9L6.500 6.700M20 13l-3.400.9.900 3.400M20 11l-3.400-.9.900-3.400M4 13l3.400.9-.9 3.400'],
 ['mist','M4 8h16M3 12h18M5 16h14M8 20h8'],
 ['keys','M3 6h18v12H3zM7 10h1m3 0h2m3 0h1M8 14h8'],
 ['star','M12 3.5l2.6 5.4 5.9.8-4.3 4.1 1 5.9-5.2-2.8-5.2 2.8 1-5.9-4.3-4.1 5.9-.8Z'],
 ['chat','M4 5h16v11h-9l-4 4v-4H4zM8 10.5h.01m4 0h.01m4 0h.01'],['pencil','M4 20l1-4.5L16 4.5l3.5 3.5L8.5 19ZM13.5 7l3.5 3.5'],
 ['heart','M12 20 4.5 12.5a4.8 4.8 0 0 1 7.5-6 4.8 4.8 0 0 1 7.5 6Z'],['news','M4 5h13v14H6a2 2 0 0 1-2-2ZM17 9h3v8a2 2 0 0 1-2 2M7.5 9h6m-6 3.5h6m-6 3.5h4'],['send','M21 4 3 11l6 2.5L18 7l-6.5 7.5L17 19ZM9 13.5V20l3-3.5'],['code','M8 7l-5 5 5 5M16 7l5 5-5 5M13.5 5l-3 14'],
 ['cigarette','M3 15h18v4H3zM8 15v4M18 12c0-3-4-2-4-5 0-1.500.8-2.300 2-3M21 12c0-2-1-3-2-4'],
 ['menu','M4 7h16M4 12h16M4 17h16'],['play','M8 5v14l11-7z'],
 ['brake','M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0M10 16.5v-9h3a2.5 2.5 0 0 1 0 5h-3'],['rear','M9 13 4 8l5-5M4 8h10a6 6 0 0 1 0 12h-3'],
 ['beer','M5 9h10v11H5zM15 11h2a3 3 0 0 1 0 6h-2M8 12v5m4-5v5M5 9a2.500 2.500 0 0 1 1.500-4.500 4 4 0 0 1 7 0A2.500 2.500 0 0 1 15 9'],
 ['burger','M4 10a8 6 0 0 1 16 0ZM3 13.500h18M4 17h16v1a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2Z'],
 ['fish','M3 12c4-7 11-7 14 0-3 7-10 7-14 0ZM17 12l4-4v8ZM7.500 11h.01'],
 ['swing','M4 21 7 3h10l3 18M9.500 3v11m5-11v11M8 14h8'],
 ['domino','M7 3h10v18H7zM7 12h10M10 6h.01M14 9h.01M10 15h.01M14 15h.01M10 18h.01M14 18h.01'],
 ['bars','M3 5h18M6 5v16M18 5v16M10 5v3.500m4-3.500v3.500M12 14v4M13.800 10.500a1.800 1.800 0 1 1-3.600 0 1.800 1.800 0 1 1 3.600 0'],
 ['nitro','M12 3c1 3 5 5 5 10a5 5 0 0 1-10 0c0-2 1-3.5 2-4.5 0 2 1 3 2 3 0-3-1-5 1-8.5ZM12 15.5a1.8 1.8 0 0 0 1.8 1.8']
])
export const shape=(id:string)=>icons.get(id)!
export const icon=(id:string)=>'<svg aria-hidden="true" viewBox="0 0 24 24"><path d="'+icons.get(id)+'"/></svg>'
export const button=(id:string,pic:string,label:string)=>'<button id="'+id+'" title="'+label+'" aria-label="'+label+'">'+icon(pic)+'</button>'

// The opening street and full city share the same touch controls.
export function pedals(){
  return `<button id="FootBrake" aria-label="${tr('Назад — тримайте «Гальмо»')}"><span>${tr('Гальмо')}</span></button>
    <button id="Throttle" aria-label="${tr('Газ')}"><span>${tr('Газ')}</span></button>
    <button id="Reverse" aria-label="${tr('Задній хід')}"><span>R</span></button>
    <button id="Nitro" aria-label="${tr('Нітро')}">${icon('nitro')}<span>${tr('Нітро')}</span></button>
    <button id="ArrowLeft" aria-label="${tr('Ліворуч')}">${icon('back')}</button><button id="ArrowRight" aria-label="${tr('Праворуч')}">${icon('right')}</button>`
}

export function pedalLayout(pad:HTMLElement,split:boolean){
  pad.classList.toggle('split',split)
  pad.querySelector('#FootBrake')!.setAttribute('aria-label',split?tr('Гальмо'):tr('Назад — тримайте «Гальмо»'))
}

// Pointer capture keeps one thumb on the pad. Crossing a gap retains the
// last pedal so sliding across the pad takes just one finger. The arrows are the other thumb's.
const thumbs=[new Set(['Nitro','FootBrake','Throttle','Reverse']),new Set(['ArrowLeft','ArrowRight'])]
export function slidePedal(e:PointerEvent,current?:string){
  const mine=thumbs.find(ids=>ids.has(current!))
  if(!mine)return
  const id=document.elementFromPoint(e.clientX,e.clientY)?.closest('#pad button')?.id
  if(id&&id!==current&&mine.has(id))return id
}
