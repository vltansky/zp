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
  // Off the beaten track: the diary counts it and
  // gives the hint last, once the others are found. No map shows it.
  hidden?:true
}
// The camera hunt already knows where some of them stand.
const shared=(id:string)=>{
  const {title,hint,at}=album.find(f=>f.id===id)!
  return {id,title,hint,at}
}
const portal='zaporizhzhia.city'
const wiki=tr('Вікіпедія')
const reserve=tr('Заповідник «Хортиця»')
const avenue='https://uk.wikipedia.org/wiki/%D0%A1%D0%BE%D0%B1%D0%BE%D1%80%D0%BD%D0%B8%D0%B9_%D0%BF%D1%80%D0%BE%D1%81%D0%BF%D0%B5%D0%BA%D1%82_(%D0%97%D0%B0%D0%BF%D0%BE%D1%80%D1%96%D0%B6%D0%B6%D1%8F)'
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
    source:[[wiki,'https://uk.wikipedia.org/wiki/%D0%86%D1%81%D1%82%D0%BE%D1%80%D0%B8%D0%BA%D0%BE-%D0%BA%D1%83%D0%BB%D1%8C%D1%82%D1%83%D1%80%D0%BD%D0%B8%D0%B9_%D0%BA%D0%BE%D0%BC%D0%BF%D0%BB%D0%B5%D0%BA%D1%81_%C2%AB%D0%97%D0%B0%D0%BF%D0%BE%D1%80%D0%BE%D0%B7%D1%8C%D0%BA%D0%B0_%D0%A1%D1%96%D1%87%C2%BB']]},
  {id:'magar-theatre',kind:'leisure',title:tr('Театр імені Магара'),hint:tr('Театр на початку Соборного, ближче до вокзалу.'),
    at:[[5281,4110]],reach:46,story:[
      tr('Театр заснували 5 березня 1929 року в Києві. У Запоріжжі він працює з 1944-го.'),
      tr('Цей будинок звели 1953 року. Тепер він пам’ятка архітектури.')],
    source:[[wiki,'https://uk.wikipedia.org/wiki/%D0%97%D0%B0%D0%BF%D0%BE%D1%80%D1%96%D0%B7%D1%8C%D0%BA%D0%B8%D0%B9_%D0%B0%D0%BA%D0%B0%D0%B4%D0%B5%D0%BC%D1%96%D1%87%D0%BD%D0%B8%D0%B9_%D0%BE%D0%B1%D0%BB%D0%B0%D1%81%D0%BD%D0%B8%D0%B9_%D1%83%D0%BA%D1%80%D0%B0%D1%97%D0%BD%D1%81%D1%8C%D0%BA%D0%B8%D0%B9_%D0%BC%D1%83%D0%B7%D0%B8%D1%87%D0%BD%D0%BE-%D0%B4%D1%80%D0%B0%D0%BC%D0%B0%D1%82%D0%B8%D1%87%D0%BD%D0%B8%D0%B9_%D1%82%D0%B5%D0%B0%D1%82%D1%80_%D1%96%D0%BC%D0%B5%D0%BD%D1%96_%D0%92%D0%BE%D0%BB%D0%BE%D0%B4%D0%B8%D0%BC%D0%B8%D1%80%D0%B0_%D0%9C%D0%B0%D0%B3%D0%B0%D1%80%D0%B0']]},
  {id:'dovzhenko',kind:'leisure',title:tr('Кінотеатр імені Довженка'),hint:tr('Кінотеатр на Соборному з ім’ям режисера.'),
    at:[[1738,884]],reach:40,story:[
      tr('Відкрився 20 квітня 1964 року. Це був перший широкоформатний кінотеатр міста.')],
    source:[[wiki,avenue]]},
  {id:'ukraina',kind:'building',title:tr('Універмаг «Україна»'),hint:tr('П’ять поверхів крамниць на Соборному, названих на честь країни.'),
    at:[[1553.2,828]],reach:62,story:[
      tr('П’ятиповерховий універмаг будували з 1959 до 1963 року. У 2004-му його оновили.')],
    source:[[wiki,avenue]]},
  {id:'library',kind:'history',title:tr('Обласна бібліотека'),hint:tr('Палац книги на Соборному. Книжок тут більше, ніж мешканців у місті.'),
    at:[[4251.7,2645.8]],reach:55,story:[
      tr('Першого читача міська бібліотека прийняла 15 січня 1905 року, коли місто ще звалося Олександрівськом.'),
      tr('Старе зібрання згоріло під час Другої світової. Бібліотека запрацювала знову 17 жовтня 1943 року, за три дні після звільнення міста.'),
      tr('У цей будинок вона переїхала в жовтні 1977-го. Його називали Палацом книги.')],
    source:[[wiki,'https://uk.wikipedia.org/wiki/%D0%97%D0%B0%D0%BF%D0%BE%D1%80%D1%96%D0%B7%D1%8C%D0%BA%D0%B0_%D0%BE%D0%B1%D0%BB%D0%B0%D1%81%D0%BD%D0%B0_%D1%83%D0%BD%D1%96%D0%B2%D0%B5%D1%80%D1%81%D0%B0%D0%BB%D1%8C%D0%BD%D0%B0_%D0%BD%D0%B0%D1%83%D0%BA%D0%BE%D0%B2%D0%B0_%D0%B1%D1%96%D0%B1%D0%BB%D1%96%D0%BE%D1%82%D0%B5%D0%BA%D0%B0']]},
  {id:'local-museum',kind:'history',title:tr('Краєзнавчий музей'),hint:tr('Ріг Троїцької в старому місті. Будинок із круглим рогом і парними колонами.'),
    at:[[5478,4062]],reach:42,story:[
      tr('Музей заснував 1921 року Яків Новицький і став його першим директором.'),
      tr('Будинок 1915 року належав земській управі. Експозиція тут відкрилася 1991-го.')],
    source:[[wiki,'https://uk.wikipedia.org/wiki/%D0%97%D0%B0%D0%BF%D0%BE%D1%80%D1%96%D0%B7%D1%8C%D0%BA%D0%B8%D0%B9_%D0%BE%D0%B1%D0%BB%D0%B0%D1%81%D0%BD%D0%B8%D0%B9_%D0%BA%D1%80%D0%B0%D1%94%D0%B7%D0%BD%D0%B0%D0%B2%D1%87%D0%B8%D0%B9_%D0%BC%D1%83%D0%B7%D0%B5%D0%B9']]},
  {id:'puppet-theatre',kind:'leisure',title:tr('Театр ляльок'),hint:tr('Колони, високі вікна й дуже маленькі артисти.'),
    at:[[5444,3622]],reach:42,story:[
      tr('Театр 1939 року заснувала режисерка Надія Копп. Перша повоєнна вистава, «Гусенятко», відбулася 15 січня 1946-го.'),
      tr('Сюди театр переїхав 1986 року. До того в будинку був Палац піонерів.')],
    source:[[wiki,'https://uk.wikipedia.org/wiki/%D0%97%D0%B0%D0%BF%D0%BE%D1%80%D1%96%D0%B7%D1%8C%D0%BA%D0%B8%D0%B9_%D0%BE%D0%B1%D0%BB%D0%B0%D1%81%D0%BD%D0%B8%D0%B9_%D1%82%D0%B5%D0%B0%D1%82%D1%80_%D0%BB%D1%8F%D0%BB%D1%8C%D0%BE%D0%BA']]},
  {id:'cossack-museum',kind:'history',title:tr('Музей запорозького козацтва'),hint:tr('Низький музей на Хортиці, над самим Дніпром.'),
    at:[[-2882,-1140]],reach:62,story:[
      tr('Проєкт затвердили в грудні 1970 року, а відкрили музей аж 14 жовтня 1983-го. У 1978-му будівництво взагалі зупинялося.'),
      tr('Спершу він розповідав про історію всього міста, а козацьким став пізніше.')],
    source:[[wiki,'https://uk.wikipedia.org/wiki/%D0%9C%D1%83%D0%B7%D0%B5%D0%B9_%D1%96%D1%81%D1%82%D0%BE%D1%80%D1%96%D1%97_%D0%B7%D0%B0%D0%BF%D0%BE%D1%80%D0%BE%D0%B7%D1%8C%D0%BA%D0%BE%D0%B3%D0%BE_%D0%BA%D0%BE%D0%B7%D0%B0%D1%86%D1%82%D0%B2%D0%B0']]},
  {id:'life-fountain',kind:'monument',title:tr('Фонтан життя'),hint:tr('Площа Маяковського. Велика куля, а навколо неї вісім історій.'),
    at:[[1400.3,519.5]],reach:32,story:[
      tr('Фонтан відкрили 14 жовтня 2004 року. Його спроєктував скульптор Петро Антип.'),
      tr('Навколо кулі козак Мамай, чумаки, берегиня, скіфи й мисливець. Композиція нагорі присвячена ліквідаторам аварії на Чорнобильській станції.')],
    source:[[portal,'https://zaporizhzhia.city/places/fontan-zhizni']]},
  {id:'slavutych',kind:'leisure',title:tr('Славутич-Арена'),hint:tr('Найбільші трибуни міста.'),
    at:[[-956,-1034]],reach:80,story:[
      tr('Стадіон на цьому місці відкрили ще 2 травня 1938 року. Після перебудови 1973-го він уміщував 27 тисяч глядачів.'),
      tr('Нову арену на 11 883 місця відкрили 29 липня 2006 року. На перший матч, «Металург» проти київського «Динамо», квитки розкупили за два дні до гри.')],
    source:[[wiki,'https://uk.wikipedia.org/wiki/%D0%A1%D0%BB%D0%B0%D0%B2%D1%83%D1%82%D0%B8%D1%87-%D0%90%D1%80%D0%B5%D0%BD%D0%B0']]},
  {id:'mamay',hidden:true,kind:'monument',title:tr('Козак Мамай'),hint:tr('Він грає на бандурі там, де з мосту з’їжджають на острів.'),
    at:[[-2688,936]],reach:26,story:[
      tr('Гранітного козака з бандурою поставили на Хортиці 2009 року.'),
      tr('За легендою, справжній Мамай народився на острові 1509-го, тож пам’ятник з’явився до його 500-річчя.')],
    source:[[portal,'https://zaporizhzhia.city/places/pamyatnik-kazaku-mamayu']]},
  {id:'lovers-stairs',hidden:true,kind:'leisure',title:tr('Сходи закоханих'),hint:tr('Довгі сходи до води з круглою альтанкою посередині.'),
    at:[[-1809.55,1828.81],[-1829.13,1813.95],[-1873.94,1779.94]],reach:16,story:[
      tr('Тут 168 сходинок. Назву дали молодята, які приїжджали сюди фотографуватися на весілля.')],
    source:[[reserve,'https://hortica.zp.ua/ua/guide/center/260-stairs']]},
  {id:'pysanka',hidden:true,kind:'monument',title:tr('Українська писанка'),hint:tr('Кам’яне яйце на Хортиці.'),
    at:[[-1830.6,1976.3]],reach:20,story:[
      tr('Півтораметрову писанку з граніту Янцівського кар’єру поставили 2007 року.'),
      tr('Кажуть, вона допомагає тим, хто мріє про родинний затишок і дітей.')],
    source:[[portal,'https://zaporizhzhia.city/news/nezvicni-pamatniki-ta-skulpturi']]},
  {id:'swallow-nest',hidden:true,kind:'building',title:tr('Ластівчине гніздо'),hint:tr('Біла альтанка на скелі над Старим Дніпром.'),
    at:[[-4187.6,1714.2]],reach:26,story:[
      tr('Дві такі альтанки збудували 1935 року разом із профілакторієм «Запоріжсталі». Одну зруйнувала Друга світова, ця вціліла.')],
    source:[[portal,'https://zaporizhzhia.city/news/u-zaporizhzhi-znahoditsya-unikalne-bilosnizhne-gnizdo-lastivki']]}
]
