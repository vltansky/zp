import {tr} from './i18n.ts'
// Fictional stations. Names, tracks and host lines are invented for the game
// and refer to no real broadcaster, song or person. Host lines stay on
// harmless city life of 2015-2016: weather, transport, courtyards, food.
import type {Style,Track} from './radioScore.ts'

export type Station={id:string;name:string;style:Style;seed:number;level:number;tracks:readonly Track[];lines:readonly Line[]}
type Line=readonly [text:string,when?:When]
type When='morning'|'day'|'evening'|'night'|'rain'|'clear'|'mist'

const general:readonly Line[]=[
  [tr('Залишайтеся на хвилі. Далі ще музика.')],
  [tr('Вікна відчинені, радіо грає. Сусіди не проти.')],
  [tr('Доброго ранку! Чайник закипає, місто прокидається.'),'morning'],
  [tr('Якщо ви ще не снідали, саме час. Бутерброд рахується.'),'morning'],
  [tr('Сонце високо. Тримайтеся тіньового боку проспекту.'),'clear'],
  [tr('Обідня перерва. Двірські коти вже зайняли найкращі лавки.'),'day'],
  [tr('Вечір надворі. Хтось уже смажить картоплю, і весь під’їзд це знає.'),'evening'],
  [tr('Ліхтарі горять, трамваї повертаються додому. Ми з вами.'),'night'],
  [tr('Дощ. Парасоля, як завжди, вдома біля дверей.'),'rain'],
  [tr('Калюжі глибші, ніж здаються. Водії, бережіть перехожих.'),'rain'],
  [tr('Туман над містом. Увімкніть фари й не поспішайте.'),'mist'],
]

export const stations:readonly Station[]=[
  {id:'shovkovytsia',name:tr('Радіо «Шовковиця»'),style:'folk',seed:1770,level:1.12,
    lines:[
      [tr('Шовковиця під ногами, сині п’яти до вечора. Літо!'),'clear'],
      [tr('Передаємо вітання всім, хто сьогодні закриває помідори.')],
      [tr('Бабусі на лавці просять зробити трохи голосніше.'),'day'],
      [tr('Кавун стукає дзвінко, отже, стиглий. Перевірено.')],
      [tr('Чия черга поливати квіти біля під’їзду? Самі знаєте.'),'evening'],
      ...general],
    tracks:[
      {title:tr('Вишневий двір'),bpm:112,key:'A',scale:'minor',form:'IVCVCBCO',groove:'..x...x...x...X.',swing:.08,
        verse:'Am Dm G C F Dm E Am',chorus:'F G C Am Dm G E Am',bridge:'Dm Am E Am',end:'Dm E Am Am',
        tune:[[0,4,0],[4,2,1],[6,2,2],[8,4,2],[12,4,1],[16,4,0],[20,2,-1],[22,2,0],[24,8,1]],
        hook:[[0,3,2],[3,1,3],[4,4,4],[8,4,2],[12,2,1],[14,2,0],[16,6,1],[22,2,2],[24,8,0]]},
      {title:tr('Стежка до криниці'),bpm:94,key:'D',scale:'minor',form:'IVCVBCO',groove:'x.x.X.x.x.x.X.x.',swing:.1,
        verse:'Dm C Bb A Gm Dm A Dm',chorus:'F C Gm Dm Bb F A Dm',bridge:'Gm Dm C F',end:'Gm A Dm Dm',
        tune:[[0,6,0],[6,2,1],[8,6,2],[14,2,1],[16,4,0],[20,4,-1],[24,8,0]],
        hook:[[0,4,2],[4,2,3],[6,2,2],[8,6,1],[14,2,0],[16,3,1],[19,1,2],[20,4,1],[24,8,0]]},
      {title:tr('Субота на базарі'),bpm:126,key:'G',scale:'major',form:'IVCVCBCO',groove:'X.xxX.xxX.xxX.xx',
        verse:'G C D G Em C D G',chorus:'C G D Em C G D G',bridge:'Em Bm C D',end:'C D G G',
        tune:[[0,2,0],[2,2,1],[4,2,2],[6,2,1],[8,4,2],[12,4,0],[16,2,2],[18,2,1],[20,2,0],[22,2,-1],[24,6,0]],
        hook:[[0,4,2],[4,2,1],[6,2,2],[8,2,3],[10,2,2],[12,4,1],[16,4,1],[20,2,0],[22,2,1],[24,6,0]]},
    ]},
  {id:'zmina',name:tr('«Третя зміна»'),style:'rock',seed:1933,level:.82,
    lines:[
      [tr('Нічна зміна тримає темп. Хто на роботі, той сьогодні головний.'),'night'],
      [tr('Термос відкрито, перерва десять хвилин, гітари не перериваються.')],
      [tr('Комусь на роботу, комусь із роботи. Музика одна на всіх.'),'morning'],
      [tr('Захід сонця над трубами. Червоного сьогодні більше, ніж завжди.'),'evening'],
      [tr('Каска на гачку, чоботи біля порога. Можна й голосніше.'),'evening'],
      ...general],
    tracks:[
      {title:tr('Прохідна о сьомій'),bpm:126,key:'E',scale:'minor',form:'IVCVCBCO',groove:'X.xxx.x.X.xxx.xx',
        verse:'Em Em C D Em Em C D',chorus:'C D Em G C D Em Em',bridge:'Am C Em D',end:'C D Em Em',
        tune:[[0,3,0],[3,3,2],[6,2,1],[8,6,0],[16,3,0],[19,3,1],[22,2,2],[24,6,1]],
        hook:[[0,6,2],[6,2,3],[8,4,4],[12,4,2],[16,6,1],[22,2,0],[24,8,0]]},
      {title:tr('Гарячий цех'),bpm:142,key:'A',scale:'minor',form:'IVCVCBCO',groove:'X.x.xxx.X.x.xxxx',
        verse:'Am Am G F Am Am G E',chorus:'F G Am Am F G C E',bridge:'Dm F Am G',end:'F G Am Am',
        tune:[[0,2,0],[2,2,0],[4,4,2],[8,4,1],[12,2,0],[16,2,1],[18,2,1],[20,4,2],[24,6,0]],
        hook:[[0,4,2],[4,4,3],[8,6,4],[14,2,3],[16,4,2],[20,4,1],[24,8,0]]},
      {title:tr('Дим над ставком'),bpm:102,key:'D',scale:'minor',form:'IVCVCBCO',groove:'X..xx.x.X..xx.x.',
        verse:'Dm Bb F C Dm Bb C C',chorus:'Bb C Dm F Bb C Dm Dm',bridge:'Gm Bb Dm C',end:'Bb C Dm Dm',
        tune:[[0,6,0],[6,2,1],[8,4,2],[12,4,1],[16,6,2],[22,2,1],[24,8,0]],
        hook:[[0,4,4],[4,2,3],[6,6,2],[12,4,1],[16,4,2],[20,2,1],[22,2,0],[24,8,1]]},
    ]},
  {id:'naberezhna',name:tr('«Набережна після десятої»'),style:'chill',seed:2015,level:1,
    lines:[
      [tr('Вода тепла, асфальт іще тепліший. Посидьмо трохи.'),'night'],
      [tr('На тому березі світиться одне вікно. Привіт вам звідси.'),'night'],
      [tr('Рибалки мовчать, і ми помовчимо. Просто музика.')],
      [tr('Двоє на лавці ділять одні навушники. Це про нас.'),'evening'],
      [tr('Річка нікуди не поспішає. Ми теж.')],
      ...general],
    tracks:[
      {title:tr('Вогні на воді'),bpm:84,key:'F',scale:'major',form:'IVCVCBCO',groove:'x.x.X.x.x.x.X.xx',swing:.14,
        verse:'Fmaj7 Am7 Dm7 Bbmaj7',chorus:'Bbmaj7 C Am7 Dm7 Gm7 C Fmaj7 Fmaj7',bridge:'Dm7 Am7 Bbmaj7 C',end:'Bbmaj7 C Fmaj7 Fmaj7',
        tune:[[2,4,1],[6,2,2],[8,6,0],[18,4,1],[22,2,0],[24,8,-1]],
        hook:[[0,6,2],[6,2,1],[8,8,2],[16,4,3],[20,4,2],[24,8,0]]},
      {title:tr('Остання лавка'),bpm:76,key:'A',scale:'minor',form:'IVCVBCO',groove:'x...X...x...X.x.',swing:.12,
        verse:'Am7 Fmaj7 Cmaj7 G',chorus:'Fmaj7 G Em7 Am7 Fmaj7 G Am7 Am7',bridge:'Dm7 Am7 Fmaj7 G',end:'Fmaj7 G Am7 Am7',
        tune:[[0,4,0],[4,4,1],[8,8,2],[18,2,2],[20,4,1],[24,8,0]],
        hook:[[0,8,2],[8,4,3],[12,4,2],[16,6,1],[22,2,0],[24,8,1]]},
      {title:tr('Тепла бруківка'),bpm:92,key:'D',scale:'dorian',form:'IVCVCBCO',groove:'x.xxX.x.x.xxX.x.',swing:.16,
        verse:'Dm7 G Dm7 Am7',chorus:'Fmaj7 G Dm7 Am7 Fmaj7 G Dm7 Dm7',bridge:'Am7 Em7 Fmaj7 G',end:'Fmaj7 G Dm7 Dm7',
        tune:[[2,2,0],[4,2,1],[6,6,2],[16,2,2],[18,2,1],[20,4,0],[24,8,-1]],
        hook:[[0,3,0],[3,3,1],[6,2,2],[8,8,2],[16,3,3],[19,3,2],[22,2,1],[24,8,0]]},
    ]},
  {id:'proizd',name:tr('«Передайте за проїзд»'),style:'dance',seed:1995,level:1,
    lines:[
      [tr('Передайте за проїзд! І здачу назад, будь ласка.')],
      [tr('Наступна зупинка на вимогу. Говоріть голосно й заздалегідь.')],
      [tr('Місць немає, але всі помістилися. Поїхали!'),'day'],
      [tr('Двері зачиняйте лагідно, це вам не холодильник.')],
      [tr('Останній рейс, а настрій як у перший.'),'night'],
      ...general],
    tracks:[
      {title:tr('Задня площадка'),bpm:136,key:'A',scale:'minor',form:'IVCVBCCO',groove:'x..x..x...x..x..',
        verse:'Am F C G Am F G G',chorus:'F G Am C F G Am Am',bridge:'Dm F Am G',end:'F G Am Am',
        tune:[[0,2,0],[3,2,1],[6,2,2],[8,2,1],[11,2,0],[14,2,-1],[16,2,0],[19,2,1],[22,2,0],[24,6,0]],
        hook:[[0,3,2],[3,3,1],[6,2,2],[8,3,4],[11,3,3],[14,2,2],[16,3,2],[19,3,1],[22,2,0],[24,6,1]]},
      {title:tr('Літо без здачі'),bpm:140,key:'G',scale:'minor',form:'IVCVCBCO',groove:'x.x..x..x.x..x..',
        verse:'Gm Eb Bb F Gm Eb F F',chorus:'Eb F Gm Bb Eb F Gm Gm',bridge:'Cm Gm Eb F',end:'Eb F Gm Gm',
        tune:[[0,4,1],[4,2,1],[6,4,0],[10,2,1],[12,4,2],[16,4,1],[20,2,0],[22,2,-1],[24,6,0]],
        hook:[[0,2,0],[2,2,2],[4,4,4],[8,2,3],[10,2,2],[12,4,1],[16,2,1],[18,2,2],[20,4,3],[24,6,1]]},
      {title:tr('Зупинка на вимогу'),bpm:132,key:'C',scale:'minor',form:'IVCVCBCO',groove:'x..x..x.x..x..x.',
        verse:'Cm Ab Eb Bb Cm Ab Bb Bb',chorus:'Ab Bb Cm Eb Ab Bb Cm Cm',bridge:'Fm Cm Ab Bb',end:'Ab Bb Cm Cm',
        tune:[[0,3,0],[3,3,0],[6,2,1],[8,6,2],[16,3,1],[19,3,1],[22,2,2],[24,6,0]],
        hook:[[0,4,4],[4,2,2],[6,2,3],[8,4,4],[12,4,2],[16,4,3],[20,2,1],[22,2,2],[24,6,0]]},
    ]}
]

const fits=(when:When|undefined,hour:number,weather:string)=>when===undefined||
  (when==='morning'?hour>=5&&hour<10:when==='day'?hour>=10&&hour<17:when==='evening'?hour>=17&&hour<22:
    when==='night'?hour>=22||hour<5:when==='rain'?weather==='Rain'||weather==='Storm':
    when==='mist'?weather==='Mist':weather==='Clear'&&hour>=9&&hour<19)

// A line for this hour and weather, avoiding the ones just used.
export function hostLine(station:Station,hour:number,weather:string,used:readonly string[],random:()=>number){
  const fitting=station.lines.filter(([,when])=>fits(when,hour,weather)).map(([text])=>text)
  const fresh=fitting.filter(text=>!used.includes(text)),pool=fresh.length?fresh:fitting
  return pool[Math.floor(random()*pool.length)]
}
