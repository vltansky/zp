import {bookshop,leshchynskyiBuilding,leshchynskyiShops,towerRetail} from './avenueEvenPlan.ts'
import trades from '../data/wallTrades.json' with {type:'json'}
import type {Building,Item,Point} from './types.ts'
import {cafeFor} from './cafes.ts'
import {unnamedFood} from './cafeCatalogue.ts'
import {tenantTag} from './chains.ts'
import tenants from '../data/eraTenants.json' with {type:'json'}
import sobornyiTenants from '../data/sobornyiEraTenants.json' with {type:'json'}
import {panoramaPins,panoramaShops} from './panoramaShops.ts'
import renames from '../data/eraRenames.json' with {type:'json'}

// The game shows 2015–2016. OSM shop points created after 2016 (node id
// above about 4.6e9, mapped from early 2017) are later tenants, not evidence
// for that era: Корица, People, BLAST, ПивBurger, Amy Shop, IQ Pizza, Jays,
// Lavazza and others. Earlier points (Фиеста, Шелест, Istanbul, ОТП Банк,
// Ощадбанк, Sandwich Market…) stay. A node id dates the map edit, not the
// opening. The rule can hide older tenants first mapped late and only
// applies to the categories and footprints below. The ground floors already traded in 2015–2016, so a later tenant
// leaves an unnamed frontage: it keeps the shop paving but no sign or terrace.
// Around the boulevard and площа Маяковського every later shop is hidden;
// elsewhere the cafés, bars, banks, pharmacies, post offices, clinics,
// hotels, bakeries and supermarkets the gap audit counts. Building outlines
// follow the same rule from way id 4.65e8 (2017-01-10).
const eraLimit=4.6e9,wayLimit=4.65e8
const eraBuildings=new Set([
  -3423852351, // The later EVA pin lies in the 2016 Лотос pavilion.
  -9430357520, // South side of Pavlo-Kichkas stop. EVA came in 2019, see docs/places/kichkas-stop.md.
  311086678, // Tenisna, see docs/places/tenisna-retail.md. No 2016 evidence for the later variety store.
  82500382, // Two street shops are signed from the November 2016 view in places/hlazovoho.ts.
  82513218, // Different shop placements in December 2015, see docs/places/pavlokichkaska.md.
  118587478,118587475,118587476,137939398,137939400,138150861,138219143,138219151,143977979,164372384,
  60908477,60908481,112577435,1383635459,112577440,112577406
])
const eraTrades=new Set(['bakery','supermarket','hotel'])
// Older points and outlines first signed by the wider import carry their
// OSM history as of 2016-12-31 (data/eraTenants.mjs): `later` had no tenant
// tag yet, `renamed` gives the 2016 name, '' when the tenant had none.
const dated=tenants as {later:string[];renamed:Record<string,string>}
const laterTenants=new Set(dated.later)
const renamed=new Map(Object.entries(dated.renamed))
// Yatsenka 2, September 2015. The sale to VARUS came in 2017 (docs/places/billa.md).
renamed.set('w112577418','BILLA')
// Verkhnia 7. Bank in 2016, anonymised under docs/no-russian-content.md.
renamed.set('n1290307740','Банк')
// Summer 2016 outline histories in docs/retail-footprints.md. One of
// these supermarkets had already changed hands by the winter cutoff.
renamed.set('w113194755','Сільпо')
renamed.set('w119505544','Сільпо')
renamed.set('w119895677','Сільпо')
renamed.set('w354412744','Сільпо')
renamed.set('w112565554','Чайка')
renamed.set('w154736072','Альпина')
renamed.set('w375539801','СемьЯ')
renamed.set('w300539780','Салон BMW')
renamed.set('w420487094','ССС')
// These two outlines changed trade as well as name. Keep the summer
// stock, door signs and opening hours together on the frontage copy.
const summerShops=new Map([
  // August 2016 lettering on the two low pharmacy buildings.
  [338852440,{name:'Аптека низьких цін',shop:'pharmacy',fascia:{width:4,tone:0xebaf19,ink:0x194cbd}}],
  [300628703,{name:'Аптека',shop:'pharmacy',fascia:{width:4.4,tone:0xebaf19,ink:0x176e46}}],
  [426201673,{name:'Вина мира',shop:'wine'}],
  [426202981,{name:'Оптика',shop:'optician'}]
])
// Independent dates in docs/sobornyi-tenants.md also cover retail outside
// the category filter. A reused OSM pin may carry a different tenant later.
const sobornyiLater=new Map(sobornyiTenants.later.map(({node,name})=>[node,name]))
// These chains had no branded shops in Zaporizhzhia in summer 2016.
// Match the tenant rather than the pin, which may have changed hands.
// The other two bay names are absent on the continuous BILLA front.
// See docs/places/retail-dates.md and docs/places/billa.md.
const laterChains=new Set(['Dnipro-M','Rozetka','Hop Hey','HOP HEY','HopHey'])
const billaLater=new Map([[12105418276,'Leprekon'],[12105418257,'Моби дик']])
// The shop openings are known here, but the 2015–16 occupants are not.
// Retain the node to locate the unsigned glass, including the pair at 196.
const unverified=new Map(sobornyiTenants.unverified.map(({node,name})=>[node,name]))
// Points signed before eraTenants.mjs kept today's name. eraRenames.json lists
// those where another business traded at the end of 2016 by the OSM history;
// translated names of the same business are not listed.
const succeeded=new Map([...sobornyiTenants.renamed,...renames].map(tenant=>[tenant.node,tenant]))
// Tenants whose street entrance is unknown keep no sign. n429484891 was
// «Наутилус» in 2016, a banquet hall entered from the yard (docs/cafes.md).
// n4550935232 (Нова Пошта №23, December 2016) is mapped inside Донцова 4,
// whose only near wall is the lane side with the three stair doors.
// n1013323671 Melrose is entered from Лермонтова inside ТЦ «Україна»
// (docs/cafes.md); the mall's glazed front carries no pub sign.
// n429161700 is the Маяковского cinema, whose entrance and landing are
// modelled in src/mayakPlan.ts; a shop sign would cover its doors.
const unsigned=new Set([429484891,4550935232,1013323671,429161700])
// These later pins locate bays on Stalevariv but do not prove a period sign.
// Retain the node so the unsigned opening stays on its own street wall.
const stalevarivLater=new Set([14189004471,14155389408,14155389410,13038980841,6327950708,4778890421,5582559629])
// Fronts with their own surveyed finish keep their mapped tenant: the film
// office of Мотор-Банк on Центральний бульвар, 21 (docs/wing-grades.md).
const modelled=new Set([6635909072])
// Amenities that trade behind a shopfront. Schools, clinics and the rest
// keep their own volume (data/prepare.py TENANTS).
const tenantAmenities=new Set(['cafe','pharmacy','restaurant','fast_food','bank','bar','pub','post_office','dentist','doctors','cinema','ice_cream'])
// Unnamed tenants and placeholder names get the plain sign of their trade.
const generic:Record<string,string>={cafe:'Кафе',restaurant:'Ресторан',fast_food:'Кафе',ice_cream:'Морозиво',bar:'Бар',pub:'Бар',
  pharmacy:'Аптека',bank:'Банк',post_office:'Пошта',dentist:'Стоматологія',hotel:'Готель'}
// Keep these generic labels local to the surveyed nodes. Extending generic
// would sign unrelated unnamed building outlines and later businesses.
const wallTrades=new Map(trades.map(t=>[t.node,t]))
const placeholder=/^(post office|cafe|bar|pub|кафе|бар)$/i
const label=(name:string|undefined,tag:string|undefined)=>name&&!placeholder.test(name)?name:generic[tag??'']

// The sign a building outline showed in 2015–2016: undefined without a
// tenant, '' when its tenant came later (paved, never signed).
export function buildingTenant(b:Building){
  const tag=b.shop??(tenantAmenities.has(b.amenity??'')||b.tourism==='hotel'?tenantTag(b):undefined)
  // Unnamed outlines sign only a trade with a plain sign of its own.
  if(!tag||!b.name&&(b.shop||!generic[tag]))return
  const key='w'+b.id
  if(b.id>wayLimit||laterTenants.has(key))return ''
  return summerShops.get(b.id)?.name??label(renamed.get(key)??b.name,tag)??''
}

export function frontageSource(b:Building,name:string){
  const tenant=summerShops.get(b.id)
  if(tenant?.name===name)return {...b,...tenant}
  return name===b.name?b:{...b,name}
}
// Occupants legible on dated Commons photographs, placed on a footprint wall
// between data vertices `from`→`to` at `at` metres from `from`. 24/41: signs
// on the 2016 and 2017 views (Kon v ant; ЯдвигаВереск) and the view from the
// aviators' memorial. 151: the «Стрекоза» pavilion on the 2014 view. Exact
// positions along the walls are estimates.
export interface PhotographedShop {
  building:number;from:number;to:number;at:number;name:string;retail:string
  fascia?:Item['fascia']
}
// September walk. Numbers refer to docs/places/sobornyi-september.md.
// The long mapped slab at 146 also covers the bank row at 144.
const september:PhotographedShop[]=[
  {building:279454653,from:0,to:7,at:58.65,name:'Аптека',retail:'pharmacy',fascia:{width:2.8,tone:0x289652}},
  {building:353774274,from:0,to:3,at:19,name:'otpbank',retail:'bank',fascia:{width:5.1,tone:0x15815a}},
  {building:60905849,from:6,to:5,at:10.9,name:'Ломбард 24',retail:'pawnbroker',fascia:{width:7,tone:0xb72b27}},
  {building:353755043,from:2,to:1,at:44,name:'Зірка',retail:'yes',fascia:{width:6,tone:0x163984}},
  {building:353755043,from:2,to:1,at:50.4,name:'Мебельный салон',retail:'furniture',fascia:{width:6.4,tone:0xb18b40}},
  {building:353755043,from:2,to:1,at:57,name:'Кінотеатр',retail:'yes',fascia:{width:6.4,tone:0x213e72}},
  {building:1498754240,from:8,to:7,at:192,name:'Unex Bank',retail:'bank',fascia:{width:6.8,tone:0x28252b}},
  {building:428986870,from:0,to:5,at:38,name:'Банк Хрещатик',retail:'bank',fascia:{width:8.1,tone:0x155444}}
]
// Existing pins identify these shops. Frame 192 puts Page on the left
// of Kyivstar, the reverse of the two later pins in the same row.
// The pin for Technostok is inside the corner, nearest the return.
// Frame 77 locates its blue sign on the avenue beside the pawn shop.
type ShopWall=Pick<PhotographedShop,'building'|'from'|'to'|'at'>
export type ShopPin=[name:string,width:number,tone:number,wall?:ShopWall,retail?:string,ink?:number]
const datedPins=new Map<number,ShopPin>([
  ...panoramaPins,
  // Чарівна, 163. The 2016 entrance beneath the balconies faces the street.
  [795660170,['Торговий Центр',12,0x275ba4,{building:158438474,from:11,to:10,at:15}]],
  // Varus 10-А: move the deep indoor pin to the main entrance, keeping ALLO
  // on the adjoining bay. The sign span is estimated (docs/places/varus-samsona.md).
  [10242932793,['Varus',17.6,0xfffcf4,{building:195056679,from:2,to:1,at:9},'supermarket']],
  // Чумаченка, west of no. 124. Blue supermarket sign, not the pharmacy chain.
  [4407407394,['Копійка',8.8,0x214c78,{building:-4407407394,from:0,to:1,at:5}]],
  // Моторобудівників, 62-А. The interior supermarket pin is beyond the era cutoff.
  [4612122591,['АТБ-Маркет',9.2,0x204981,{building:1159882933,from:1,to:0,at:6.1}]],
  // Запорізька, 2. The December 2016 pin sat off the wall, on the open approach.
  [4550935208,['Нова Пошта №28',7,0xc12b26,{building:164033365,from:3,to:2,at:4.6}]],
  // The 2022 indoor pin replaces Silpo on way 353906841 from December 2015.
  // The main sliding door faces Ivanova, see docs/places/silpo-ivanova.md.
  [10108749104,['Сільпо',7.4,0xf9f8ed,{building:353906841,from:6,to:5,at:30.55}]],
  // Adjacent arches at Symchycha 57. The pharmacy traded in 2012 and 2017.
  // Keep only the trade, not the later chain (docs/places/symchycha-57.md).
  [3166315683,['ПриватБанк',2.36,0xf8f8ed,{building:311086221,from:3,to:2,at:17}]],
  [13313040969,['Аптека',2.36,0x267151,{building:311086221,from:3,to:2,at:20.3}]],
  // Blue projecting sign on the west approach, service doors on the east.
  [1277150132,['АТБ',12,0x204981,{building:112049990,from:1,to:0,at:12.6}]],
  // Istorychna 22, way 311769692 v6. The 2023 indoor pin is too deep
  // to select the street wall reliably. See docs/places/istorychna-atb.md.
  [10961954482,['АТБ',9,0x204981,{building:-311769692,from:0,to:5,at:18.5}]],
  // Avramenka 5, July 2016. The salon opens on the short end of the
  // block, not the courtyard return. See docs/places/avramenka-5.md.
  [4319752295,['Модна цирюльня',6.95,0x824157,{building:378794710,from:6,to:5,at:3.8}]],
  [2088778494,['Економ Продукти',12,0xea531a]],
  [6328486889,['Алло',3.1,0xd41136]],
  [6328503186,['EVA',3.5,0xf77921]],
  [4965892942,['Техносток',5.5,0x215eb1,{building:60905849,from:6,to:5,at:4.3}]],
  [1013328535,['Аптека',5,0x226348]],
  [11169830108,['Page',7,0x232020,{building:430218954,from:2,to:1,at:24}]],
  [11435610418,['Київстар',4.2,0x0088cd,{building:430218954,from:2,to:1,at:32}]]
])
export const photographed:readonly PhotographedShop[]=[
  ...september,
  ...panoramaShops,
  // Summer 2016 branch addresses and estimated bays, docs/places/summer-services.md.
  {building:309260899,from:0,to:3,at:9.4,name:'Нова Пошта №7',retail:'post_office',fascia:{width:6.2,tone:0xce2e2c}},
  {building:310856409,from:5,to:4,at:5.37,name:'ПриватБанк',retail:'bank',fascia:{width:5,tone:0x539a36}},
  {building:99858309,from:2,to:1,at:38.62,name:'УкрСиббанк',retail:'bank',fascia:{width:5,tone:0x1e5486,textOnly:true}},
  {building:293584941,from:0,to:5,at:30.14,name:'Нова Пошта №22',retail:'post_office',fascia:{width:4.3,tone:0xce2e2c}},
  {building:378128358,from:4,to:3,at:17.3,name:'Ощадбанк',retail:'bank',fascia:{width:4.2,tone:0x197358}},
  {building:200241784,from:7,to:6,at:13.71,name:'А-Банк',retail:'bank',fascia:{width:3.3,tone:0x449733}},
  {building:1498754240,from:8,to:7,at:58.13,name:'Platinum Bank',retail:'bank',fascia:{width:6.2,tone:0x633275}},
  // Budynku Vidpochynku 42. Restaurant confirmed in April and September
  // 2016. West entrance and sign width estimated, docs/places/khortytsia-club.md.
  {building:553318911,from:0,to:11,at:2.74,name:'Запорізька Січ',retail:'restaurant'},
  // Радистів, 54. The April 2016 opening notice and store locator
  // identify the premises. Width and paint estimated, docs/places/radystiv-54.md.
  {building:378838349,from:4,to:3,at:9.6,name:'DETALI.ZP.UA',retail:'car_parts',fascia:{width:10,tone:0x254875}},
  // Чарівна, 119-А. Use the outline's name so the surveyed bay replaces
  // the automatic courtyard door instead of adding a second supermarket.
  {building:295806833,from:7,to:6,at:8.1,name:'АТБ-Маркет',retail:'supermarket',fascia:{width:9.2,tone:0x204981}},
  // Чарівна, 129. EVA shares the street wall with the shop at the east corner.
  {building:293586308,from:3,to:2,at:23,name:'Eva',retail:'chemist',fascia:{width:9,tone:0xf77921}},
  // Чарівна, 155-Б. Front bay under the blue canopy, docs/places/charivna-44.md.
  {building:296930077,from:5,to:4,at:4.39,name:'Сільпо',retail:'supermarket',fascia:{width:8.2,tone:0x25428f}},
  // Запорізька, 4. The cafe screens most of the supermarket except this bay.
  {building:164033378,from:1,to:0,at:6.88,name:'АТБ-Маркет',retail:'supermarket',fascia:{width:6,tone:0x204981}},
  // Павлокічкаська at Насосна. Yellow sign by the middle of three mapped doors.
  {building:311086789,from:0,to:12,at:17.25,name:'Крамниця',retail:'convenience',fascia:{width:5,tone:0xe2b14a}},
  // Підрізка, Перша Ливарна. The pale sign above the double doors in 2016.
  {building:-355344458,from:0,to:3,at:3.5,name:'Підрізка',retail:'bar',fascia:{width:4.6,tone:0xf4eddb}},
  // Чарівна, 64. A sign beside the entrance path dates the restaurant to 2016.
  {building:476436605,from:1,to:0,at:7,name:'Перевал',retail:'cafe',fascia:{width:5.6,tone:0x78402b}},
  // Чарівна, 52-А. The dated sign was on the approach to the recessed entrance.
  {building:516995484,from:4,to:3,at:10,name:'Гюлістан',retail:'cafe',fascia:{width:5.4,tone:0x354537}},
  // Чарівна, 145-В. Keep only the trade on the blue sign above the glazed end.
  {building:840153305,from:3,to:2,at:3.92,name:'Кафе',retail:'cafe',fascia:{width:4.5,tone:0x254981}},
  // Чарівна, 145-Б. Blue storefront facing the parking aisle in 2016.
  {building:293584022,from:9,to:8,at:6.9,name:'АТБ-Маркет',retail:'supermarket',fascia:{width:12.9,tone:0x204981}},
  // Стартова, 56. North side of the cashier facing the lane.
  {building:450211578,from:1,to:0,at:5.65,name:'WOG',retail:'convenience',fascia:{width:7.4,tone:0x167553}},
  // Чарівна, 54. The cashier looks across the pump islands.
  {building:516995485,from:1,to:0,at:5,name:'Укрнафта',retail:'convenience',fascia:{width:6,tone:0x264579}},
  // Чарівна, 64-А. After the forecourt split edge 0–3 faces the fuel pumps.
  {building:450210520,from:0,to:3,at:6.7,name:'WOG',retail:'convenience',fascia:{width:8.8,tone:0x167553}},
  // Чарівна, 44. West end of the shop row, docs/places/charivna-44.md.
  {building:476437850,from:2,to:1,at:10,name:'Золота Осінь',retail:'convenience',fascia:{width:13,tone:0x864127}},
  // Inspection plan of 30 November 2016, row 135. The doorway comes from #334.
  {building:312042833,from:5,to:4,at:10.62,name:'БігДент',retail:'dentist',fascia:{width:5.6,tone:0x376f79}},
  // 12 March 2016, corner at Medvedieva. The return sign shares this shop.
  {building:113812710,from:0,to:11,at:3.42,name:'Пижама всем',retail:'clothes',fascia:{width:6.4,tone:0xa82420}},
  {building:143977979,from:4,to:5,at:33.5,name:'Аптека',retail:'pharmacy'},
  {building:143977979,from:4,to:5,at:24.5,name:'Продовольча крамниця',retail:'convenience'},
  {building:143977979,from:6,to:7,at:7.2,name:'Взуття',retail:'shoes'},
  {building:143977979,from:7,to:0,at:6,name:'Елегант',retail:'clothes'},
  {building:60908481,from:3,to:4,at:7,name:'Стрекоза',retail:'clothes'},
  // August 2016 panoramas, registered to the corners and carriage arches.
  // Along-wall lengths are estimates. See docs/places/sobornyi-shopfronts.md.
  {building:184431117,from:0,to:6,at:16.5,name:'Престиж',retail:'clothes',fascia:{width:7,tone:0x302d2b}},
  {building:184431117,from:0,to:6,at:27,name:'Дешевая обувь',retail:'shoes',fascia:{width:13.4,tone:0xb73721}},
  {building:184431117,from:0,to:6,at:39.2,name:'Одежда Скидки',retail:'clothes',fascia:{width:10.4,tone:0x544777}},
  {building:184431117,from:0,to:6,at:48.6,name:'Салон штор',retail:'curtain',fascia:{width:7.8,tone:0xb93b69}},
  {building:60908481,from:2,to:1,at:5.7,name:'Ювелирный Луидор',retail:'jewelry',fascia:{width:9,tone:0x243768}},
  {building:60908481,from:2,to:1,at:25.95,name:'Лексика',retail:'books',fascia:{width:30.5,tone:0x47382c}},
  {building:60908481,from:1,to:2,at:19.6,name:'Лотерея Золотий кубок',retail:'lottery',fascia:{width:18.4,tone:0x224682,doorOffset:4.9}},
  {building:60908477,from:4,to:3,at:3.1,name:'IdeaBank',retail:'bank',fascia:{width:5.4,tone:0x204986}},
  {building:60908477,from:4,to:3,at:10.6,name:'Аптека низьких цін',retail:'pharmacy',fascia:{width:9,tone:0xebaf19,design:'lowPrices149'}},
  {building:60908477,from:4,to:3,at:22.1,name:'FLEX',retail:'clothes',fascia:{width:13.4,tone:0x6e2623}},
  {building:60908477,from:4,to:3,at:35.8,name:'Люксоптика',retail:'optician',fascia:{width:13.4,tone:0x327047}},
  {building:60908477,from:4,to:3,at:48,name:'Аптека Знижки',retail:'pharmacy',fascia:{width:10.2,tone:0x388149,design:'discount149'}},
  {building:60908477,from:4,to:3,at:59.4,name:'Art Service',retail:'yes',fascia:{width:5.6,tone:0x263e70}},
  {building:60908477,from:4,to:3,at:70.3,name:'ARISTA',retail:'jewelry',fascia:{width:5,tone:0x23201e}},
  {building:60908477,from:4,to:3,at:80.8,name:'Штори Розпродаж',retail:'curtain',fascia:{width:11.4,tone:0x962e26}}
]

const photographedBuildings=new Set(photographed.map(s=>s.building))
for(const [,,,wall] of datedPins.values())if(wall)photographedBuildings.add(wall.building)
const wallPoint=(p:Point[],from:number,to:number,at:number):Point=>{
  const [ax,az]=p[from],[bx,bz]=p[to],l=Math.hypot(bx-ax,bz-az)
  return [ax+(bx-ax)*at/l,az+(bz-az)*at/l]
}
const near=(b:Building,[x,z]:Point,r:number)=>b.p.some(([u,v],i)=>{
  const [s,t]=b.p[(i+1)%b.p.length],dx=s-u,dz=t-v,k=Math.max(0,Math.min(1,((x-u)*dx+(z-v)*dz)/(dx*dx+dz*dz)))
  return Math.hypot(x-u-k*dx,z-v-k*dz)<r
})

export function eraItems(items:Item[],buildings:Building[]):Item[]{
  const bookBuilding=buildings.find(b=>b.id===bookshop.building&&b.p.length===14)
  const bookPoint:Item|undefined=bookBuilding?{
    type:'shop',node:bookshop.node,name:'Книжковий клуб',retail:'books',
    p:wallPoint(bookBuilding.p,0,13,bookshop.center)
  }:undefined
  const scope=buildings.filter(b=>eraBuildings.has(b.id))
  const counted=(i:Item)=>tenantAmenities.has(i.retail??'')||eraTrades.has(i.retail??'')||scope.some(b=>near(b,i.p,9))
  // A documented sign alone does not date the neighbouring OSM pins.
  const fronts=new Map(buildings.filter(b=>photographedBuildings.has(b.id)).map(b=>[b.id,b]))
  const added=photographed.flatMap(s=>{
    const b=fronts.get(s.building)
    if(!b||b.p.length<=Math.max(s.from,s.to))return []
    return [{type:'shop',p:wallPoint(b.p,s.from,s.to,s.at),name:s.name,retail:s.retail,fascia:s.fascia} as Item]
  })
  // Player recollection at Героїв Крут 5 / Жаботинського 1. Only the
  // street side is known. See docs/places/heroiv-krut-shop.md.
  const krut=buildings.find(b=>b.id===312042783&&b.number==='1/5'&&b.p.length===6)
  if(krut)added.push({type:'shop',name:'Магазин',p:wallPoint(krut.p,1,0,16)})
  // Address confirmed by the retailer. The end bay is an estimate from #128.
  const prostor=buildings.find(b=>b.id===47497173&&b.p.length===4)
  if(prostor)added.push({type:'shop',name:'PROSTOR',retail:'cosmetics',
    p:wallPoint(prostor.p,2,1,7),fascia:{width:10.6,tone:0xc83065}})
  // Adjacent portals in the March 2016 photo. Do not reassign the later barber pin.
  const twelve=buildings.find(b=>b.id===1297695760&&b.p.length===6)
  if(twelve)for(const [name,retail,at] of [['Грация','clothes',17.85],['Одиссей','books',24.05]] as const)
    added.push({type:'shop',p:wallPoint(twelve.p,5,4,at),name,retail})
  // EVA occupies the wing from the cinema posters to the corner. Keep
  // the mapped chain identity. The later pins would cover its windows.
  const cinema=buildings.find(b=>b.id===52501585&&b.p.length===8)
  // Catalogue cafes carry their own dated evidence; anonymous cafes keep no sign.
  const era=(i:Item):Item=>{
    if(i.type!=='shop'||i.node===undefined||cafeFor(i)||unnamedFood.has(i.node)||modelled.has(i.node))return i
    // The side entrance at 153 was an unnamed cafe in the period.
    // Рандеву was added in 2026 and the directory puts it at Stalevariv 15.
    if(i.node===622289926&&i.retail==='cafe')return {...i,name:'Кафе',fascia:{width:3.85,tone:0x483327}}
    // The 2015 donation ledger identifies the branch. Keep the mapped
    // entrance and the original anonymous bay width at Sobornyi 228.
    if(i.node===705716127&&i.retail==='pharmacy')return {...i,name:'Народная аптека',fascia:{width:3.46,tone:0xfffdf4}}
    // Profspilok 1. The basement shop has a stair sign, no street-level glazing.
    if(i.node===4384886151)return {...i,type:'basement',name:'Палітра смаку'}
    const pin=datedPins.get(i.node)
    if(pin){
      const [name,width,tone,wall,retail=i.retail,ink]=pin
      const b=wall&&fronts.get(wall.building)
      const p=wall&&b&&b.p.length>Math.max(wall.from,wall.to)?wallPoint(b.p,wall.from,wall.to,wall.at):i.p
      return {...i,name,retail,fascia:{width,tone,ink},p}
    }
    if(cinema){
      if(i.node===13472915790&&i.name==='EVA')return {...i,p:wallPoint(cinema.p,2,1,83.4),fascia:{width:27,tone:0xf77921}}
      if(i.node===13472915787||i.node===13472915789||i.node===13472915791)return {type:'frontage',p:i.p}
    }
    if(stalevarivLater.has(i.node))return {type:'frontage',p:i.p,node:i.node}
    // The January 2015 photo at no. 23 shows only the trade, not today's brand.
    if(i.node===12739670636)return {...i,name:'СТОМАТОЛОГИЯ'}
    // The August 2016 photo still shows RD Bank in the corner later
    // occupied by DRINK хата. Preserve the existing approach without that sign.
    if(i.node===bookshop.laterNode)return {type:'frontage',p:i.p} as Item
    if(i.node===towerRetail.gold.node)return {...i,name:'Золотий Вік'}
    if(i.name&&unverified.get(i.node)===i.name)return {type:'frontage',p:i.p,node:i.node}
    const historical=succeeded.get(i.node)
    if(historical&&historical.current===i.name)return {...i,name:historical.name,retail:historical.retail}
    const key='n'+i.node
    const verifiedLater=i.name!==undefined&&(sobornyiLater.get(i.node)===i.name||
      laterChains.has(i.name)||billaLater.get(i.node)===i.name)
    if(verifiedLater||i.node>eraLimit&&counted(i)||laterTenants.has(key))return {type:'frontage',p:i.p} as Item
    if(unsigned.has(i.node)){const {name:_,...rest}=i;return rest}
    const trade=wallTrades.get(i.node)
    const name=label(renamed.get(key)??i.name,i.retail)??(trade&&trade.shop===i.retail?trade.label:undefined)
    return name===i.name||!name?i:{...i,name}
  }
  if(bookPoint)added.push(bookPoint)
  const tower=buildings.find(b=>b.id===towerRetail.building&&b.p.length===4)
  if(tower){
    const {allo}=towerRetail
    added.push({type:'shop',node:allo.node,name:'Алло',retail:'mobile_phone',
      p:wallPoint(tower.p,allo.from,allo.to,allo.center)})
  }
  const leshchynskyi=buildings.find(b=>b.id===leshchynskyiBuilding&&b.p.length===8)
  if(leshchynskyi)for(const [node,{from,to,center,name,retail}] of leshchynskyiShops){
    added.push({type:'shop',node,name,retail,p:wallPoint(leshchynskyi.p,from,to,center)})
  }
  return [...items.map(era),...added]
}
