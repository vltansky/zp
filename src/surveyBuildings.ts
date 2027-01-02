import {borodynskyiPanels,renesansBlocks} from './borodynskyiPanels.ts'
import {kosmosWalls} from './kosmosPanels.ts'
import {tr} from './i18n.ts'
import {buildingStyle,photographedWall,type BlockWall} from './buildingStyle.ts'
import {countedFloors} from './countedFloors.ts'
import type {AddressData} from './addressSearch.ts'
import type {Building,Place,Point} from './types.ts'

// Counts may still drive the model when only a partial view exists.
// Keep this distinction and the dates in sync with qa/seen/.
// The model gets these storey counts from other inputs.
const marketStoreys=[[113812701,2],[353742189,3],[353744468,1],[353744524,1],[513552275,1],[513552280,1],[513552281,1]] as const
const observedFloors=new Map([...countedFloors,...marketStoreys,[311086509,1] as const,[52500968,5] as const,[354362963,4] as const,...renesansBlocks.map(id=>[id,4] as const),[300601890,1] as const,[60905873,5] as const,[300601884,1] as const,[420164323,1] as const,[387320198,1] as const,[1162062571,1] as const,[402132689,1] as const,[419708522,2] as const,[734622855,12] as const,[476436605,1] as const,[112049990,1] as const,[5390584,9] as const,[353915984,1] as const,[303929126,4] as const,[311086772,1] as const,[311086360,5] as const,[311086789,1] as const,[154244035,12] as const,[154244046,12] as const,[60905855,5] as const,[164041840,3] as const,[195056869,3] as const,[195056695,5] as const,[161851491,5] as const,[112787644,9] as const])
// Text records and the undated Motorobudivnykiv photo date the lookup, not a photograph.
const series=new Set(borodynskyiPanels)
const renesans=new Set(renesansBlocks)
const records=new Set([...series,...kosmosWalls.map(([id])=>id),311086360,154244035,154244046,530772047,311086423,1384451691,191695960,476437856,355061496,115330946,115330947,115330955,117092384,117092411,163207059,161851491])
const recordsJan2027=new Set([...renesansBlocks,102808891,200241834,200241861,1468993141,1452058378,311086484,143232593,529210791,300598215,283632961,163207055,311086234,311086429,311086621])
const yearOnly2011=new Set([311086792,163207061,475603812,214149935,353915984])
const yearOnly2016=new Set([311086469,311086279,893126049,300601890,60905873,300601884,420164323,387320198,1162062571,402132689,419708522,734622855,476436605,112049990,5390584,117092392,303929126,311086772,311086781,311086518,311086646,311086705,311086312,311086478,311086590,311086507,311086344,445049845,112787644,476437850,476437853,476437854,476437852,293586308,840153305,516995484,311086789])
const estimates=new Map([
  [303929126,tr('Кількість поверхів на панорамі приблизна.')],
  [117092392,tr('Кількість поверхів на панорамі приблизна.')],
  [311086646,tr('Кількість поверхів на панорамі приблизна.')],
  [893126049,tr('Поверховість узято для всього будинку до поділу на секції.')],
  [530772047,tr('Поверховість узято для всього будинку до поділу на секції.')],
  [311086344,tr('Кількість поверхів на панорамі приблизна.')],
  [476437853,tr('Кількість поверхів на панорамі приблизна.')],
  [476437854,tr('Кількість поверхів на панорамі приблизна.')],
  [476437852,tr('Кількість поверхів на панорамі приблизна.')],
  [115330955,tr('В оголошеннях вказано 11 або 12 поверхів.')],
  [60908530,tr('Кількість поверхів на панорамі приблизна.')],
  [112678860,tr('Кількість поверхів на панорамі приблизна.')],
  [112577420,tr('Дерево закриває нижній ряд вікон.')],
  [143232568,tr('Нижню частину закривають дерева. Оцінка за сусіднім будинком на Яценка, 16-А.')],
  [196972946,tr('Дерева закривають нижні ряди вікон.')],
  [165613417,tr('Кількість поверхів на панорамі приблизна.')],
  [164165397,tr('Кількість поверхів на панорамі приблизна.')],
  [52500957,tr('Кількість поверхів на панорамі приблизна.')],
  [60905941,tr('Кількість поверхів на панорамі приблизна.')]
])
// Шкільна, street panoramas of July 2015.
const shkilna=new Set([52500968,354362963,164165397,300601887,52500957,60905941,354412802])
const hidden=new Set([60905911,60905809,60905903,60905906,60905831])
const walls:Record<BlockWall,string>={brick:tr('Цегла'),panel:tr('Панелі'),render:tr('Штукатурка або облицювання')}
export function observations(way:number){
  const wall=series.has(way)?'panel':renesans.has(way)?'render':photographedWall.get(way),levels=observedFloors.get(way)
  return {wall,levels:hidden.has(way)?null:levels,uncertain:estimates.has(way),
    captured:shkilna.has(way)?'2015-07':recordsJan2027.has(way)?'2027-01':records.has(way)?'2026-12':yearOnly2016.has(way)?'2016':way===98942005?'2021-09':way===98977331?'2017-11':yearOnly2011.has(way)?'2011':'2016-08'}
}

export function surveyHouses(buildings:Building[],index:Pick<AddressData,'streets'|'addresses'>){
  const names=new Map<number,string>()
  for(const [street,no,,,key,guess] of index.addresses){
    if(!guess&&key.startsWith('w'))names.set(Number(key.slice(1)),index.streets[street][0]+', '+no)
  }
  // These are inspection targets, never player spawn points.
  const houses:Place[]=[]
  for(const b of buildings){
    const way=b.id
    if(!series.has(way)&&!photographedWall.has(way)&&!observedFloors.has(way)&&!hidden.has(way))continue
    const p:Point=[0,0]
    for(const [x,z] of b.p){p[0]+=x/b.p.length;p[1]+=z/b.p.length}
    const name=way===60908530?tr('Головпоштамт'):names.get(way)??tr('Контур ')+way
    houses.push({id:'b'+way,name,way,current:'',note:'',p,target:p})
  }
  return houses.sort((a,b)=>a.name.localeCompare(b.name,'uk',{numeric:true}))
}

export function compareHouse(b:Building){
  const o=observations(b.id)
  const style=buildingStyle(b)
  const finish=style.brick?'brick':style.tiled||style.block==='panel'?'panel':'render'
  const rows=[]
  if(o.wall)rows.push([tr('Фасад'),walls[o.wall],walls[finish]])
  if(o.levels!==undefined){
    const shown=o.levels===null?tr('Закрито деревами'):o.uncertain?tr('Орієнтовно ')+o.levels:String(o.levels)
    rows.push([tr('Поверхи'),shown,String(style.levels)])
  }
  const date=o.captured==='2027-01'?tr('Дані перевірено у січні 2027'):
    o.captured==='2026-12'?tr('Дані перевірено у грудні 2026'):
    o.captured==='2021-09'?tr('Світлина · вересень 2021'):
    o.captured==='2017-11'?tr('Світлина · листопад 2017'):
    tr('Панорама')+' · '+(o.captured==='2016'?o.captured:o.captured==='2011'?tr('2011 рік'):o.captured==='2015-07'?tr('липень 2015'):tr('серпень 2016'))
  return {rows,note:estimates.get(b.id),date,estimated:o.uncertain||o.levels===null}
}
