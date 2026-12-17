import type {Cafe} from './cafes.ts'

// Cafes, coffee houses, pubs and bakeries open in 2015–2016 on the central
// corridors. Each row cites one dated source; notes give the rest. Venues
// with only an undated directory listing are left out (see docs/cafes.md).
// `p` and `building` come from snapping the venue's point or geocoded house
// number to the nearest street-facing wall, 0.3 m inside the footprint.
export const cafeCatalogue:Cafe[]=[
  {id:"teplo",name:"Teplo",kind:"cafe",address:"Соборний (Леніна), 166/168",corridor:"sobornyi",node:3963623283,terrace:true,awning:[0x5a3424,0xe8d7b0],fascia:0x3a2619,source:"https://www.openstreetmap.org/api/0.6/node/3963623283/history",date:"2016-01-24",confidence:"high",era:'2015-2016',note:"Yandex panorama 2016-08-17: dark brown fascia «cafe Teplo cafe», draped terrace"},
  {id:"kastrulia",name:"Столовка «Быстрая кастрюля»",kind:"restaurant",address:"Соборний (Леніна), 180",corridor:"sobornyi",node:4352470189,source:"https://www.openstreetmap.org/api/0.6/node/4352470189/history",date:"2016-08-16",confidence:"high",era:'2015-2016',note:"Russian sign in 2016"},
  {id:"bellini",name:"Bellini",kind:"restaurant",address:"Соборний (Леніна), 186, ріг Маяковського",corridor:"mayakovsky",node:5246300721,p:[1464.16,560.48],building:1383635459,source:"https://foursquare.com/v/беллини--bellini/4e0f383652b1b27c1b8e5a12",date:"2016",confidence:"high",era:'2015-2016',note:"Foursquare 2011 with 2016 activity"},
  {id:"toki",name:"Токи",kind:"restaurant",address:"Соборний (Леніна), 186-А",corridor:"mayakovsky",p:[1459.5,566.14],building:1383635459,terrace:true,source:"https://ru.foursquare.com/v/%D1%82%D0%BE%D0%BA%D0%B8/4e32ea9c483bf02b1f8f024e",date:"2016-07",confidence:"high",era:'2015-2016',note:"Sushi bar; Foursquare tips 2015-08 and 2016-07; OSM 2016-06; summer terrace"},
  {id:"tyrlo",name:"Тырло",kind:"pub",address:"Соборний (Леніна), 186-А",corridor:"mayakovsky",p:[1454.97,571.65],building:1383635459,terrace:true,awning:[0x6b3a22,0xe3cfa4],source:"https://www.openstreetmap.org/api/0.6/node/4296399400/history",date:"2016-07-11",confidence:"high",era:'2015-2016',note:"Gastropub, Foursquare 2016-03; big wooden outdoor tables"},
  {id:"pliatsky",name:"ПЛЯЦКИ",kind:"bakery",address:"Соборний (Леніна), 186",corridor:"mayakovsky",node:14250024151,p:[1523.5,665.28],building:112577435,fascia:0x2b2622,source:"https://foursquare.com/v/львівські-пляцки/571a4ffd498e95f803e8f759",date:"2016-04-22",confidence:"high",era:'2015-2016',note:"Yandex panorama 2016-08-17: dark sign with light «ПЛЯЦКИ» lettering"},
  {id:"villaggio",name:"Villaggio",kind:"cafe",address:"Соборний (Леніна), 151",corridor:"mayakovsky",p:[1243.23,521.21],building:60908481,source:"https://foursquare.com/v/café-villaggio/5462665d498e953159a1fb87",date:"2014-11-11",confidence:"medium",era:'2015-2016',note:"Cafe-bar, Foursquare venue created November 2014"},
  {id:"prospekt",name:"Проспект",kind:"cafe",address:"Соборний (Леніна), 155",corridor:"sobornyi",p:[955.47,283.87],building:164362728,terrace:true,awning:[0xd8c39a,0xefe3c6],source:"https://zp.vgorode.ua/reference/bary/14950",date:"2016-08-17",confidence:"medium",era:'2015-2016',note:"Yandex panorama 2016-08-17: big beige barrel awning over a deck terrace with planters"},
  {id:"tamada",name:"Тамада",kind:"cafe",address:"Соборний (Леніна), 200",corridor:"sobornyi",node:4281115359,p:[820.88,93.97],building:47497960,source:"https://www.openstreetmap.org/api/0.6/node/4281115359/history",date:"2016-07-03",confidence:"medium",era:'2015-2016',note:"Caucasian cafe; replaced by Cholla & Joshua at the very end of 2016"},
  {id:"ohara",name:"O'Hara",kind:"pub",address:"вул. Південноукраїнська, 7 / Соборний, 161",corridor:"sobornyi",p:[727.39,92.39],building:162939770,awning:[0x1f4a32,0xe9dcbc],source:"https://foursquare.com/v/ohara/582777c726d44f3396a80692",date:"2016-11-12",confidence:"low",era:'2015-2016',note:"Irish pub, open by November 2016"},
  {id:"meet-street",name:"Meet Street",kind:"restaurant",address:"Соборний (Леніна), 167",corridor:"bulvar",node:4407370594,source:"https://ru.foursquare.com/v/meet-street/55feb449498eb741a6405644",date:"2015-09",confidence:"high",era:'2015-2016',note:"Foursquare venue September 2015; OSM 2016-09. The node later became «Смак Грузії»"},
  {id:"kinto",name:"KINTO",kind:"restaurant",address:"Соборний (Леніна), 208",corridor:"sobornyi",p:[432.67,-220.08],building:49046997,fascia:0xf2ead8,ink:0xc8231f,source:"https://yandex.com/maps/org/x/1571147530/",date:"2016-08-17",confidence:"high",era:'2015-2016',note:"Yandex panorama 2016-08-17: red KINTO letters on the corner of 208. Placed on the avenue wall near вул. Зелінського by hand; the geocoded point snapped to the yard"},
  {id:"khutorok",name:"Хуторок",kind:"restaurant",address:"Соборний (Леніна), 208",corridor:"sobornyi",node:4921776524,source:"https://zp.vgorode.ua/reference/bary/106296",date:"2014",confidence:"medium",era:'2015-2016',note:"Foursquare 2011 venue with a 2014 tip"},
  {id:"pinta",name:"Пинта",kind:"pub",address:"Соборний (Леніна), 171",corridor:"sobornyi",p:[338.47,-231.48],building:92417267,terrace:true,awning:[0xf1ece0,0xb9a27a],source:"https://www.openstreetmap.org/api/0.6/node/1013320906/history",date:"2016-07-21",confidence:"high",era:'2015-2016',note:"Mini-brewery pub; panorama 2016-08-17 shows a big terrace with white drapes. OSM pub, not imported by prepare.py"},
  {id:"coffee-life-171",name:"Coffee Life",kind:"coffee",address:"Соборний (Леніна), 171",corridor:"sobornyi",node:2430799322,source:"https://www.openstreetmap.org/api/0.6/node/2430799322/history",date:"2013-08-25",confidence:"high",era:'2015-2016',note:"OSM survey 2013, present through 2016"},
  {id:"chocolate",name:"Львівська майстерня шоколаду",kind:"pastry",address:"Соборний (Леніна), 171",corridor:"sobornyi",node:4471834190,p:[186.27,-352.5],building:92417267,source:"https://foursquare.com/v/львівська-майстерня-шоколаду--lviv-handmade-chocolate/5139cc5ce4b",date:"2013-03-08",confidence:"medium",era:'2015-2016',note:"Uses the node's 2016 position; the node moved 90 m in 2023"},
  {id:"sim-sobak",name:"Сім собак",kind:"cafe",address:"Соборний (Леніна), 212",corridor:"sobornyi",node:4178423391,p:[298.26,-354.81],building:680080215,source:"https://www.openstreetmap.org/api/0.6/node/4178423391/history",date:"2016-05-11",confidence:"high",era:'2015-2016',note:"Foursquare 2014-11; panorama 2016-08-17 shows terraces on the curved facade"},
  {id:"dymnyi-kel",name:"Дымный Кэл",kind:"pub",address:"Соборний (Леніна), 212",corridor:"sobornyi",p:[319.28,-324.79],building:680080215,source:"https://foursquare.com/v/дымный-кэл/558edf3e498e718470ff3cf8",date:"2015-06-27",confidence:"medium",era:'2015-2016',note:"Hookah lounge"},
  {id:"f1",name:"GRAND PRIX F1",kind:"pub",address:"Соборний (Леніна), 216",corridor:"metallurgov",node:1285060179,awning:[0xb3201f,0xf0ede6],source:"https://www.openstreetmap.org/api/0.6/node/1285060179/history",date:"2016-08",confidence:"medium",era:'2015-2016',note:"Formula-1 themed bar; directory page archived 2015-06 and 2016-08"},
  {id:"chaina-kava",name:"Чайна кава",kind:"coffee",address:"Соборний (Леніна), 218",corridor:"metallurgov",node:4549720558,source:"https://ru.foursquare.com/v/%D1%87%D0%B0%D0%B9%D0%BD%D0%B0-%D0%BA%D0%B0%D0%B2%D0%B0/57a204",date:"2016-08-03",confidence:"high",era:'2015-2016',note:"Opened mid-2016"},
  {id:"vlasne",name:"Власне виробництво",kind:"bakery",address:"Соборний (Леніна), 222",corridor:"metallurgov",p:[-477.1,-981.04],building:163553701,source:"https://foursquare.com/v/власне-виробництво/552fb7cc498ec8363eddabda",date:"2015-04-16",confidence:"medium",era:'2015-2016',note:"Own-production bakery outlet"},
  {id:"rosso-nero",name:"Rosso Nero",kind:"pizzeria",address:"бульвар Шевченка, 12",corridor:"bulvar",node:1515188464,source:"https://www.openstreetmap.org/api/0.6/node/1515188464/history",date:"2016-10-24",confidence:"medium",era:'2015-2016',note:"Rosso Nero 2011 until October 2016 (then Плюшка); «Istanbul» only from 2023"},
  {id:"shelest",name:"Шелест",kind:"restaurant",address:"бульвар Шевченка, 16/24",corridor:"bulvar",node:1515188490,terrace:true,source:"https://otzovik.com/review_2698594.html",date:"2015-12-09",confidence:"high",era:'2015-2016',note:"Otzovik review 2015-12-09: two floors and a summer terrace"},
  {id:"fiesta",name:"Фиеста",kind:"cafe",address:"бульвар Шевченка, 4",corridor:"bulvar",node:1865440847,terrace:true,awning:[0xa8432a,0xf1dfb3],source:"https://www.openstreetmap.org/api/0.6/node/1865440847/history",date:"2015",confidence:"high",era:'2015-2016',note:"OSM since 2012; TripAdvisor listing 2015 mentions the patio"},
  {id:"rozmaryn",name:"Розмарин",kind:"cafe",address:"бульвар Шевченка, 8",corridor:"bulvar",p:[361.23,-53.16],building:118587475,awning:[0x2f5a3c,0xeee2c6],source:"https://www.tripadvisor.ru/ShowUserReviews-g298049-d3975173-r302571364-Rosmarine-Zaporizhzhia.html",date:"2015-08-23",confidence:"high",era:'2015-2016',note:"Italian cafe; OSM node 4178349701 (2016-05) was not in the slice"},
  {id:"korizza",name:"KoriZZa",kind:"coffee",address:"бульвар Шевченка, 14",corridor:"bulvar",node:4921706021,p:[219.18,143.63],building:137939400,source:"https://ru.foursquare.com/v/%D0%BA%D0%BErizza/4f084730e4b000dd753a3206",date:"2016-01-08",confidence:"medium",era:'2015-2016',note:"Foursquare venue 2012 with tips 2014-12 and 2016-01; the OSM point is a 2017 edit"},
  {id:"loft",name:"Loft",kind:"pub",address:"бульвар Шевченка, 12",corridor:"bulvar",p:[260.53,93.54],building:137939398,terrace:true,source:"https://www.tripadvisor.ru/ShowUserReviews-g298049-d9744042-r422431999-Sport_Bar_LOFT_Gastropub-Zaporizhzhia.html",date:"2016-07-30",confidence:"medium",era:'2015-2016',note:"Sports bar / gastropub with a summer terrace in 2016"},
  {id:"lokshyna",name:"Пані Локшина",kind:"cafe",address:"вул. Зелінського, 6",corridor:"sobornyi",node:4185750603,source:"https://www.openstreetmap.org/api/0.6/node/4185750603/history",date:"2016-05-14",confidence:"medium",era:'2015-2016',note:"Noodle cafe behind the council"},
  {id:"virnyi",name:"Вірний",kind:"pub",address:"пр. Металургів, 17-А",corridor:"metallurgov",node:4395673889,source:"https://www.openstreetmap.org/api/0.6/node/4395673889/history",date:"2016-09-11",confidence:"high",era:'2015-2016',note:"Bar opened July 2010; OSM survey from a phone on 2016-09-11"},
  {id:"sushiya",name:"СушиЯ",kind:"restaurant",address:"Соборний (Леніна), 230",corridor:"metallurgov",node:4407407391,source:"https://www.openstreetmap.org/api/0.6/node/4407407391/history",date:"2016-09-18",confidence:"high",era:'2015-2016',note:"Chain sushi bar beside post office No. 6"},
  {id:"jays-metalurhiv",name:"Jays Coffee",kind:"coffee",address:"пр. Металургів, 15",corridor:"metallurgov",p:[-438.99,-828.33],building:163559989,source:"https://zp.vgorode.ua/news/obzory/305848-kakao-y-venskye-vafly-s-fruktamy-piat-luchshykh-k",date:"2016-09-13",confidence:"medium",era:'2015-2016',note:"Take-away point; position geocoded from the house number"},
  {id:"vulkan",name:"Вулкан",kind:"pub",address:"пр. Металургів, 15",corridor:"metallurgov",p:[-442.18,-824.48],building:163559989,terrace:true,awning:[0x6b4a2e,0xd9c39a],source:"https://zabor.zp.ua/cafe/Podrobno/vulkan.htm",date:"2016-08-27",confidence:"low",era:'2015-2016',note:"24-hour basement bar with a log-cabin summer terrace; house number geocoded"},
  {id:"ryno",name:"Рино",kind:"cafe",address:"вул. Трегубенка, 16",corridor:"metallurgov",p:[-821.31,-1067.72],building:520861620,terrace:true,source:"https://zabor.zp.ua/cafe/Podrobno/Rino.htm",date:"2016-08-20",confidence:"low",era:'2015-2016',note:"Pastel interior and summer terrace; archived 2014-07 and 2016-08; house number geocoded"},
  {id:"sviato",name:"Свято",kind:"cafe",address:"вул. Трегубенка, 6",corridor:"metallurgov",node:12855449784,p:[-615.52,-1306.7],building:162824570,source:"https://zabor.zp.ua/cafe/Podrobno/sviato.htm",date:"2016-03-27",confidence:"low",era:'2015-2016',note:"Directory page first archived 2016-03; uses the later OSM point"}
]

// Food points in the slice that did not exist in 2015–2016: venues dated
// 2017 or later, OSM points first created from 2021 on, or names given to
// an anonymous point only after 2016. Each keeps its paved frontage.
export const lateFood=new Set<number>([
  8068037787,   // Cholla & Joshua: venue created 2016-12-31 in place of Тамада
  4707792090,   // Шашлик-маркет: first trace 2017-02
  8282223753,   // Мангал: node created 2021
  10115600317,  // Нарешті: no trace before 2022
  10814902879,  // Добра піца: no trace before 2022; Добра Кава held 155
  11387291447,  // Десятка: reviews from 2021
  13437169503,  // Булочка: node created 2025
  13472915770,  // ROSHEN: node created 2025; the 2016 shop was at Sobornyi 53
  13472915779,  // GINZA: node created 2025
  13472915792,  // Dolce Vita: node created 2025
  14169721100,  // Булка: Foursquare 2021
  14182662055,  // Coffeelab Roasters: node created 2025
  14202160074   // Хінкальня: Foursquare 2019
])

// Cafes that stood at the point in 2015–2016 under a name nobody recorded.
// The later name is dropped; terrace and counter remain, without a sign.
export const unnamedFood=new Set<number>([
  442489297,    // Bella Vita: anonymous cafe 2009–2016, Foursquare 2019
  622290164,    // Bar de Tapas: anonymous cafe 2010–2016, named in 2025
  622289923     // Сендвіч Маркет: anonymous fast food from 2010, named in 2026
])
