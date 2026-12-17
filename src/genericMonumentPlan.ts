import type {Point} from './types.ts'

// Generic plinths for the `monument` items that have no bespoke sculpture in
// monumentPlan.ts. The OSM node fixes the centre; yaw turns the plaque (+z)
// toward the nearest street or path. Dates and removals: docs/monuments.md.
export type Archetype='figure'|'group'|'relief'|'bust'|'stele'|'obelisk'|'flame'|'cross'|'plaque'|'wallPlaque'|
  'idol'|'circle'|'gun'|'tank'|'turret'|'jet'|'tractor'|'engine'
export interface GenericMonument {node:number;p:Point;yaw:number;name?:string;memorial?:string;form?:Archetype;
  plaque?:string;pose?:'mace'|'cross';small?:boolean;since:string}

export const genericMonuments:GenericMonument[]=[
  {node:14076500539,p:[-1190.49,-1166.2],yaw:.88,name:"Пам'ятник Богдану Хмельницькому",plaque:'Богдан Хмельницький',pose:'mace',since:'1995, park entrance'},
  {node:2995675353,p:[6636.64,2712.2],yaw:2.92,name:'Андрію Первозванному',plaque:'Андрій Первозванний',pose:'cross',since:'2003-12-24'},
  {node:7444516691,p:[5444.92,3681.57],yaw:-2.48,name:"Пам'ятник студенту",since:'listed by uk-wiki, date unknown'},
  {node:7445160253,p:[5513.74,4433.99],yaw:-.57,name:'Дружба народов',memorial:'statue',since:'1953-54'},
  {node:429164405,p:[704.73,-209.84],yaw:-2.26,name:'Комбат',since:'1965-05-09'},
  {node:12090441814,p:[6406.49,1731.58],yaw:.09,name:'Тарас Шевченко',form:'bust',since:'1964 (uk-wiki) or 1989 (ru-wiki)'},
  {node:4634707285,p:[5608.57,2416.16],yaw:-2.7,name:"Пам'ятник льотчику Авальяні",form:'bust',plaque:'Льотчику Авальяні',since:'mapped Jan 2017'},
  {node:8277401252,p:[-2415.45,-2618.96],yaw:2.51,name:'О. В. Вінтер',form:'bust',plaque:'Олександр Вінтер',since:'1966'},
  {node:1533128833,p:[-1359,-1128.82],yaw:.35,name:'Воїнам 274 стрілкової дивізії, що захищали Запоріжжя від німецько-фашистських загарбників у серпні-жовтні 1941 р.',
    plaque:'Воїнам 274 стрілкової дивізії, що захищали Запоріжжя у серпні-жовтні 1941 р.',since:'mapped 2011'},
  {node:1533128840,p:[-1396.85,-1165.04],yaw:1.36,name:"Воїнам, загиблим при виконанні службових обов'язків у мирний час",since:'1997'},
  {node:2900787243,p:[5145.63,3983.52],yaw:-1,name:'Прикордонникам',since:'2012-06-22'},
  {node:2900787244,p:[5619.36,4570.41],yaw:.6,name:'Десантникам',since:'1970'},
  {node:13961871557,p:[5301.35,3829.46],yaw:.54,name:"Пам'ятник жертвам сталінських репресій",plaque:'Жертвам політичних репресій',since:'1996-05-28'},
  {node:7445073314,p:[4950.68,3778.16],yaw:-.88,name:'Братська могила загиблих під час національно-визвольних війн періоду 1917-1920',
    plaque:'Братська могила загиблих 1917-1920',since:'granite grave, mapped 2020'},
  {node:1013655370,p:[532.38,1.69],yaw:1.04,since:'mapped 2010'},
  {node:4695403492,p:[-2210.49,-2655.39],yaw:-2.08,since:'mapped 2017-02-20'},
  {node:8978847270,p:[6154.24,6753.98],yaw:1.83,since:'mapped 2021, date unknown'},
  {node:1026369794,p:[-2418.05,-2822.22],yaw:2.19,form:'obelisk',since:'mapped 2010, Hrebelna memorial'},
  {node:7448173239,p:[6409.66,3340.11],yaw:-.2,name:'Мемориал погибшим ВОВ',memorial:'war_memorial',since:'Soviet war memorial'},
  {node:7445073313,p:[4960.01,3770.29],yaw:.73,name:'Вічний вогонь',since:'Soviet eternal flame'},
  {node:7446783838,p:[5335.45,3411.34],yaw:-2.51,name:'Могила Осипа Гладкого (Кенотаф)',plaque:'Осип Гладкий',since:'2010-10-15'},
  {node:8485443748,p:[5488.88,4403.44],yaw:-.87,name:'2000 років христианству',form:'plaque',plaque:'2000 років християнству',since:'1997-01'},
  {node:13160664298,p:[912.9,5086.13],yaw:1.59,name:'Памятник Днепру',memorial:'plaque',
    plaque:'Колись цю річку звали Бористеном, а Скіфією - всі оці краї. Борис Мозолевський',since:'date unknown, stone'},
  {node:12387074021,p:[-2875.17,-1187.21],yaw:1.6,name:'Козакам Хмельницького',form:'plaque',since:'date unknown, reserve sign'},
  {node:13698374969,p:[5945,-1502.82],yaw:.62,memorial:'plaque',form:'wallPlaque',plaque:'Михайло Якович Билкін, 4 січня 1950 року',since:'Soviet street plaque'},
  {node:13724209198,p:[5553.8,-1226],yaw:.61,memorial:'plaque',form:'wallPlaque',plaque:'Михайло Якович Билкін, 4 січня 1950 року',since:'Soviet street plaque'},
  {node:13961871567,p:[5450.52,5306.97],yaw:2.24,name:'Пам\'ятна табличка Сосюра',memorial:'plaque',form:'wallPlaque',plaque:'Володимир Сосюра',since:'date unknown'},
  {node:13269833201,p:[171.54,4222.25],yaw:1.29,name:'Половецька баба',since:'medieval stone figure'},
  {node:13269833202,p:[158.04,4246.78],yaw:2.28,name:'Бекет',since:'stone, date unknown'},
  {node:6534024185,p:[-3723.57,1678.64],yaw:-2.94,name:'Святилище доби бронзи',since:'re-erected early 2000s'},
  {node:1672652107,p:[-2398.78,-2722.03],yaw:-.5,name:'МЛ-20',plaque:'152-мм гаубиця-гармата МЛ-20',since:'1975, removed 2022'},
  {node:1509757717,p:[5002.45,3560.54],yaw:.68,name:'Т-34-85',plaque:'Танковому екіпажу М. Л. Яценка',since:'1960-05-09'},
  {node:7052315575,p:[4325.97,-1251.65],yaw:-2.75,name:'Т-34-76 (башта)',since:'Soviet display, date unknown'},
  {node:7052315571,p:[7271.48,1999.69],yaw:.09,name:'Аеро Л-29 «Дельфін»',plaque:'Л-29 «Дельфін»',since:'Soviet display, date unknown'},
  {node:7052315577,p:[1269.53,-2921.35],yaw:-2.59,name:'Універсал-2',since:'display, date unknown'},
  {node:3937095062,p:[5263.73,6521.39],yaw:2.21,name:'Паротяг Кп4-456',small:true,since:'1974, moved away Dec 2024'},
  {node:7019861438,p:[6100.62,-2460.29],yaw:2.67,name:'Паротяг 9П-260',since:'1984-08'},
]

// Ingested points that did not stand in summer 2016 or cannot be placed.
// Lenin (Zaporizka square) and Dzerzhinsky (Maidan Voli) left in March 2016
// and are not in OSM, so the summer-2016 city shows neither.
// `late` marks the ones installed after summer 2016.
export const excludedMonuments:{node:number;p:Point;reason:string;late?:true}[]=[
  {node:12501154301,p:[-1132.85,-1067.92],reason:'second Khmelnytskyi point mapped 2025; the 1995 statue is node 14076500539'},
  {node:6514842637,p:[-1258.14,-1196.97],reason:'ATO memorial on the Alley of Defenders; no evidence it stood by summer 2016'},
  {node:7446798460,p:[5448.26,3454.35],reason:'students killed in the Russo-Ukrainian war, after 2022',late:true},
  {node:12311685268,p:[-1238.87,-1177.93],reason:'Tree of Memory, start_date 2024-10-18',late:true},
  {node:13961871565,p:[5079.45,3891.51],reason:'spontaneous memorial, after 2022',late:true},
  {node:13961871577,p:[642.5,-102.86],reason:'plaques to the fallen, after 2022',late:true},
  {node:13961871578,p:[613.41,-122.08],reason:'plaques to the fallen, after 2022',late:true},
  {node:13961871579,p:[577.1,-130.28],reason:'flag memorial, after 2022',late:true},
  {node:13961871586,p:[2727.04,2457.47],reason:'destroyed cars of 2022',late:true},
  {node:7445085831,p:[5329.69,4077.79],reason:'To parents, unveiled 2018-10-02',late:true},
  {node:7529529185,p:[3335.37,2132.14],reason:'Chornobyl heroes, unveiled 2018-04-26',late:true},
  {node:12501041526,p:[2552.21,1577.38],reason:'Dontsov plaque, 2019-09-21',late:true},
  {node:13961871568,p:[2360.65,1264.44],reason:'Chornovil plaque, 2018-03-24',late:true},
  {node:13961871587,p:[2542.44,2740.79],reason:'To motorcyclists, 2019-12-28',late:true},
  {node:6419959426,p:[3858.6,2778.41],reason:'Zhabotynsky plaque; he died January 2016, statue 2017',late:true},
  {node:9485619043,p:[5498.65,3629.49],reason:'mural on the puppet theatre, December 2018',late:true},
  {node:2229201334,p:[4146.48,3015.58],reason:'tagged «Пусто» (empty), nothing identified'},
  {node:7052315576,p:[-1018.39,-1756.01],reason:'Mi-2 inside the «Платінум» outline, no ground position'},
  {node:7052019451,p:[1857.49,5571.05],reason:'Chaika boat inside a horse-theatre building outline, date unknown'},
  {node:13235004883,p:[-63.14,528.03],reason:'unnamed, first mapped 2025; cannot be dated'},
  {node:13541637109,p:[-1261.44,1892.33],reason:'unnamed, first mapped 2026; cannot be dated'},
  {node:14184728339,p:[-2857.94,-3301.57],reason:'unnamed, first mapped 2026; cannot be dated'},
]

// Picks a plinth from the OSM memorial tag and the name.
export function classify(name='',memorial=''):Archetype{
  const n=name.toLowerCase()
  if(memorial==='plaque'||/дошка|табличка/.test(n))return 'plaque'
  if(/вогонь/.test(n))return 'flame'
  if(/мл-20|гаубиц|гармат/.test(n))return 'gun'
  if(/башта/.test(n))return 'turret'
  if(/т-34|танк/.test(n))return 'tank'
  if(/паротяг/.test(n))return 'engine'
  if(/л-29|літак/.test(n))return 'jet'
  if(/універсал|трактор/.test(n))return 'tractor'
  if(/святилище/.test(n))return 'circle'
  if(/баба|бекет/.test(n))return 'idol'
  if(/^комбат/.test(n))return 'relief'
  if(/^братська могила/.test(n))return 'stele'
  if(/могила|кенотаф/.test(n))return 'cross'
  if(/дружба/.test(n)||memorial==='sculpture')return 'group'
  if(memorial==='war_memorial')return 'obelisk'
  if(/^(воїнам|прикордонникам|десантникам)|жертвам/.test(n)||!n)return 'stele'
  return 'figure'
}

export const formOf=(m:GenericMonument)=>m.form??classify(m.name,m.memorial)

// Lower step across (x) and along (z): the collision capsule follows the longer side.
const footprints:Record<Archetype,[width:number,depth:number]>={
  figure:[2.3,2.3],group:[3.3,3.3],relief:[4.8,1.6],bust:[1.2,1.1],stele:[2,1],obelisk:[2.1,2.1],flame:[2.6,2.6],
  cross:[1.5,1],plaque:[1.6,1],wallPlaque:[0,0],idol:[.7,.6],circle:[.7,.6],gun:[2.4,6.2],tank:[3.4,7.4],
  turret:[2.4,2.4],jet:[1.2,1.2],tractor:[1.9,3.4],engine:[3,9.6]
}
export function footprint(m:GenericMonument):[number,number]{
  const [w,d]=footprints[formOf(m)]
  return m.small?[w*.75,d*.75]:[w,d]
}
// The Bronze Age ring: standing stones about 4.6 m from the centre.
export const ring=Array.from({length:9},(_,i):Point=>[4.6*Math.sin(i*Math.PI*2/9),4.6*Math.cos(i*Math.PI*2/9)])

export function genericBarriers(line:(a:Point,b:Point,r:number)=>void){
  for(const m of genericMonuments){
    const form=formOf(m),[x,z]=m.p,{yaw}=m
    if(form==='wallPlaque')continue
    const world=(u:number,v:number):Point=>[x+u*Math.cos(yaw)+v*Math.sin(yaw),z-u*Math.sin(yaw)+v*Math.cos(yaw)]
    if(form==='circle'){
      line(m.p,m.p,.35)
      for(const [u,v] of ring){const s=world(u,v);line(s,s,.3)}
      continue
    }
    const [w,d]=footprint(m),half=Math.abs(w-d)/2
    if(w>=d)line(world(-half,0),world(half,0),d/2)
    else line(world(0,-half),world(0,half),w/2)
  }
}
