import {east,foodRow,west} from './places/scenery/zavodskaMarket.ts'
import type {PhotographedShop,ShopPin} from './eraShops.ts'

// Signs read on the August 2016 street panoramas of Соборный, 129–232, and of
// the corners at Металлургов, Медведева, Гончаренко, Жаботинського and площадь
// Маяковского. Positions come
// from the direction to each sign and the footprint wall, so expect an error of
// one to three metres. The order along a wall is reliable, the tones are
// estimates. Method and list: docs/places/sobornyi-shopfronts.md.
export const panoramaShops:PhotographedShop[]=[
  // Вулиця Гагаріна, 10, 17 August 2016. See docs/places/africana.md.
  {building:60908515,from:3,to:2,at:45.45,name:'AFRICANA',retail:'cafe',fascia:{width:12.45,tone:0x492d28,doorOffset:2.8}},
  // 16 August 2016, Pivnichnokiltseva 15. The tree hides the right end.
  {building:195056752,from:0,to:5,at:47.8,name:'Одяг',retail:'clothes',fascia:{width:9.2,tone:0xf1cc28,ink:0x211e27}},
  // August 2016, docs/places/summer-retail.md. WINETIME faces the boulevard.
  {building:115330952,from:1,to:0,at:15,name:'WINETIME',retail:'beverages',fascia:{width:22,tone:0x25303d}},
  {building:60908595,from:0,to:3,at:21,name:'Вина мира',retail:'alcohol',fascia:{width:5.3,tone:0x9a392e}},
  {building:1116646805,from:0,to:3,at:71.2,name:'Брусничка',retail:'supermarket',fascia:{width:12,tone:0x437936}},
  {building:1116646805,from:0,to:3,at:113.1,name:'Продукти',retail:'convenience',fascia:{width:5.5,tone:0xe2b137,ink:0x213245}},
  // The glass stops before the two dark openings to its right.
  {building:1116646805,from:0,to:3,at:157.9,name:'Лотос',retail:'chemist',fascia:{width:4.9,tone:0x237940}},
  // Charivna 145-Г. Distances from the south-west corner, 2016.
  {building:381107273,from:12,to:11,at:15,name:'Взуття та сумки',retail:'shoes',fascia:{width:14,tone:0xc23829}},
  {building:381107273,from:12,to:11,at:27,name:'Аптека Благодать',retail:'pharmacy',fascia:{width:8,tone:0x234987}},
  {building:381107273,from:12,to:11,at:36,name:'Дрібниці життя',retail:'houseware',fascia:{width:8,tone:0xe9a627}},
  {building:381107273,from:12,to:11,at:50,name:'Взуття',retail:'shoes',fascia:{width:11,tone:0xbc2925}},
  // Charivna, on either side of the market entrance at Zavodska, summer 2016.
  {building:foodRow,from:0,to:1,at:17,name:'Одяг',retail:'clothes',fascia:{width:12,tone:0x675045}},
  {building:foodRow,from:0,to:1,at:33,name:'М’ясо',retail:'butcher',fascia:{width:8.3,tone:0xb52821}},
  {building:foodRow,from:0,to:1,at:47,name:'Квіти',retail:'florist',fascia:{width:4.5,tone:0xb13737}},
  {building:foodRow,from:0,to:1,at:55,name:'Шаурма',retail:'fast_food',fascia:{width:4.2,tone:0xe6ad2b}},
  {building:west,from:0,to:1,at:4.5,name:'Телефони',retail:'mobile_phone',fascia:{width:6.1,tone:0xde8725}},
  {building:west,from:0,to:1,at:11.1,name:'Одяг',retail:'clothes',fascia:{width:5.5,tone:0x993538}},
  {building:west,from:0,to:1,at:16.9,name:'Нова перукарня',retail:'hairdresser',fascia:{width:4.8,tone:0xa12f2f}},
  {building:west,from:0,to:1,at:22.8,name:'Все для чоловіків',retail:'clothes',fascia:{width:5.9,tone:0x44507d}},
  {building:east,from:0,to:1,at:6,name:'Автозапчастини',retail:'car_parts',fascia:{width:8,tone:0x853a3d}},
  {building:east,from:0,to:1,at:19,name:'Ремонт телефонів',retail:'mobile_phone',fascia:{width:6.4,tone:0xc69523}},
  // Profspilok 1, between the dentist and the basement stair.
  {building:164033452,from:4,to:5,at:13.4,name:'Baffo',retail:'clothes',fascia:{width:5.8,tone:0x635d58}},
  // The corner of Перемоги and Сталеварів, issue #128.
  {building:47497174,from:3,to:0,at:6.6,name:'PROSTOR',retail:'cosmetics',fascia:{width:12.4,tone:0xc83065}},
  {building:47497174,from:3,to:2,at:4.4,name:'Домовичок',retail:'hardware',fascia:{width:7.4,tone:0xd98a2b}},
  {building:-3423852351,from:1,to:0,at:4.8,name:'Для тебе',retail:'cosmetics',fascia:{width:7.96,tone:0xc2407f}},
  {building:163552839,from:11,to:0,at:57,name:'Салон Обои',retail:'hardware',fascia:{width:9.8,tone:0xe0b52a}},
  {building:163552839,from:11,to:0,at:39.3,name:'SHARA.ZP.UA',retail:'electronics',fascia:{width:5,tone:0x2465ad}},
  {building:163552839,from:11,to:0,at:13.9,name:'VSESVIT.BIZ',retail:'yes',fascia:{width:6.4,tone:0xe58226}},
  {building:163553688,from:18,to:0,at:16.6,name:'PROSTOR',retail:'cosmetics',fascia:{width:9.8,tone:0xc83065}},
  {building:163553701,from:3,to:0,at:54,name:'Vodafone',retail:'mobile_phone',fascia:{width:7,tone:0xcf2630}},
  {building:163553701,from:3,to:0,at:44.8,name:'Ювелирный',retail:'jewelry',fascia:{width:9.2,tone:0x34302f}},
  {building:163553701,from:3,to:0,at:23.7,name:'Аптека Опт Торг',retail:'pharmacy',fascia:{width:5,tone:0xc0332f}},
  {building:163553678,from:6,to:7,at:30.9,name:'Техносток',retail:'electronics',fascia:{width:2.9,tone:0x215eb1}},
  {building:163559967,from:3,to:4,at:31.1,name:'Клондайк',retail:'jewelry',fascia:{width:4,tone:0x55402b}},
  {building:163559967,from:3,to:4,at:25.4,name:'Модница',retail:'clothes',fascia:{width:6.4,tone:0xb42c35}},
  {building:163559967,from:3,to:4,at:18.6,name:'Кредитна спілка',retail:'yes',fascia:{width:4.6,tone:0x2d6b52}},
  {building:163559967,from:3,to:4,at:2.9,name:'Техносток',retail:'electronics',fascia:{width:5.2,tone:0x215eb1}},
  {building:114520204,from:7,to:0,at:86.1,name:'ДЕКА',retail:'jewelry',fascia:{width:6.8,tone:0x24211f}},
  {building:114520204,from:7,to:0,at:79.6,name:'УкрСиббанк',retail:'bank',fascia:{width:5.1,tone:0x168157}},
  {building:114520204,from:7,to:0,at:28,name:'Банк Михайлівський',retail:'bank',fascia:{width:5.8,tone:0xe5782b}},
  {building:113812710,from:9,to:10,at:80.2,name:'Provans',retail:'clothes',fascia:{width:4.2,tone:0x8c7a86}},
  {building:113812710,from:9,to:10,at:75.6,name:'Окна Двери',retail:'hardware',fascia:{width:3.4,tone:0x2768a8}},
  {building:113812710,from:9,to:10,at:31,name:'ПриватБанк',retail:'bank',fascia:{width:3.4,tone:0x4b8f38}},
  {building:91461846,from:1,to:2,at:68.7,name:'Бибигон',retail:'toys',fascia:{width:5.3,tone:0xd9902c}},
  {building:91461846,from:1,to:2,at:60.4,name:'Гольфстрим',retail:'travel_agency',fascia:{width:5.4,tone:0x2b6a9f}},
  {building:91461846,from:1,to:2,at:55.6,name:'BOX.ZP.UA',retail:'electronics',fascia:{width:3.4,tone:0x2f3338}},
  {building:92417267,from:4,to:5,at:25.3,name:'Освіта',retail:'books',fascia:{width:4.6,tone:0x2f5f9b}},
  {building:92417267,from:8,to:9,at:56.6,name:'Unison Bank',retail:'bank',fascia:{width:5,tone:0x36506e}},
  {building:92417267,from:8,to:9,at:51,name:'Pietro Filipi',retail:'clothes',fascia:{width:5,tone:0x2a2725}},
  {building:47497960,from:0,to:5,at:54,name:'ALIBI',retail:'clothes',fascia:{width:2.4,tone:0x282222}},
  {building:114432057,from:1,to:2,at:60.5,name:'Велоцентр',retail:'bicycle',fascia:{width:3.6,tone:0xb92b2b}},
  {building:164367169,from:1,to:2,at:44.4,name:'Аптека низьких цін',retail:'pharmacy',fascia:{width:11.6,tone:0xebaf19,design:'lowPrices153'}},
  {building:164367169,from:1,to:2,at:12.4,name:'Кулинария',retail:'deli',fascia:{width:5.8,tone:0xe3bd35}},
  {building:60908461,from:1,to:2,at:53.8,name:'Індустріалбанк',retail:'bank',fascia:{width:11.8,tone:0x2f5d8c}},
  {building:112577443,from:4,to:0,at:67,name:'Стильний одяг',retail:'clothes',fascia:{width:9.2,tone:0x2f5f9f}},
  {building:112577443,from:4,to:0,at:57.5,name:'Цитрус',retail:'mobile_phone',fascia:{width:9,tone:0xee7d23}},
  {building:112577443,from:4,to:0,at:48.4,name:'Модниця',retail:'clothes',fascia:{width:8.4,tone:0xb23a4b}},
  {building:112577443,from:4,to:0,at:38.6,name:'Arber',retail:'clothes',fascia:{width:10,tone:0x24211f}},
  {building:112577440,from:13,to:0,at:109,name:'EVA',retail:'chemist',fascia:{width:9.7,tone:0x3f9a4b}},
  {building:112577440,from:13,to:0,at:96.4,name:'Лото',retail:'lottery',fascia:{width:14.6,tone:0xc43a2c}},
  {building:112577440,from:13,to:12,at:27.3,name:'КредоБанк',retail:'bank',fascia:{width:3.4,tone:0x2a62a3}},
  {building:118587476,from:6,to:0,at:5.9,name:'Freely Dance',retail:'sports',fascia:{width:4.6,tone:0xa3262c}},
  {building:769123812,from:0,to:1,at:41.7,name:'Цирюльня',retail:'hairdresser',fascia:{width:3.7,tone:0x4b3a34}},
  {building:769123812,from:0,to:1,at:24.8,name:'Канцтовары',retail:'stationery',fascia:{width:4.7,tone:0xc7548a}},
  {building:769123812,from:0,to:1,at:20.1,name:'Чистий світ',retail:'chemist',fascia:{width:3.8,tone:0x3f9a4b}},
  // Металлургов 18 and 20 and the side of Соборный, 179, issue #395.
  {building:430220907,from:3,to:2,at:3.2,name:'Центральний Ломбард',retail:'pawnbroker',fascia:{width:6,tone:0xc92a23}},
  {building:430220907,from:1,to:2,at:18.6,name:'Буфет №1',retail:'deli',fascia:{width:4.4,tone:0x2f55a8}},
  {building:430218952,from:2,to:3,at:2.1,name:'Євро Ломбард',retail:'pawnbroker',fascia:{width:3.9,tone:0x1d3f94}},
  {building:430218952,from:2,to:3,at:9.6,name:'Аптека Живая вода',retail:'pharmacy',fascia:{width:10.6,tone:0x2089b8}},
  {building:430218952,from:2,to:3,at:20.4,name:'Ваша готівочка',retail:'yes',fascia:{width:4.7,tone:0x4d9a58}},
  {building:430218952,from:2,to:3,at:26.8,name:'Швидко гроші',retail:'yes',fascia:{width:5,tone:0x27459a}},
  {building:430218952,from:2,to:3,at:31.3,name:'Експрес займи',retail:'yes',fascia:{width:3.4,tone:0xd9a51f}},
  {building:430218952,from:2,to:3,at:35.1,name:'Золотая лилия',retail:'jewelry',fascia:{width:3.8,tone:0x7c2430}},
  {building:516781902,from:2,to:3,at:1.9,name:'Ломбард Сокол',retail:'pawnbroker',fascia:{width:3.2,tone:0xc92a23}},
  {building:516781902,from:2,to:3,at:11.9,name:'Кондитерська лавка',retail:'confectionery',fascia:{width:3.6,tone:0x57382c}},
  // The rows off Соборный, docs/shop-rows.md.
  {building:138219143,from:3,to:2,at:30.1,name:'ОТП Банк',retail:'bank',fascia:{width:12.3,tone:0x4f9a3a}},
  {building:138219143,from:3,to:2,at:46.9,name:'Platinum Bank',retail:'bank',fascia:{width:18.6,tone:0x23262b}},
  {building:1343513105,from:3,to:2,at:44.9,name:'Monterosa',retail:'clothes',fascia:{width:6.8,tone:0x8d8a86}},
  {building:163553717,from:2,to:1,at:42.4,name:'Favorite Office',retail:'furniture',fascia:{width:8,tone:0xa08a55}},
  {building:47497174,from:0,to:3,at:45.1,name:'Express',retail:'mobile_phone',fascia:{width:24.3,tone:0x2f5fae}},
  {building:60908576,from:5,to:4,at:79,name:'Gordion Rich',retail:'clothes',fascia:{width:8.1,tone:0xa5843a}},
  {building:47497964,from:4,to:3,at:42.3,name:'Альбіна',retail:'clothes',fascia:{width:8.6,tone:0xc2407f}},
  {building:47497964,from:3,to:2,at:30.2,name:'Замки · Ключі',retail:'hardware',fascia:{width:6.4,tone:0xc79a24}},
  {building:47497964,from:3,to:2,at:24,name:'Інструмент',retail:'hardware',fascia:{width:5.3,tone:0xc79a24}},
  {building:1354006762,from:3,to:2,at:39.4,name:'Ювелірний центр',retail:'jewelry',fascia:{width:7.2,tone:0x2a2c30}},
  {building:1354006762,from:3,to:2,at:49.2,name:'Будинок іграшок',retail:'toys',fascia:{width:11.4,tone:0xd0488f}},
  {building:163553705,from:3,to:2,at:74.8,name:'Надежда',retail:'clothes',fascia:{width:3.4,tone:0xb95a24}}
]

// Mapped points that the same panoramas confirm, or whose bay another tenant
// held in 2016. A new trade is given only where it changed. A wall is given where the point sits on the wrong bay.
export const panoramaPins=new Map<number,ShopPin>([
  // Rustavi 1-А, first street bay under the balconies. The indoor pin falls
  // in the neighbouring block at no. 3. See docs/places/rustavi-pharmacy.md.
  [4274166892,['Аптека Благодать',4.65,0xf2eee4,{building:310856407,from:4,to:5,at:2.8},'pharmacy',0xc82f36]],
  // Європейська, 11. Southern entrance bay under the green sign, August 2016.
  [3048499412,['Економ продукти',4.9,0xea531a,{building:195056708,from:1,to:0,at:85.56},'convenience']],
  // The pharmacy is between Лотос and the bank. See docs/places/pharmacy-fronts.md.
  [3048642024,['Аптека низьких цін',8.3,0xebaf19,{building:1116646805,from:0,to:3,at:171.6},'pharmacy',0x194cbd]],
  [3048642023,['Ощадбанк',9,0x174638,{building:1116646805,from:0,to:3,at:180.85},'bank']],
  [4110420989,['Аптека низьких цін',11.8,0xebaf19,{building:1290863501,from:1,to:0,at:6.2},'pharmacy',0x194cbd]],
  [3423852351,['Лотос',5.6,0x287749,{building:-3423852351,from:0,to:3,at:10.98},'cosmetics']],
  // Keep current pin identities for the approaches, with the 2016 tenants and street walls.
  [617815966,['Сільпо',8,0x25428f,{building:51014118,from:1,to:0,at:136},'supermarket']],
  [7812964860,['Брусничка',11.7,0x437936,{building:6630257,from:5,to:4,at:6.9},'supermarket']],
  [3868914967,['Брусничка',9,0xf4efe4,{building:424071849,from:0,to:3,at:24.9},'supermarket',0xa52332]],
  // Зайцева, 24. The later toy shop pin projects into the blue АТБ bay beside Буклет.
  [9163160915,['АТБ',6.2,0x204981,{building:105331197,from:3,to:2,at:65.5},'supermarket']],
  [11093489899,['АТБ',8.3,0x204981,{building:5674894,from:5,to:4,at:21.7},'supermarket']],
  [4384886140,['Стоматологія',3.7,0x28488c,{building:164033452,from:4,to:5,at:19.35},'dentist']],
  [4384886142,['Лотос',12.6,0x2f8a4e,{building:164033423,from:3,to:2,at:17.2},'chemist']],
  [4233401991,['Торгівельний',18.4,0x7f9484,{building:164033423,from:3,to:2,at:33.4},'convenience']],
  [2022776372,['Продовольча крамниця',10.5,0xd0602b,{building:164372298,from:1,to:0,at:25.5},'convenience']],
  [6846944492,['DRINK',7.2,0x712127,{building:163553688,from:18,to:0,at:7.3}]],
  [4281086291,['Crédit Agricole',6,0x1f7f86,{building:163553701,from:3,to:0,at:62.2}]],
  [4281086292,['Мед-Сервіс',7.8,0x2b5fa8,{building:163553701,from:3,to:0,at:35.1}]],
  [7883277225,['Ломбард Капітал',4.8,0xc22e2c,{building:430220907,from:1,to:2,at:11.2}]],
  [11435610417,['Алло',7.2,0xd41136,{building:430218954,from:1,to:2,at:49.8}]],
  [11435610416,['Лото',3.6,0xe5862a,{building:430220907,from:1,to:2,at:3.2},'lottery']],
  [13437169512,['Капітал',3.2,0xc22e2c,{building:163553678,from:6,to:7,at:34.2}]],
  [13472915762,['Капітал',3.9,0xc22e2c]],
  [4281098970,['Банк',11.4,0x5d6870,{building:114520204,from:7,to:0,at:45.8}]],
  [11169820825,['Люксоптика',7.4,0x327047,{building:114520204,from:7,to:0,at:35.8}]],
  [11152678443,["Colin's",5,0x24211f]],
  // Only the trade is legible: bicycles in the window, no brand.
  [6416264485,['Веломагазин',5.2,0x35607a]],
  [13472915772,['Мідас',3.3,0x34302f]],
  [13432089258,['Светосила',3.5,0xb92b2b]],
  [13432089262,['Планета мавп',3.4,0x3f7f4a,{building:113812710,from:9,to:10,at:87.1}]],
  [13432089268,['AVEN TOUR',4.8,0x2f7fb0,{building:113812710,from:9,to:10,at:26.2}]],
  [13472915784,['Humana',5.4,0xe0bb33,{building:92417267,from:4,to:5,at:39.8}]],
  [14197265811,['JOOP!',11.2,0x24211f,{building:164362728,from:1,to:2,at:57.6}]],
  [14197265802,['Vodafone',9.4,0xcf2630,{building:164367169,from:1,to:2,at:33}]],
  [14316498796,['Супер Печенюшка',4,0xe3bd35,{building:164367169,from:1,to:2,at:17.8}]],
  // Sobornyi 151, 17 August. The two ATM points belong to separate branches.
  // From the north-west corner towards the arch, see docs/places/sobornyi-151-banks.md.
  [3423852341,['ПриватБанк',6.1,0xf8f8ed,{building:60908481,from:1,to:2,at:6.1},'bank']],
  [3868629329,['УкрСиббанк',21.5,0xefede6,{building:60908481,from:1,to:2,at:40.1},'bank']],
  [13208100577,['Оптика',4.4,0xb92b2b,{building:60908461,from:1,to:2,at:44.2}]],
  [9430357505,['Eva',20,0xf77921,{building:112577443,from:4,to:0,at:14}]],
  [14155389409,['massa',6.6,0x5c9f2c,{building:112577456,from:2,to:3,at:10.6},'clothes']],
  [4407435589,['Цитрус',20,0xee7d23,{building:112577440,from:13,to:0,at:21.4}]]
])
