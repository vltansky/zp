import {kosmosPanoramaWalls,kosmosWalls} from './kosmosPanels.ts'
import {borodynskyiPanels} from './borodynskyiPanels.ts'
import {streetBlocks as stalevarivBlocks} from './stalevarivBlocks.ts'
import {fanatskaLibrary,libraryFacade} from './damYards09LibraryPlan.ts'
import {parkovyi11} from './damYards02Garden.ts'
import {damYards05Mass} from './damYards05Plan.ts'
import {medvedevaPorchId} from './metalYardsMedvedeva.ts'
import {isSchool,schoolFinishes} from './schoolSites.ts'
import {avenueHeritage,nonResidentialWings} from './avenueHeritage.ts'
import {centres} from './centrePlan.ts'
import {districtPaint,renderZone} from './neighbourhood.ts'
import {studentHalls} from './entrances.ts'
import {schools} from './schoolSites.ts'
import {profiles} from './profiles.ts'
import {steelId} from './courtyardArchPlan.ts'
import {brickFronts} from './porchPlan.ts'
import {precast} from './bond.ts'
import {estimatedFloors} from './residential.ts'
import {depots,massing,parapet} from './massing.ts'
import {gymnasiumId,levels as gymnasiumLevels,rise as gymnasiumRise,palette as gymnasiumPalette} from './gymnasiumPlan.ts'
import {institutionKind,institutions,typology} from './institutionPlan.ts'
import {coveredHallId,marketPavilion,pavilionRise} from './bazaarGrounds.ts'
import {surveyedFinish,surveyedHome} from './surveyedHome.ts'
import type {Building} from './types.ts'

export function hash(seed: number) {
  let k = Math.imul(seed ^ seed >>> 16, 0x7feb352d)
  k = Math.imul(k ^ k >>> 15, 0x846ca68b)
  return ((k ^ k >>> 16) >>> 0) / 4294967296
}
// Weathered asbestos sheet on most private homes, painted red or green on a
// few. The street and the view from the air share it.
export const sheetTone=(id:number)=>
  hash(id+5)>.88?0x7c4133:hash(id+5)>.83?0x4f6152:hash(id+42)>.58?0x7d7a73:hash(id+42)>.25?0x8b8982:0x6c6f6d

export function pick(colors:number[],seed:number){return colors[Math.floor(hash(seed)*colors.length)]}

const squareBlocks=new Set([60908477,60908481])
const avenueTones=new Map([
  [60908477,0xd8b48d],[60908481,0xd6b896],
  [113812710,0xddd1bc],[114520204,0xe0d4bc],[163553701,0xbc9b7f],
  [162775568,0xb39779],[162775557,0xb79372],[164165399,0xae9275],[60905833,0xbca186],
  // Pale paint of 20 on the August 2016 panorama, #396.
  [516781902,0xdfe5dd]
])
// Storeys, floor height and finish read from photographs. Unlike profiles
// these keep the generated doors and the residential window grid.
// 149, 151, 186-А: buff ceramic ashlar of the Vegman ensemble (2013–2015 photos).
// 24/41: four storeys with the tower.
// A storey count alone keeps the usual rise and the surveyed wall below.
const photographed=new Map<number,[number,number,number]|[number]>([
  [476436605,[1,3.16,0x805d48]], // Кафе на Чарівній, 64. docs/places/charivna-44.md
  [303929126,[4]], // Пожежне депо, docs/places/fire-hall.md
  [311086578,[2,3.44,0xd4d1c5]], // Історична, 49-А. See docs/places/istorychna-fok.md.
  [311086772,[1]], // Один високий торговий зал (docs/places/maiborody-shop.md)
  [311086360,[5]], // Республіканська, 88 (docs/places/respublikanska-88.md)
  // Shkilna 6 and Ukrainska 37. Twelve storeys each, estimated rise
  // and pale finish from the 2016 corner view. docs/places/shkilna-towers.md
  [154244035,[12,3.05,0xc9c2b2]],[154244046,[12,3.05,0xc9c2b2]],
  // №85 on Osnovna, two window rows in August 2016. See docs/places/zavodskyi-schools.md.
  [1551796994,[2,3.8,0xb2d5e2]],
  // Three double courses above the arcade. See docs/places/kosmos.md.
  [300505633,[4,4,0xe8e5df]],
  [194517341,[2,3.52,0xccc8b8]],
  [60908481,[5,3.55,0xd3b58a]],[60908477,[5,3.55,0xd3b58a]],[1383635459,[5,3.68,0xd3b58a]],
  [143977979,[4,3.35,0xe5d4ad]],
  [fanatskaLibrary,[1,3.64,libraryFacade]],
  [parkovyi11,[4,3.2,0xc1b5a0]],
  [164367211,[2,3.37,0xd4c4a8]],[164367178,[2,3.55,0xcfb899]],[379096451,[3,3.55,0xe1d6bb]],
  [163553702,[3,3.55,0xb9a78e]],[medvedevaPorchId,[2,3.55,0xa99880]],
  // Shkilna, 2: white glazed tile, four window bands. See docs/places/shkilna.md.
  [354362963,[4,3.4,0xd6d5cd]],
  // The boiler house next to it, a single glazed storey.
  [354362948,[1,7.84,0xb09a82]],
  // Main post office: 4.2 m from sill to sill on the August 2016 panorama.
  [60908530,[5,4.2,0xb79a72]],
  // Pivdenne shose, 72: brick office block, cornice 19.3 m above the grade.
  [475603812,[4,4.66,0x9b5647]],
  // Gymnasium №50 (1936): three storeys over a raised ground floor, 2014 street photos.
  [gymnasiumId,[gymnasiumLevels,gymnasiumRise,gymnasiumPalette.wing]]
])
// White sandwich panel, cream render and blue-grey sheet of the market rows.
const pavilions=[0xe9e6dc,0xd8d2c0,0xb8c4c8,0xcfd8d0,0xe4dccb]
export const plaster=[0xe0c8a6,0xb7b8ad,0xeec9a5,0xd4cbb7,0xe7d7ba,0xccc2b4,0xe4d5b8,0xd9a78c,0xeddaae]
const masonry=[0xe8dfc5,0xc89475,0xe1e2da,0xe0c79f,0xe6d5be]
// What Soviet blocks are really built of. Fourteen blocks picked at random and
// looked up on the August 2016 street panoramas: of eight with five storeys six
// are bare ochre-grey silicate brick, of six with nine storeys four are
// grey concrete panel and two are brick. OSM tags a wall material on twenty of
// them, so the rest are drawn in the same proportion. docs/block-walls.md
export type BlockWall='brick'|'panel'|'render'
const blockTones:Record<BlockWall,number[]>={
  brick:[0xc4b18f,0xbbaa8a,0xb3a588,0xc9b99c,0xa9a08c,0xb9ad96,0xcfc6b2],
  panel:[0xc6c8c4,0xbabebd,0xcfcdc5,0xb6bbc0,0xd6d5cf,0xc1bfb6],
  render:[0xa09d9c,0xcbbfa6,0xd4c8b0,0xb1aba0,0xbfb39d]
}
// qa/seen/baburka-panel-colours.json. The red plinth alone gives no wall material.
const baburkaTones=new Map([
  [98977342,0xb5b8b8],[112067850,0xbcc1c2],[112067855,0xc5c9c7],[112167214,0xc7caca],
  [112313139,0xbfc4c6],[200241902,0xb6bbbd],[99145218,0xb8b5ab],[112167213,0xe0e1dc],
  [112260616,0xc7cdd1],[51014136,0xa7aeaf],[51014137,0xaab1b3],[51014138,0xadb5b5],
  [51014146,0xb2bfc6],[50884889,0xa8b8ae],[6152833,0xcbbfae],[310983658,0xb8c6bf],
  [310983659,0xc9b1ab],[112067836,0xbcc1c2],[1541094823,0xb6bfc2],
])
const wallTones=new Map([...baburkaTones,
  [122371491,0xaebfc0],[47497174,0xa9bcc2],[164356368,0xb9ae94],[91234927,0xbcc3cb],[91234924,0xb28d70],[60908532,0xb8a88f],[60908551,0xc6b491],[163559971,0xb4b1af],[60905928,0xc0ae92],
  [112577408,0xd2c5a9],[112577456,0xb2b2ae],[118587483,0xd2c6ac],[161851491,0xe2ada5],
  [163207061,0xc3c0b7],
  [311086279,0xb6a18a],[893126049,0xb6a18a],
  [311086518,0xc6b499],[311086646,0xc6b499],[311086705,0xc9bba1],
  [734622855,0xbb8263],[112787644,0xdbc392],[60905870,0xd3c8b4],[60905941,0xd2b996]])
const borodynskyiSeries=new Set(borodynskyiPanels)
export const photographedWall=new Map<number,BlockWall>([
  [129559733,'render'], // Поштова, 43/15 (docs/places/poshtova-43.md)
  ...kosmosWalls,
  ...kosmosPanoramaWalls,
  [129560735,'panel'],[129560675,'panel'],[311086690,'brick'], // qa/seen/workshop-glazing.json
  [161851491,'render'], // Моторобудівників, 64 (docs/places/motorobudivnykiv-64.md)
  ...Array.from(baburkaTones.keys(),id=>[id,'panel'] as const),
  // qa/seen/baburka-panels.json
  [1380354175,'panel'],[6430167,'panel'],[200241784,'panel'],[200241809,'panel'],[200241821,'panel'],
  [200241827,'panel'],[99860863,'panel'],[200241855,'panel'],[99145189,'panel'],[310983687,'panel'],
  // qa/seen/baburka-panel-ends.json
  [200241898,'panel'],[200241788,'panel'],[200241824,'panel'],[1330759876,'panel'],[112260620,'panel'],
  [112167212,'panel'],[98977354,'panel'],[102808893,'panel'],[99145203,'panel'],[99145215,'panel'],
  [102808891,'brick'],[200241834,'brick'],[200241861,'brick'], // qa/seen/baburka-brick-towers.json
  [98942005,'brick'], // Запорізького Козацтва, 17-А (docs/places/baburka.md)
  [115330947,'brick'], // Центральний, 22-А (docs/places/centralnyi-towers.md)
  [163207061,'brick'], // Дитсадок на Краківській
  [163207059,'brick'], // Академіка Муравченка, 7, building record in docs/places/muravchenka.md
  [60908532,'brick'],[60908551,'brick'],[164033423,'brick'],[353755043,'brick'],[164372298,'brick'],
  [168892931,'brick'],[60905928,'brick'],[195056896,'brick'],[163559971,'render'],[335257865,'panel'],[154151739,'panel'],
  // The center, three to five storeys: every block below shows its brick.
  [88676130,'brick'],[60908585,'brick'],[60908485,'brick'],[60908468,'brick'],[112577453,'brick'],[60908578,'brick'],
  [115537703,'brick'],[164372379,'brick'],[118587476,'brick'],[138219143,'brick'],[184437844,'brick'],
  [164362731,'brick'],[90815175,'brick'],
  // Painted panels on Peremohy 49 and 55, cream render on Honcharenka 27.
  [122371491,'panel'],[47497174,'panel'],[164356368,'render'],
  // Rekordna 26-А is a bare brick works, 26-Г offices in grey cladding cassettes.
  [303929126,'brick'], // Високий корпус над депо
  [112049990,'render'], // АТБ біля бульвару Будівельників
  [311086772,'brick'], // Крамниця біля Вроцлавської
  [311086279,'brick'],[893126049,'brick'], // Історична, 40 (docs/places/istorychna-40.md)
  [311086781,'panel'],[311086518,'brick'],[311086646,'brick'],[311086705,'brick'], // Платона Майбороди
  [91234924,'brick'],[91234927,'panel'],
  // Blocks from countedFloors.ts, bare brick on the same panoramas.
  [117092392,'brick'], // Патріотична, 82
  [1453778289,'brick'],[91234453,'brick'],[112577420,'brick'],[143232562,'brick'],[143232568,'brick'],
  [60905870,'brick'],[164033455,'brick'],[196972946,'brick'],[165613417,'brick'],[60905824,'brick'],[60905900,'brick'],
  [60905914,'brick'],[164425767,'brick'],[353766678,'brick'],[279454653,'brick'],[60905942,'render'],
  // Honcharenka 10 and 10-А, Zhabotynskoho 13 and the block behind the
  // two-storey shops on Sobornyi. See docs/places/sobornyi-depth.md.
  [112577408,'brick'],[112577456,'render'],[118587483,'brick'],[60908593,'panel'],
  [283632961,'render'], // Санктуарій на Заводській
  [163207055,'brick'], // Школа фізичної культури №18
  [311086360,'panel'], // Республіканська, 88
  [734622855,'brick'], // Поштова, 119 (docs/places/poshtova-119.md)
  [143232593,'panel'],[529210791,'panel'], // Козача, 47 і 49 (docs/places/kozacha.md)
  [112787644,'panel'], // Новокузнецька, 21 (docs/places/pisky.md)
  // Shkilna 1-А, 3, 5, 7 and the corner tower, July 2015 (docs/places/shkilna.md)
  [52500968,'render'],[354362963,'render'],[164165397,'brick'],[300601887,'brick'],[52500957,'brick'],[60905941,'brick'],
  // Kosmichna 98 over the cellar cafe of issue #246, and its neighbour 100.
  [195056869,'brick'],[195056695,'brick']
])
// Metres around the middle of the streets that were looked at: from Aliuminiieva
// to Peremohy and from Metalurhiv to Rekordna. No claim is made beyond them.
const seenCenter={x:500,z:250,reach:1300}
// Most of the center is mapped as building=yes, so its blocks never reached the
// rule for apartments and stayed painted. A house number and no name of its own
// tells a block of flats from a works or an institution.
function centralBlock(b:Building,type:string,levels:number){
  if(levels<3||levels>5||!b.p.length||b.name||b.amenity||!b.number&&type==='yes')return false
  if(type!=='yes'&&type!=='apartments'&&type!=='residential')return false
  const [x,z]=b.p[0]
  return Math.hypot(x-seenCenter.x,z-seenCenter.z)<seenCenter.reach
}
function blockWall(building:Building,levels:number,central:boolean,plain=false):BlockWall|undefined{
  const {id}=building
  const known=photographedWall.get(id)
  if(known)return known
  // Series 96 is common in Baburka 15–18. Only infer the untagged 9/10-storey
  // rows around Rubana; mapped finishes and surveyed walls win (docs/block-walls.md).
  if((building.levels===9||building.levels===10)&&building.type==='apartments'&&building.p.length&&
    building.p.every(([x,z])=>x>=-7700&&x<=-6300&&z>=1000&&z<=2400))return 'panel'
  const draw=hash(id+56)
  // Fourteen of the fifteen that trees leave visible are bare brick.
  if(plain||central&&levels<5)return draw<.93?'brick':'render'
  if(levels<5)return
  return levels>=9?(draw<.65?'panel':'brick'):draw<.75?'brick':draw<.88?'panel':'render'
}
const publicUses=new Set(['hospital','school','university','college','kindergarten','public','civic',
  'church','temple','synagogue','kingdom_hall','cinema','office','train_station','market','retail','commercial'])

// 894 of the 905 local house/detached footprints up to 150 m² with
// recorded height or storey data are single storey. This is a fallback
// for explicit homes, never a survey or an apartment classification.
// Even without an address number, 804 of 807 labelled homes have one floor.
// Roofs added by data/home_survey.py have no number; most of them fill the
// private districts, so they share the fallback up to a larger plan.
function compactDwelling(b:Building){
  const surveyed=surveyedHome(b.id)
  if((b.type!=='house'&&b.type!=='detached')||b.name||b.shop||b.roof||
    b.height!=null||b.levels!=null||b.p.length<3||b.p.length>9)return false
  let twice=0
  for(const [i,[x,z]] of b.p.entries()){
    const [a,c]=b.p[(i+1)%b.p.length]
    twice+=x*c-z*a
  }
  return Math.abs(twice)<=(surveyed?900:300)
}

// Use the same surveyed overrides, fallbacks and colour seed at street
// level and across the river. A fallback floor count is never evidence.
export function buildingStyle(building:Building){
  const {id}=building
  // Resolve the use before residential inference. The skyline and the
  // walkable model must agree even when OSM has only building=yes.
  const type=schools.has(id)?'school':building.type
  const profile=profiles.get(id)
  // Manual silhouettes own their whole mesh. For street elevations retain
  // the normal shop, passage and entrance paths, including the distant mesh.
  const old=building.oldTown
  const heritage=profile?undefined:avenueHeritage.get(id)??(old&&([-1,old.storeys,old.rise,old.colour,old.form] as const))
  const small=!profile&&depots.has(type)
  const street=stalevarivBlocks.get(id)
  const survey=building.material?undefined:brickFronts.get(id)??(street?.brick?[street.wall,street.base] as [number,number]:undefined)
  const academy=studentHalls.has(id)
  const school=isSchool(building)
  const finish=!profile&&!building.material&&!survey?schoolFinishes.get(id):undefined
  const made=surveyedHome(id)&&type==='house'?surveyedFinish(id):undefined
  // A shop node in a residential block cannot change its host's roofline.
  const market=!profile&&!building.tradeHall&&building.shop==='supermarket'&&(type==='yes'||type==='retail')&&
    (building.levels??1)===1&&!building.height
  const seen=damYards05Mass.get(id)??photographed.get(id)
  // Mapped trading rows and lock-ups on market grounds are one storey.
  // A housing register reading means flats, never a trading row.
  const stall=!profile&&!heritage&&!seen&&marketPavilion(building)&&estimatedFloors(building)==null
  const hall=id===coveredHallId
  const estimated=profile||market||heritage||school||stall?undefined:estimatedFloors(building)
  // Public buildings without a storey count, use or plan-depth rule take
  // their typical project (institutionPlan.ts).
  const civic=institutions.get(building),typical=civic&&typology[civic.kind]
  // Schools and institutions keep their own projects; a neighbour guess fills only the rest.
  const guess=school||civic?undefined:building.guess
  // Preserve hand-fitted volumes before inferring storeys from plan depth.
  // A neighbour guess outranks the plan-depth rule; it scores better on the
  // hold-out in docs/floor-guess.md.
  const mass=profile||seen||heritage||market||stall||centres.has(id)||guess!=null?undefined:massing(school&&type!=='school'?{...building,type:'school'}:building)
  // Quarter 8 has three residential rows above the commercial ground floor.
  // Only correct the old three-row tag, so future surveys still take priority.
  const mappedRows=(id===430218954||id===163557387)&&building.levels===3?undefined:building.levels
  // Side wings lack levels in this extract. A future measured height wins.
  const wing=building.height||building.levels?undefined:id===1328912591?4:id===430218952?3:undefined
  const compact=!profile&&!market&&!heritage&&!survey&&type===building.type&&compactDwelling(building)
  const levels=stall?1:profile?.[0]??seen?.[0]??wing??mass?.levels??mappedRows??heritage?.[1]??(market?1:estimated)??(building.height?Math.round(building.height/3.2):typical?typical[0]:small?1:school?3:compact?1:guess??(type==='apartments'?5:2))
  const central=centralBlock(building,type,levels)
  // Fitted paint keeps its own wall unless a photograph names it: a corner in places/ may add only a tone.
  // Everything else follows the 2016 count.
  const block=levels===9&&borodynskyiSeries.has(id)&&!building.material&&!building.colour?'panel':
    profile||heritage||survey||seen?.length===3||building.material||building.colour&&!photographedWall.has(id)||street||academy||school||finish||
    avenueTones.has(id)||id===52500958||id===steelId||type!=='apartments'&&!central&&!photographedWall.has(id)||renderZone(building)&&!photographedWall.has(id)?undefined:blockWall(building,levels,central,central&&type==='yes')
  const brick=made?.[1]??finish?.brick??(building.material?undefined:street?.brick)??(heritage&&!building.material?heritage[4]==='brick':id===164367202||id===164367169||id===164367174||academy||!!survey||id===60908530||id===475603812||id===118587485||id===118587612||id===118587605||id===47497166||!profile&&(building.material==='brick'||!building.material&&(block?block==='brick':hash(id+56)>.77)))
  const steel=id===steelId
  const centre=centres.get(id)
  // Typical eaves for standalone steel boxes and masonry lock-ups. Explicit
  // heights and surveyed profiles still take precedence over this fallback.
  const fallbackRise=type==='garage'?2.35:type==='garages'?2.85:levels<4?3.44:3.05
  const rise=stall?pavilionRise(building):hall?6.4:centre&&!building.height?(centre[2]-.66)/levels:market?(id===300802201?5.03:4.5):steel?3.78:squareBlocks.has(id)?3.68:id===6368086?4.35:profile?.[1]??seen?.[1]??mass?.rise??(building.height?building.height/Math.max(1,levels):heritage?.[2]??(typical?typical[1]:fallbackRise))
  const tiled=!profile&&!heritage&&precast(building)
  const zone=!brick&&!profile&&!tiled&&renderZone(building)
  const tint=stall?pick(pavilions,id):hall?0xe2b5b4:academy?0xd4bd94:steel?0xe4b387:profile?.[2]??seen?.[2]??survey?.[0]??street?.wall??finish?.wall??(id===52500958?0xe0ceb1:avenueTones.get(id))??(building.colour&&/^#[0-9a-fA-F]{6}$/.test(building.colour)?parseInt(building.colour.slice(1),16):heritage?.[3]??(made?made[0]:tiled?pick([0xdfded8,0xe0e1dd,0xdadbd7,0xd7dad5],id):block?wallTones.get(id)??pick(blockTones[block],id):pick(brick?masonry:zone?districtPaint[zone]:plaster,id)))
  // A hospital or a palace of culture mapped as building=yes has no flats.
  // Hostels do, and so may a tall unnamed block on a campus.
  const publicHall=school||!!civic&&!street&&!/гуртожит/iu.test(building.name??'')&&(!!institutionKind(building)||levels<5)||heritage?.[4]==='civic'||publicUses.has(type)||id===60905925||type==='yes'&&!!building.name&&
    /^(автовокзал|автостанція|річковий вокзал|музей|театр|кінотеатр|палац|бібліотека)(?: |$)/iu.test(building.name)
  const flat=stall||hall||!profile&&!heritage&&!seen&&!centres.has(id)&&levels<5&&parapet(building)
  const domesticBalconies=!small&&!publicHall&&!stall&&(!heritage||heritage[4]==='block')&&!nonResidentialWings.get(type)?.has(id)
  return {domesticBalconies,mass,flat,type,heritage,publicHall,market,stall,hall,profile,small,compact,survey,brick,estimated,levels,steel,rise,tiled,tint,block}
}

export function windowCount(type:string,levels:number,width:number){
  return Math.floor(width/(type==='school'?2.7:levels>5?3.17:3.44))
}
