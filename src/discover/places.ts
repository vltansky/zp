import {tr} from '../i18n.ts'
import {album} from '../album.ts'
import {gate} from '../childRail/plan.ts'
import type {Point} from '../types.ts'

export const kinds={history:tr('Історія'),monument:tr('Пам’ятник'),building:tr('Архітектура'),leisure:tr('Дозвілля')}
// A place worth finding by simply passing it. A new one is an entry here with
// its row in docs/discoveries.md: nothing else in the game knows single places.
export interface Discovery{
  id:string
  kind:keyof typeof kinds
  title:string
  // For the diary while the place is unknown. It names no address.
  hint:string
  // Only facts with a source below, and none about anything after summer 2016.
  story:readonly string[]
  // One point, or a line for something long.
  at:readonly Point[]
  // Metres from it that count as being there.
  reach:number
  source:readonly [name:string,url:string][]
}
// The camera hunt already knows where some of them stand.
const shared=(id:string)=>{
  const {title,hint,at}=album.find(f=>f.id===id)!
  return {id,title,hint,at}
}
const portal='zaporizhzhia.city'
const wiki=tr('Вікіпедія')
export const discoveries:readonly Discovery[]=[
  {...shared('clock'),kind:'monument',reach:34,story:[
    tr('Годинник відкрили 14 лютого 2002 року, а куранти озвалися 13 січня 2003-го. Відтоді він щогодини грає уривок пісні.'),
    tr('Задумували звичайні міські куранти. Закоханим годинник дістався сам: молодята почали фотографуватися біля нього в день весілля.')],
    source:[[portal,'https://zaporizhzhia.city/places/chasy-vlyublennyh'],[wiki,'https://uk.wikipedia.org/wiki/%D0%91%D1%83%D0%BB%D1%8C%D0%B2%D0%B0%D1%80_%D0%A8%D0%B5%D0%B2%D1%87%D0%B5%D0%BD%D0%BA%D0%B0_(%D0%97%D0%B0%D0%BF%D0%BE%D1%80%D1%96%D0%B6%D0%B6%D1%8F)']]},
  {id:'spire',kind:'monument',title:tr('Запоріжжя промислове'),hint:tr('Перехрестя двох головних проспектів. Щось гостре й блискуче, вкрите шматками металу.'),
    at:[[-465.94,-862.21]],reach:32,story:[
      tr('Восьмиметровий сталевий шпиль поставили 2002 року, коли завершили довгу реконструкцію.'),
      tr('Пластини на ньому — зразки того, що плавить місто: сталь, чавун, алюміній і титан.')],
    source:[[portal,'https://zaporizhzhia.city/places/stella-zaporozhe-promyshlennoe']]},
  {...shared('steelworker'),kind:'monument',reach:32,story:[
    tr('Пам’ятник поставили в листопаді 1963 року, до 30-річчя «Запоріжсталі». Автор — скульптор Іван Носенко.'),
    tr('Сталевар затуляє очі від полум’я печі. Постать важка на вигляд, але зроблена не з металу, а з цегли та бетону.')],
    source:[[portal,'https://zaporizhzhia.city/places/pamyatnik-stalevaru']]},
  // Inside the horseshoe: from the street it looks like any other house.
  {...shared('round-house'),kind:'building',reach:62,story:[
    tr('Будинок звели в 1933–1937 роках для працівників «Запоріжсталі». Проєкт вели архітектори Г. Орлов і В. Лавров.'),
    tr('У ньому 468 квартир і 14 наскрізних під’їздів: у двір можна пройти просто крізь дім.')],
    source:[[portal,'https://zaporizhzhia.city/places/kruglyy-dom'],[wiki,'https://uk.wikipedia.org/wiki/%D0%A1%D0%BE%D1%86%D0%BC%D1%96%D1%81%D1%82%D0%BE_(%D0%97%D0%B0%D0%BF%D0%BE%D1%80%D1%96%D0%B6%D0%B6%D1%8F)']]},
  {...shared('dam'),kind:'history',reach:40,story:[
    tr('Будувати почали 15 березня 1927 року, а перший гідроагрегат запрацював 10 жовтня 1932-го.'),
    tr('Вода піднялася й накрила Дніпровські пороги. Уже 1933 року тут шлюзом пройшли перші судна.')],
    source:[[wiki,'https://uk.wikipedia.org/wiki/%D0%94%D0%BD%D1%96%D0%BF%D1%80%D0%BE%D0%B2%D1%81%D1%8C%D0%BA%D0%B0_%D0%93%D0%95%D0%A1']]},
  {...shared('cascade'),kind:'leisure',reach:42,story:[
    tr('Колись тут було село Вознесенка. Його ім’я лишилося в назві парку й району.'),
    tr('Тепер тут сходи, вода між ними й арка-веселка на оглядовому майданчику нагорі.')],
    source:[[portal,'https://zaporizhzhia.city/places/kaskad-fontanov-rajduga']]},
  {id:'sviatoslav',kind:'monument',title:tr('Князь Святослав'),hint:tr('Воїн біля ставка у Вознесенівському парку.'),
    at:[[577.91,1846.13]],reach:30,story:[
      tr('П’ятиметрову бронзову постать відкрили 2005 року.'),
      tr('Князь загинув 972 року біля Дніпровських порогів. Де саме, невідомо, і це місце — одне з можливих.')],
    source:[[portal,'https://zaporizhzhia.city/places/kaskad-fontanov-rajduga']]},
  {...shared('circus'),kind:'leisure',reach:72,story:[
    tr('Будувати цирк почали 1966 року, а відкрили 1972-го. Під куполом 1593 місця.')],
    source:[[tr('Енциклопедія сучасної України'),'https://www.esu.com.ua/article-15436']]},
  {id:'philharmonic',kind:'leisure',title:tr('Філармонія'),hint:tr('Шість високих колон на Соборному, між ними великі вікна.'),
    at:[[-724.8,-1056.3]],reach:50,story:[
      tr('Філармонія з’явилася в січні 1939 року, у ній працювало 17 артистів. Довгий час власної зали не було, тож виступали в чужих.'),
      tr('Цей будинок звели 1953 року за проєктом Георгія Вегмана.')],
    source:[[wiki,'https://uk.wikipedia.org/wiki/%D0%97%D0%B0%D0%BF%D0%BE%D1%80%D1%96%D0%B7%D1%8C%D0%BA%D0%B0_%D0%BE%D0%B1%D0%BB%D0%B0%D1%81%D0%BD%D0%B0_%D1%84%D1%96%D0%BB%D0%B0%D1%80%D0%BC%D0%BE%D0%BD%D1%96%D1%8F']]},
  {id:'station',kind:'building',title:tr('Запоріжжя I'),hint:tr('Звідси місто починається для тих, хто приїхав поїздом.'),
    at:[[5784,6098]],reach:78,story:[
      tr('Регулярні поїзди пішли звідси 15 листопада 1873 року. Станція тоді звалася Олександрівськ I.'),
      tr('Нинішній вокзал відкрили 25 вересня 1954 року. Будівництво затягнулося, тому на скульптурі фасаду залишився 1953-й.')],
    source:[[wiki,'https://uk.wikipedia.org/wiki/%D0%97%D0%B0%D0%BF%D0%BE%D1%80%D1%96%D0%B6%D0%B6%D1%8F-1']]},
  {id:'children-railway',kind:'leisure',title:tr('Дитяча залізниця'),hint:tr('Ворота до справжньої залізниці, тільки вужчої. Шукайте недалеко від вокзалу.'),
    at:[gate.p],reach:42,story:[
      tr('Першу чергу відкрили 19 травня 1972 року. Тут школярі вчаться залізничної справи й самі ведуть рух.'),
      tr('Є навіть власний тунель на 80 метрів. Його збудували 1990 року під насипаним пагорбом.')],
    source:[[wiki,'https://uk.wikipedia.org/wiki/%D0%97%D0%B0%D0%BF%D0%BE%D1%80%D1%96%D0%B7%D1%8C%D0%BA%D0%B0_%D0%B4%D0%B8%D1%82%D1%8F%D1%87%D0%B0_%D0%B7%D0%B0%D0%BB%D1%96%D0%B7%D0%BD%D0%B8%D1%86%D1%8F']]},
  {id:'sich',kind:'history',title:tr('Запорозька Січ'),hint:tr('Дерев’яна фортеця з вежами на острові.'),
    at:[[-2621,-816]],reach:60,story:[
      tr('Це не давня Січ, а її відтворення. Перший камінь заклали 14 жовтня 2004 року, а офіційно комплекс відкрили 14 жовтня 2009-го, на Покрову.'),
      tr('Усередині церква Покрови, курені, канцелярія, порохівня й школа. Зовні — корчма, кузня й гончарня.')],
    source:[[wiki,'https://uk.wikipedia.org/wiki/%D0%86%D1%81%D1%82%D0%BE%D1%80%D0%B8%D0%BA%D0%BE-%D0%BA%D1%83%D0%BB%D1%8C%D1%82%D1%83%D1%80%D0%BD%D0%B8%D0%B9_%D0%BA%D0%BE%D0%BC%D0%BF%D0%BB%D0%B5%D0%BA%D1%81_%C2%AB%D0%97%D0%B0%D0%BF%D0%BE%D1%80%D0%BE%D0%B7%D1%8C%D0%BA%D0%B0_%D0%A1%D1%96%D1%87%C2%BB']]}
]
