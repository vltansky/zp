import {tr} from '../i18n.ts'
import {album} from '../album.ts'
import {gate} from '../childRail/plan.ts'
import type {Point} from '../types.ts'

export const kinds={history:tr('Історія'),monument:tr('Пам’ятник'),building:tr('Архітектура'),leisure:tr('Дозвілля')}
// A place that tells its story to whoever comes by, or from the map. A new one is an entry here with
// its row in docs/discoveries.md: nothing else in the game knows single places.
export interface Discovery{
  id:string
  kind:keyof typeof kinds
  title:string
  // What the player sees there, in a line.
  hint:string
  // Only facts with a source below, and none about anything after summer 2016.
  story:readonly string[]
  // One point, or a line for something long.
  at:readonly Point[]
  // Where its sign stands, if the nearest path leads to the back of the building.
  sign?:Point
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
  {...shared('circus'),kind:'leisure',sign:[1880.9,444.6],reach:72,story:[
    tr('Будувати цирк почали 1966 року, а відкрили 1972-го. Під куполом 1593 місця.')],
    source:[[tr('Енциклопедія сучасної України'),'https://www.esu.com.ua/article-15436']]},
  {id:'philharmonic',kind:'leisure',title:tr('Філармонія'),hint:tr('Шість високих колон на Соборному, між ними великі вікна.'),
    at:[[-724.8,-1056.3]],sign:[-701,-1079.2],reach:50,story:[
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
    at:[[1553.2,828]],sign:[1594.2,802.2],reach:62,story:[
      tr('П’ятиповерховий універмаг будували з 1959 до 1963 року. У 2004-му його оновили.')],
    source:[[wiki,avenue]]},
  {id:'library',kind:'history',title:tr('Обласна бібліотека'),hint:tr('Палац книги на Соборному. Книжок тут більше, ніж мешканців у місті.'),
    at:[[4251.7,2645.8]],reach:55,story:[
      tr('Першого читача міська бібліотека прийняла 15 січня 1905 року, коли місто ще звалося Олександрівськом.'),
      tr('Старе зібрання згоріло під час Другої світової. Бібліотека запрацювала знову 17 жовтня 1943 року, за три дні після звільнення міста.'),
      tr('У цей будинок вона переїхала в жовтні 1977-го. Його називали Палацом книги.')],
    source:[[wiki,'https://uk.wikipedia.org/wiki/%D0%97%D0%B0%D0%BF%D0%BE%D1%80%D1%96%D0%B7%D1%8C%D0%BA%D0%B0_%D0%BE%D0%B1%D0%BB%D0%B0%D1%81%D0%BD%D0%B0_%D1%83%D0%BD%D1%96%D0%B2%D0%B5%D1%80%D1%81%D0%B0%D0%BB%D1%8C%D0%BD%D0%B0_%D0%BD%D0%B0%D1%83%D0%BA%D0%BE%D0%B2%D0%B0_%D0%B1%D1%96%D0%B1%D0%BB%D1%96%D0%BE%D1%82%D0%B5%D0%BA%D0%B0']]},
  {id:'local-museum',kind:'history',title:tr('Краєзнавчий музей'),hint:tr('Ріг Троїцької в старому місті. Будинок із круглим рогом і парними колонами.'),
    at:[[5478,4062]],sign:[5490,4072.6],reach:42,story:[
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
  {id:'mamay',kind:'monument',title:tr('Козак Мамай'),hint:tr('Він грає на бандурі там, де з мосту з’їжджають на острів.'),
    at:[[-2688,936]],reach:26,story:[
      tr('Гранітного козака з бандурою поставили на Хортиці 2009 року.'),
      tr('За легендою, справжній Мамай народився на острові 1509-го, тож пам’ятник з’явився до його 500-річчя.')],
    source:[[portal,'https://zaporizhzhia.city/places/pamyatnik-kazaku-mamayu']]},
  {id:'lovers-stairs',kind:'leisure',title:tr('Сходи закоханих'),hint:tr('Довгі сходи до води з круглою альтанкою посередині.'),
    at:[[-1809.55,1828.81],[-1829.13,1813.95],[-1873.94,1779.94]],reach:16,story:[
      tr('Тут 168 сходинок. Назву дали молодята, які приїжджали сюди фотографуватися на весілля.')],
    source:[[reserve,'https://hortica.zp.ua/ua/guide/center/260-stairs']]},
  {id:'pysanka',kind:'monument',title:tr('Українська писанка'),hint:tr('Кам’яне яйце на Хортиці.'),
    at:[[-1830.6,1976.3]],reach:20,story:[
      tr('Півтораметрову писанку з граніту Янцівського кар’єру поставили 2007 року.'),
      tr('Кажуть, вона допомагає тим, хто мріє про родинний затишок і дітей.')],
    source:[[portal,'https://zaporizhzhia.city/news/nezvicni-pamatniki-ta-skulpturi']]},
  {id:'swallow-nest',kind:'building',title:tr('Ластівчине гніздо'),hint:tr('Біла альтанка на скелі над Старим Дніпром.'),
    at:[[-4187.6,1714.2]],reach:26,story:[
      tr('Дві такі альтанки збудували 1935 року разом із профілакторієм «Запоріжсталі». Одну зруйнувала Друга світова, ця вціліла.')],
    source:[[portal,'https://zaporizhzhia.city/news/u-zaporizhzhi-znahoditsya-unikalne-bilosnizhne-gnizdo-lastivki']]},
  {id:'oak',kind:'history',title:tr('Запорізький дуб'),hint:tr('Старезний дуб у Верхній Хортиці.'),
    at:[[-8285,-2357]],reach:40,story:[
      tr('Дубові понад 700 років, стовбур завтовшки 6,32 метра в обхваті.'),
      tr('За переказом, 1789 року під ним поставили намети перші меноніти-переселенці. 24 травня 1972 року дерево стало пам’яткою природи.')],
    source:[[wiki,'https://uk.wikipedia.org/wiki/%D0%97%D0%B0%D0%BF%D0%BE%D1%80%D1%96%D0%B7%D1%8C%D0%BA%D0%B8%D0%B9_%D0%B4%D1%83%D0%B1']]},
  {id:'preobrazhensky-bridge',kind:'building',title:tr('Мости Преображенського'),hint:tr('Арки над Новим Дніпром: угорі потяги, під ними машини.'),
    at:[[-1614.69,342.29],[-1913,503],[-2211.92,663.49]],reach:30,story:[
      tr('Мости будували три роки й відкрили 31 грудня 1952-го. Сталі бракувало, тому арки зробили з монолітного залізобетону.'),
      tr('Міст через Новий Дніпро має 560 метрів завдовжки й 54 заввишки. До 1974 року це був найдовший арковий міст України.')],
    source:[[wiki,'https://uk.wikipedia.org/wiki/%D0%9C%D0%BE%D1%81%D1%82%D0%B8_%D0%9F%D1%80%D0%B5%D0%BE%D0%B1%D1%80%D0%B0%D0%B6%D0%B5%D0%BD%D1%81%D1%8C%D0%BA%D0%BE%D0%B3%D0%BE']]},
  {id:'arch-bridge',kind:'building',title:tr('Арковий міст'),hint:tr('Сталева арка між правим берегом і Хортицею.'),
    at:[[-3607.87,-1471.71],[-3570,-1320],[-3533.54,-1169.84]],reach:30,story:[
      tr('Міст будували з 21 квітня 1971 року й відкрили 28 червня 1974-го. Він забрав у мостів Преображенського звання найдовшого аркового в Україні.'),
      tr('З 1975 до 2001 року ним ходили тролейбуси.')],
    source:[[wiki,'https://uk.wikipedia.org/wiki/%D0%90%D1%80%D0%BA%D0%BE%D0%B2%D0%B8%D0%B9_%D0%BC%D1%96%D1%81%D1%82_%D1%83_%D0%97%D0%B0%D0%BF%D0%BE%D1%80%D1%96%D0%B6%D0%B6%D1%96']]},
  {id:'pokrovsky-cathedral',kind:'building',title:tr('Свято-Покровський собор'),hint:tr('Золоті бані над старим Олександрівськом.'),
    at:[[5453,4360]],reach:45,story:[
      tr('Перша церква стояла тут 1778 року. Кам’яний собор із п’ятьма банями й дзвіницею на 44 метри заклали 1886-го й відкрили 1890-го.'),
      tr('У 1930-х його зруйнували. Відбудувати вирішили 1993 року, а 14 жовтня 2007-го новий собор заввишки 53 метри освятили.')],
    source:[[wiki,'https://uk.wikipedia.org/wiki/%D0%A1%D0%B2%D1%8F%D1%82%D0%BE-%D0%9F%D0%BE%D0%BA%D1%80%D0%BE%D0%B2%D1%81%D1%8C%D0%BA%D0%B8%D0%B9_%D0%BA%D0%B0%D1%84%D0%B5%D0%B4%D1%80%D0%B0%D0%BB%D1%8C%D0%BD%D0%B8%D0%B9_%D1%81%D0%BE%D0%B1%D0%BE%D1%80_(%D0%97%D0%B0%D0%BF%D0%BE%D1%80%D1%96%D0%B6%D0%B6%D1%8F)']]},
  {id:'choral-synagogue',kind:'building',title:tr('Хоральна синагога'),hint:tr('Синагога старого Олександрівська.'),
    at:[[5419,4123]],reach:26,story:[
      tr('Синагогу збудували 1898 року, а з 1909-го вона була головною в місті.'),
      tr('Її називали синагогою Лещинського, за ім’ям старости громади Якова Лещинського.')],
    source:[[wiki,'https://uk.wikipedia.org/wiki/%D0%97%D0%B0%D0%BF%D0%BE%D1%80%D1%96%D0%B7%D1%8C%D0%BA%D0%B0_%D1%85%D0%BE%D1%80%D0%B0%D0%BB%D1%8C%D0%BD%D0%B0_%D1%81%D0%B8%D0%BD%D0%B0%D0%B3%D0%BE%D0%B3%D0%B0']]},
  {id:'niebuhr-mill',kind:'history',title:tr('Млин Нібура'),hint:tr('Цегляний млин у старому місті.'),
    at:[[5859,5476]],reach:40,story:[
      tr('Млин Германа Нібура збудували у 1893–1895 роках. Частину обладнання привезли з Німеччини та Швейцарії, а працювали тут 25 людей.'),
      tr('З 2015 року тут творчий простір «Млин».')],
    source:[[wiki,'https://uk.wikipedia.org/wiki/%D0%9C%D0%BB%D0%B8%D0%BD_%D0%93%D0%B5%D1%80%D0%BC%D0%B0%D0%BD%D0%B0_%D0%9D%D1%96%D0%B1%D1%83%D1%80%D0%B0_(%D0%97%D0%B0%D0%BF%D0%BE%D1%80%D1%96%D0%B6%D0%B6%D1%8F)']]},
  {id:'narodnyi-dim',kind:'history',title:tr('Народний дім'),hint:tr('Тут місто дивилося кіно ще до «Довженка».'),
    at:[[4938,3858]],reach:36,story:[
      tr('Дім збудувала міська дума у 1901–1902 роках. Тут читали лекції, ставили вистави й показували кіно.'),
      tr('1917 року тут мала кімнату «Просвіта», а 1920-го відкрився музей з архівом, яким керував історик Яків Новицький. Кінотеатр працював до 1990-го.')],
    source:[[wiki,'https://uk.wikipedia.org/wiki/%D0%91%D1%83%D0%B4%D0%B8%D0%BD%D0%BE%D0%BA_%D0%BD%D0%B0%D1%80%D0%BE%D0%B4%D0%BD%D0%BE%D0%B3%D0%BE_%D0%B4%D0%BE%D0%BC%D1%83_(%D0%97%D0%B0%D0%BF%D0%BE%D1%80%D1%96%D0%B6%D0%B6%D1%8F)']]},
  {id:'oak-grove',kind:'leisure',title:tr('Дубовий гай'),hint:tr('Парк серед старих дубів біля Дніпра.'),
    at:[[4569,4209]],reach:70,story:[
      tr('Парк відкрили 1 травня 1959 року. Окремим дубам тут близько 250 років.'),
      tr('Затока й русло Мокрої Московки ділять його на три частини.')],
    source:[[wiki,'https://uk.wikipedia.org/wiki/%D0%94%D1%83%D0%B1%D0%BE%D0%B2%D0%B8%D0%B9_%D0%93%D0%B0%D0%B9_(%D0%BF%D0%B0%D1%80%D0%BA)']]},
  {id:'botanical-garden',kind:'leisure',title:tr('Ботанічний сад'),hint:tr('Сад, який посадили школярі.'),
    at:[[6587,1482]],reach:60,story:[
      tr('Сад закладали міські школярі: рішення ухвалили 18 березня 1958 року, а садити почали восени.'),
      tr('Тут 20 теплиць загальною площею 2000 квадратних метрів.')],
    source:[[wiki,'https://uk.wikipedia.org/wiki/%D0%97%D0%B0%D0%BF%D0%BE%D1%80%D1%96%D0%B7%D1%8C%D0%BA%D0%B8%D0%B9_%D0%BC%D1%96%D1%81%D1%8C%D0%BA%D0%B8%D0%B9_%D0%B4%D0%B8%D1%82%D1%8F%D1%87%D0%B8%D0%B9_%D0%B1%D0%BE%D1%82%D0%B0%D0%BD%D1%96%D1%87%D0%BD%D0%B8%D0%B9_%D1%81%D0%B0%D0%B4']]},
  {id:'sobornyi-151',kind:'building',title:tr('Соборний, 151'),hint:tr('Житловий будинок, який потрапив у кіно.'),
    at:[[1225,505]],sign:[1240.9,489],reach:62,story:[
      tr('Будинок звели у 1953–1955 роках для працівників «Запоріжсталі» за проєктом Георгія Вегмана.'),
      tr('Його видно у фільмі «Весна на Зарічній вулиці» 1956 року.')],
    source:[[wiki,'https://uk.wikipedia.org/wiki/%D0%96%D0%B8%D1%82%D0%BB%D0%BE%D0%B2%D0%B8%D0%B9_%D0%B1%D1%83%D0%B4%D0%B8%D0%BD%D0%BE%D0%BA_%D0%BD%D0%B0_%D0%A1%D0%BE%D0%B1%D0%BE%D1%80%D0%BD%D0%BE%D0%BC%D1%83_%D0%BF%D1%80%D0%BE%D1%81%D0%BF%D0%B5%D0%BA%D1%82%D1%96,_151_(%D0%97%D0%B0%D0%BF%D0%BE%D1%80%D1%96%D0%B6%D0%B6%D1%8F)']]},
  {id:'festival-square',kind:'leisure',title:tr('Фестивальна площа'),hint:tr('Площа з фонтаном на найвищій точці міста.'),
    at:[[2224,1222]],reach:42,story:[
      tr('Колись це була Вознесенівська гора, найвища точка міста: 87 метрів.'),
      tr('Кольоромузичний фонтан запустили 1 травня 1986 року. У ньому 700 струменів і 280 ламп.')],
    source:[[wiki,'https://uk.wikipedia.org/wiki/%D0%A4%D0%B5%D1%81%D1%82%D0%B8%D0%B2%D0%B0%D0%BB%D1%8C%D0%BD%D0%B0_%D0%BF%D0%BB%D0%BE%D1%89%D0%B0_(%D0%97%D0%B0%D0%BF%D0%BE%D1%80%D1%96%D0%B6%D0%B6%D1%8F)'],['sky.zp.ua','https://sky.zp.ua/ot-pustyrya-do-razruhi-kak-my-poteryali-czentralnuyu-ploshhad-zaporozhya/']]},
  {id:'station-two',kind:'building',title:tr('Запоріжжя II'),hint:tr('Теракотовий вокзал старого Олександрівська.'),
    at:[[5555,3194]],reach:50,story:[
      tr('Станцію відкрили 1904 року як Олександрівськ II. Вокзал із теракотової цегли спроєктував інженер Борис Ріпас.'),
      tr('Запоріжжям II вона стала 7 квітня 1934 року.')],
    source:[[wiki,'https://uk.wikipedia.org/wiki/%D0%97%D0%B0%D0%BF%D0%BE%D1%80%D1%96%D0%B6%D0%B6%D1%8F_II']]},
  {id:'youth-theatre',kind:'leisure',title:tr('Театр молоді'),hint:tr('Театр неподалік від цирку.'),
    at:[[1919,587]],reach:40,story:[
      tr('Театр юного глядача відкрили 20 листопада 1979 року. Театром молоді він став 1988-го.'),
      tr('1994 року трупа зіграла «Мауглі» в Угорщині мовою есперанто.')],
    source:[[wiki,'https://uk.wikipedia.org/wiki/%D0%97%D0%B0%D0%BF%D0%BE%D1%80%D1%96%D0%B7%D1%8C%D0%BA%D0%B8%D0%B9_%D0%B0%D0%BA%D0%B0%D0%B4%D0%B5%D0%BC%D1%96%D1%87%D0%BD%D0%B8%D0%B9_%D1%82%D0%B5%D0%B0%D1%82%D1%80_%D0%BC%D0%BE%D0%BB%D0%BE%D0%B4%D1%96']]},
  {id:'titan-stadium',kind:'leisure',title:tr('Стадіон «Титан»'),hint:tr('Заводський стадіон на 2000 місць.'),
    at:[[4384,-4478]],reach:80,story:[
      tr('Стадіон відкрив 23 травня 1969 року титано-магнієвий комбінат. Звідси й назва.')],
    source:[[wiki,'https://uk.wikipedia.org/wiki/%D0%A2%D0%B8%D1%82%D0%B0%D0%BD_(%D1%81%D1%82%D0%B0%D0%B4%D1%96%D0%BE%D0%BD,_%D0%97%D0%B0%D0%BF%D0%BE%D1%80%D1%96%D0%B6%D0%B6%D1%8F)']]},
  {id:'national-university',kind:'history',title:tr('Запорізький національний університет'),hint:tr('Університет, який почався з учительських курсів.'),
    at:[[5005,3640]],sign:[4987.9,3656.2],reach:45,story:[
      tr('Історія університету почалася з педагогічних курсів, які відкрилися 1 грудня 1921 року.')],
    source:[[wiki,'https://uk.wikipedia.org/wiki/%D0%97%D0%B0%D0%BF%D0%BE%D1%80%D1%96%D0%B7%D1%8C%D0%BA%D0%B8%D0%B9_%D0%BD%D0%B0%D1%86%D1%96%D0%BE%D0%BD%D0%B0%D0%BB%D1%8C%D0%BD%D0%B8%D0%B9_%D1%83%D0%BD%D1%96%D0%B2%D0%B5%D1%80%D1%81%D0%B8%D1%82%D0%B5%D1%82']]},
  {id:'polytechnic',kind:'history',title:tr('Запорізька політехніка'),hint:tr('Інженерів тут учать із 1900 року.'),
    at:[[5573,3558]],sign:[5526,3608],reach:45,story:[
      tr('Усе почалося 1900 року із семикласного механіко-технічного училища. В Україні такого ще не було.')],
    source:[[wiki,'https://uk.wikipedia.org/wiki/%D0%9D%D0%B0%D1%86%D1%96%D0%BE%D0%BD%D0%B0%D0%BB%D1%8C%D0%BD%D0%B8%D0%B9_%D1%83%D0%BD%D1%96%D0%B2%D0%B5%D1%80%D1%81%D0%B8%D1%82%D0%B5%D1%82_%C2%AB%D0%97%D0%B0%D0%BF%D0%BE%D1%80%D1%96%D0%B7%D1%8C%D0%BA%D0%B0_%D0%BF%D0%BE%D0%BB%D1%96%D1%82%D0%B5%D1%85%D0%BD%D1%96%D0%BA%D0%B0%C2%BB']]},
  {id:'zaporizhstal',kind:'history',title:tr('Запоріжсталь'),hint:tr('Заводоуправління великого комбінату на півночі міста.'),
    at:[[4429,-1412]],reach:60,story:[
      tr('Перший чавун доменна піч № 1 дала 16 листопада 1933 року. Мартен запрацював 1935-го, слябінг 1937-го.'),
      tr('1941 року звідси вивезли понад 50 тисяч тонн обладнання й металу. Повний цикл відновили восени 1947-го.')],
    source:[[wiki,'https://uk.wikipedia.org/wiki/%D0%97%D0%B0%D0%BF%D0%BE%D1%80%D1%96%D0%B6%D1%81%D1%82%D0%B0%D0%BB%D1%8C']]},
  {id:'children-hospital',kind:'history',title:tr('Обласна дитяча лікарня'),hint:tr('Лікарня на проспекті Соборному, 70.'),
    at:[[5048.5,3722.2]],reach:45,story:[
      tr('У лютому 1949 року тут відкрили обласну лікарню з дитячим відділенням.'),
      tr('У 1976 році лікарня для дорослих переїхала на Оріхівське шосе, а з дитячого відділення виросла окрема лікарня.')],
    source:[['deti.zp.ua','https://www.deti.zp.ua/page/900168']]},
  {id:'yunist',kind:'leisure',title:tr('Палац спорту «Юність»'),hint:tr('Головна спортивна арена міста.'),
    at:[[1003,1680]],reach:56,story:[
      tr('Палац відкрили в новорічну ніч 31 грудня 1970 року. Трибуни вміщують понад 4000 глядачів.'),
      tr('Символічні ключі отримали олімпійські чемпіони Яків Пункін і Леонід Жаботинський.'),
      tr('1983 року гандболісти ЗІІ виграли тут Кубок IHF.')],
    source:[['zasport.zp.ua','https://zasport.zp.ua/2020/11/10/palats-sportu-yunist-vidznachaye-50-richnij-yuvilej/'],['mig.com.ua','https://mig.com.ua/u-zaporizhzhi-rivno-55-rokiv-tomu-urochysto-vidkryly-holovnu-sportyvnu-arenu-mista/']]},
  {id:'city-council',kind:'building',title:tr('Запорізька міська рада'),hint:tr('Звідси керують містом.'),
    at:[[527,-163]],reach:50,story:[
      tr('Міська рада переїхала до цієї будівлі 1977 року.'),
      tr('До того вона понад 40 років працювала на розі Соборного й Паркового бульвару, а ще раніше в земській управі, де тепер краєзнавчий музей.')],
    source:[['zprz.city','https://zprz.city/news/view/zaporizka-miskrada-pratsyuvala-u-budivli-kraeznavchogo-muzeyu-a-potim-politsii-foto']]},
  {id:'regional-council',kind:'building',title:tr('Обласна адміністрація'),hint:tr('Будівля на Фестивальній, яку прозвали Білим домом.'),
    at:[[2287,1144]],reach:50,story:[
      tr('Будувати почали 1971 року, а в’їхали сюди в березні 1977-го. Містяни прозвали будівлю Білим домом.')],
    source:[['zprz.city','https://zprz.city/news/view/masova-tragediya-shho-naspravdi-stalosya-pid-chas-budivnitstva-zaporizkogo-obkomu-pivstolittya-tomu']]},
  {id:'andriivskyi-cathedral',kind:'building',title:tr('Свято-Андріївський собор'),hint:tr('Собор, який колись був кінотеатром.'),
    at:[[6647,2646],[6637,2712]],sign:[6613,2643.8],reach:42,story:[
      tr('Собор перебудували з кінотеатру 2000 року й освятили 7 січня 2001-го. Дзвіниця має п’ять ярусів.'),
      tr('Бронзового Андрія Первозванного поруч відкрили 24 грудня 2003 року.')],
    source:[[wiki,'https://uk.wikipedia.org/wiki/%D0%A1%D0%B2%D1%8F%D1%82%D0%BE-%D0%90%D0%BD%D0%B4%D1%80%D1%96%D1%97%D0%B2%D1%81%D1%8C%D0%BA%D0%B8%D0%B9_%D0%BA%D0%B0%D1%84%D0%B5%D0%B4%D1%80%D0%B0%D0%BB%D1%8C%D0%BD%D0%B8%D0%B9_%D1%81%D0%BE%D0%B1%D0%BE%D1%80_(%D0%97%D0%B0%D0%BF%D0%BE%D1%80%D1%96%D0%B6%D0%B6%D1%8F)']]},
  {id:'post-office',kind:'building',title:tr('Головпошта'),hint:tr('Пошта, куди ходили дзвонити в інші міста.'),
    at:[[2301,1389]],sign:[2313.4,1364.6],reach:40,story:[
      tr('Головпоштамт відкрили 30 квітня 1967 року. Міжміський переговорний пункт працював цілодобово, а залу прикрасила мозаїка.')],
    source:[['sky.zp.ua','https://sky.zp.ua/ot-pustyrya-do-razruhi-kak-my-poteryali-czentralnuyu-ploshhad-zaporozhya/']]},
  {id:'dss-palace',kind:'building',title:tr('ДК «Дніпроспецсталь»'),hint:tr('Сценічна коробка над дахом нагадує орган.'),
    at:[[429,53]],reach:55,story:[
      tr('Палац заводу «Дніпроспецсталь» відкрили 4 листопада 1977 року. Молоді архітектори переробили типовий проєкт: вертикальні ребра над сценою мають нагадувати орган.'),
      tr('Люстра у фойє з Австрії. Її везли в 17 ящиках.')],
    source:[['dnabb.kyiv.ua','https://dnabb.kyiv.ua/palats-kultury-zhovtnevyy-u-m-zaporizhzhi/'],['061.ua','https://www.061.ua/news/3312875/lustra-iz-avstrii-mebel-iz-vengrii-kak-v-zaporoze-45-let-nazad-stroili-dk-dneprospecstal-foto']]},
  {id:'metalurhiv-palace',kind:'building',title:tr('Палац культури алюмінієвого заводу'),hint:tr('Палац біля проспекту Металургів, знятий у кіно.'),
    at:[[12,-1277]],reach:45,story:[
      tr('Палац відкрили 15 грудня 1952 року. Його збудували працівники заводу на місці зруйнованого будинку культури.'),
      tr('Тут знімали «Весну на Зарічній вулиці».')],
    source:[[wiki,'https://uk.wikipedia.org/wiki/%D0%9F%D1%80%D0%BE%D1%81%D0%BF%D0%B5%D0%BA%D1%82_%D0%9C%D0%B5%D1%82%D0%B0%D0%BB%D1%83%D1%80%D0%B3%D1%96%D0%B2_(%D0%97%D0%B0%D0%BF%D0%BE%D1%80%D1%96%D0%B6%D0%B6%D1%8F)']]},
  {id:'bus-station',kind:'building',title:tr('Автовокзал'),hint:tr('Звідси автобуси їдуть у всі кінці області.'),
    at:[[5627,5064]],sign:[5608.9,5053],reach:45,story:[
      tr('Автовокзал запрацював 15 листопада 1964 року. Тоді звідси вирушало 160 автобусів на добу, а пасажирів було близько п’яти тисяч.'),
      tr('На другому поверсі було кафе, а для довгого чекання мали кімнати відпочинку.')],
    source:[['zprz.city','https://zprz.city/news/view/provintsijnij-nezruchnij-ale-ridnij-chomu-zaporizhtsi-lyublyat-avtovokzal-i-yakim-vin-buv-u-pershij-den-svogo-isnuvannya'],[wiki,'https://uk.wikipedia.org/wiki/%D0%97%D0%B0%D0%BF%D0%BE%D1%80%D1%96%D0%B7%D1%8C%D0%BA%D0%B8%D0%B9_%D0%B0%D0%B2%D1%82%D0%BE%D0%B2%D0%BE%D0%BA%D0%B7%D0%B0%D0%BB']]},
  {id:'kozak-palace',kind:'leisure',title:tr('Козак-Палац'),hint:tr('Зала для виставок і концертів.'),
    at:[[1137,1767]],sign:[1169.9,1733.2],reach:50,story:[
      tr('Виставковий центр відкрили 11 березня 2009 року. До того великі виставки тулилися в палаці спорту та будинках культури.')],
    source:[['zoda.gov.ua','https://www.zoda.gov.ua/news/4913/kozak---palats----nove-mistse-zustrichi-na-vistavkah.html']]},
  {id:'city-mall',kind:'leisure',title:'City Mall',hint:tr('Торговий центр із великою стоянкою.'),
    at:[[3532,3609]],reach:75,story:[
      tr('City Mall відкрили 16 квітня 2011 року. Стоянка розрахована на 800 машин.')],
    source:[['citymall.ua','https://citymall.ua/ua/about']]},
  {id:'aurora-mall',kind:'leisure',title:tr('ТРЦ «Аврора»'),hint:tr('Торговий центр на Соборному.'),
    at:[[4354,2987]],reach:55,story:[
      tr('Центр відкрили 2 листопада 2013 року. Гостей приїхало стільки, що на Соборному в бік вокзалу утворився затор.')],
    source:[['zabor.zp.ua','https://zabor.zp.ua/www/content/v-zaporozhe-otkrytie-avrory-proshlo-s-anshlagom-i-probkami']]},
  {id:'covered-market',kind:'leisure',title:tr('Критий ринок'),hint:tr('Рожева зала з колонами та ряди довкола неї.'),
    at:[[1327,74]],reach:60,story:[
      tr('Критий ринок працює з 1962 року.')],
    source:[['ipne.ws','https://ipne.ws/novosti-zaporozhya/sobytiya-i-fakty/63kp-zaporozhrynok-nuzhdaetsya-v-modernizatsii/']]},
  {id:'horse-theatre',kind:'leisure',title:tr('Кінний театр'),hint:tr('Козаки на конях, шаблі й степ довкола.'),
    at:[[1847,5606]],reach:45,story:[
      tr('Театр «Запорозькі козаки» виріс із невеликої групи, яку 1988 року зібрав Юрій Капішинський. Трюкам на конях вершники вчилися в цирку.'),
      tr('Театром при культурному центрі «Хортиця» група стала 1991 року.')],
    source:[['vmestezp.org','https://vmestezp.org/intervyu/32152/konnyy-teatr-zaporozhskie-kazaki-pr'],['zn.ua','https://zn.ua/ukr/SOCIUM/tam,_za_porogami.html']]}
]
