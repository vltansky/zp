import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {AddressIndex,fold,formatDistance,matchKey,nameKey,parseQuery,type AddressData} from '../src/addressSearch.ts'
import {streetAliases} from '../src/addressAliases.ts'
import {outsideStreets,type OutsideRow} from '../src/outsideStreets.ts'
import {inside} from '../src/geography.ts'
import type {City} from '../src/types.ts'
import {surveyCity} from './surveyCity.ts'

const data:AddressData=JSON.parse(readFileSync('data/addresses.json','utf8'))
const city:City=surveyCity
const index=new AddressIndex(data,city.places)
const top=(q:string,from?:[number,number])=>index.search(q,from)[0]
const address=(street:string,number:string)=>{
  const s=data.streets.findIndex(r=>r[0]===street)
  const row=data.addresses.find(a=>data.streets[a[0]][0]===street&&a[1]===number)
  assert.ok(s>=0&&row,street+', '+number+' is in the index')
  return [row[2],row[3]] as [number,number]
}

test('Ukrainian, Russian and Latin spellings fold to one key',()=>{
  for(const group of [
    ['Соборний','Соборный','Sobornyi','Sobornyy','SOBORNIJ'],
    ['Маяковського','Маяковского','Mayakovskogo','Maiakovskoho'],
    ['Жаботинського','Жаботинского','Zhabotynskoho'],
    ['Хортиця','Khortytsia','Khortytsya'],
    ['Леніна','Ленина','Lenina'],
  ]){
    const keys=new Set(group.map(fold))
    assert.equal(keys.size,1,group.join(' / ')+' → '+[...keys].join(', '))
  }
  // Russian Хортица lacks the soft sign of Хортиця; one edit apart.
  assert.ok(matchKey([fold('Хортица')],[fold('Хортиця')])>=.6)
  assert.equal(fold('Кам’яна'),fold("Кам'яна"))
  assert.equal(fold('Вʼячеслава'),fold('Вячеслава'))
})

test('Zavodskyi schools use separate buildings for period names and modern aliases',()=>{
  for(const [id,name,queries] of [
    [311086247,'Запорізьке ВІПУ',['23 ПТУ','ПТУ №23','ВПУ 23','ЗПЦПТО','Запорізьке вище індустріально-політехнічне училище']],
    [82513303,'Запорізька дитяча музична школа №4',['Музична школа №4','ДМШ 4','Music School 4']],
    [311086256,'Запорізька гімназія №46',['Школа №46','Гімназія 46','Ліцей №46','Zaporizhzhia Academic Lyceum No. 46']],
    [1195063276,'Запорізька загальноосвітня школа №36',['Школа 36','ЗОШ №36','Запорізька гімназія №36']],
  ] as const){
    const block=city.buildings.find(b=>b.id===id)!
    for(const q of queries){
      const hit=top(q)
      assert.equal(hit.label,name,q)
      assert.ok(inside(...hit.p,block.p),q)
    }
  }
  assert.deepEqual(top('Павлокічкаська 26').p,top('Музична школа №4').p)
  assert.equal(top('вул. Шкільна 46').label,'вулиця Шкільна, 46')
})

test('street type prefixes are stripped and remembered',()=>{
  for(const [q,kind] of [['пр. Соборний','avenue'],['просп. Соборний','avenue'],['проспект Соборний','avenue'],['пр-т Соборний','avenue'],
    ['вул. Сталеварів','street'],['ул. Сталеваров','street'],['улица Сталеваров','street'],['бул. Шевченка','boulevard'],
    ['б-р Шевченка','boulevard'],['пл. Фестивальна','square'],['площадь Фестивальная','square'],['майдан Вернадського','square'],
    ['Sobornyi Avenue','avenue'],['Stalevariv Street','street']] as const){
    const p=parseQuery(q)
    assert.equal(p.kind,kind,q)
    assert.equal(p.tokens.length,1,q+' keeps one name word: '+p.tokens.join(' '))
  }
})

test('house numbers with letters, hyphens and slashes stay one number',()=>{
  assert.equal(parseQuery('Соборний 152-А').number,parseQuery('Соборний 152а').number)
  assert.equal(parseQuery('Соборний 152 а').number,parseQuery('Sobornyi 152a').number)
  assert.equal(parseQuery('Соборний, 13/13').number,'13/13')
  assert.equal(parseQuery('вулиця Дарвіна, 12,3').number,'12,3')
  assert.deepEqual(top('Дарвіна 12,3').p,address('вулиця Дарвіна','12,3'))
  assert.equal(parseQuery('Сєдова 1-А / 42').parts,undefined)
  assert.equal(parseQuery('Фортечна 4 кв36').number,parseQuery('Фортечна 4кв36').number)
  assert.equal(parseQuery('Соборний 13/13').parts,undefined)
  assert.equal(parseQuery('вулиця 8 Березня').number,undefined)
  assert.deepEqual(parseQuery('вулиця 8 Березня 5').tokens,['8','bereznia'])
})

test('the requested example addresses resolve to their mapped buildings',()=>{
  const s152=address('Соборний проспект','152'),s166=address('Соборний проспект','166')
  for(const q of ['Соборный 152','Соборний 152','пр. Ленина 152','пр. Леніна 152','Sobornyi 152','проспект Соборний, 152','просп. Соборный 152']){
    const hit=top(q)
    assert.equal(hit.category,'address',q)
    assert.deepEqual(hit.p,s152,q)
  }
  assert.deepEqual(top('проспект Соборний 166').p,s166)
  for(const q of ['Сталеварів 15','Сталеваров 15','ул. Сталеваров 15','Stalevariv 15'])assert.deepEqual(top(q).p,address('вулиця Сталеварів','15'),q)
  for(const q of ['Маяковського 22','Маяковского 22','пр. Маяковского 22'])assert.deepEqual(top(q).p,address('проспект Маяковського','22'),q)
  // Before the 2024 renaming the Alef school stood at Маяковського, 14.
  assert.deepEqual(top('Маяковського 14').p,address('бульвар Марії Примаченко','14'))
})

test('a number missing from the map offers its nearest neighbours on the same street',()=>{
  for(const q of ['Маяковського 11','Маяковского 11']){
    const hits=index.search(q).filter(h=>h.category==='address')
    assert.ok(hits.length>=2,q)
    assert.ok(hits.slice(0,2).every(h=>h.approximate&&/Примаченко, 1[02]$/.test(h.label)),q+': '+hits.map(h=>h.label))
  }
  // A letter suffix is offered for a bare number.
  const lettered=index.search('Соборний 154').filter(h=>h.category==='address')
  assert.ok(lettered.some(h=>/154-А$/.test(h.label)))
})

test('squares resolve in both languages and with prefixes',()=>{
  const festival=data.streets.find(s=>s[0]==='площа Фестивальна')!
  for(const q of ['пл. Фестивальна','Фестивальная','площадь Фестивальная','Festyvalna']){
    const hit=top(q)
    assert.ok(Math.hypot(hit.p[0]-festival[1],hit.p[1]-festival[2])<150,q+' → '+hit.label)
  }
  const zaporizka=data.streets.find(s=>s[0]==='Запорізька площа')!
  for(const q of ['пл. Леніна','площадь Ленина','Запорізька площа'])assert.deepEqual(top(q).p,[zaporizka[1],zaporizka[2]],q)
})

test('every curated alias names a street in the index and every old name finds it',()=>{
  const names=new Set(data.streets.map(s=>s[0]))
  for(const [current,...old] of streetAliases){
    assert.ok(names.has(current),current+' is not in data/addresses.json')
    for(const name of old){
      const streets=index.search(name,undefined,12).filter(h=>h.category==='street').map(h=>h.label)
      assert.ok(streets.includes(current),name+' → '+streets.join(', '))
    }
  }
})

test('2015-2016 names of renamed streets find today’s addresses',()=>{
  for(const [q,street] of [['вул. 40 років Радянської України 45','вулиця Незалежної України'],['40 лет Советской Украины 45','вулиця Незалежної України'],
    ['Дзержинского','вулиця Олександрівська'],['Горького','вулиця Поштова'],['Чекистов','вулиця Троїцька'],['вул. Правди','вулиця Леоніда Жаботинського'],
    ['Анголенка','вулиця Базарна'],['12 Апреля','вулиця Героїв Крут']] as const){
    const hit=top(q)
    assert.ok(hit.label.startsWith(street),q+' → '+hit.label)
  }
})

test('the old Borodynska name finds №25 instead of suggesting №13',()=>{
  const street='вулиця Петра Сагайдачного',point=address(street,'25')
  for(const q of ['ул Бородинская 25','Бородинская 25','вул. Бородінська 25','Бородинська 25','Borodynska 25','Петра Сагайдачного 25']){
    const hit=top(q,[4221,2640])
    assert.equal(hit.label,street+', 25',q)
    assert.deepEqual(hit.p,point,q)
    assert.ok(!hit.approximate,q)
  }
  for(const number of ['7','13']){
    const point=address('Бородинська вулиця',number)
    assert.ok(index.search('Бородинська '+number).some(h=>!h.approximate&&h.p[0]===point[0]&&h.p[1]===point[1]))
  }
})

test('Kosmos before Chumachenka finds the same building on either stretch',()=>{
  const street='вулиця Чумаченка'
  for(const n of ['37','6'])for(const name of ['Космос Чумаченко','Космос Чумаченка','Чумаченка']){
    const hit=top(name+' '+n,[917,207])
    assert.equal(hit.label,street+', '+n)
    assert.deepEqual(hit.p,address(street,n))
    assert.ok(!hit.approximate)
  }
  assert.equal(top('Космос',[917,207]).label,'Космос')
})

test('intersections match in either order and with any separator',()=>{
  const lines=(name:string)=>city.roads.filter(r=>r.name===name).flatMap(r=>r.p)
  const near=(p:[number,number],name:string)=>Math.min(...lines(name).map(q=>Math.hypot(p[0]-q[0],p[1]-q[1])))
  for(const q of ['Соборний / Сталеварів','Сталеваров / Соборный','Соборний & Сталеварів','пр. Ленина / ул. Сталеваров','Соборний перехрестя Сталеварів']){
    const hit=top(q)
    assert.equal(hit.category,'crossing',q)
    assert.match(hit.label,/^(Соборний \/ Сталеварів|Сталеварів \/ Соборний)$/)
    // Within a carriageway width and a junction of both streets' vertices.
    assert.ok(near(hit.p,'Соборний проспект')<90&&near(hit.p,'вулиця Сталеварів')<90,q+' at '+hit.p)
  }
})

test('every indexed crossing is found from its two street names',()=>{
  // Two junctions of one pair closer than 150 m show as one result.
  const short=(n:string)=>n.replace(/^(вулиця|проспект|бульвар|площа|провулок|проїзд|майдан)\s+|\s+(вулиця|проспект|бульвар|площа|провулок|узвіз|шосе)$/u,'')
  let missed=0
  for(const [a,b,x,z] of data.crossings){
    const hits=index.search(data.streets[a][0]+' / '+data.streets[b][0],undefined,40)
    if(!hits.some(h=>h.category==='crossing'&&Math.hypot(h.p[0]-x,h.p[1]-z)<160))missed++
    else assert.ok(hits[0].label.includes(short(data.streets[a][0]))||hits[0].label.includes(short(data.streets[b][0])))
  }
  assert.equal(missed,0)
})

test('every address is the first answer to its own street and number',()=>{
  let wrong:string[]=[]
  for(const [s,number,x,z] of data.addresses){
    const hits=index.search(data.streets[s][0]+' '+number,undefined,40).filter(h=>h.category==='address'&&!h.approximate)
    // Duplicates of one address (3-A in Latin and 3-А in Cyrillic on
    // neighbouring footprints) show once; the shown one stands within 30 m.
    if(!hits.some(h=>Math.hypot(h.p[0]-x,h.p[1]-z)<30))wrong.push(data.streets[s][0]+', '+number)
  }
  assert.deepEqual(wrong,[])
})

test('every destination lies inside the playable rectangle',()=>{
  const [l,t,r,b]=city.bounds
  const points=[...data.addresses.map(a=>[a[2],a[3]]),...data.streets.map(s=>[s[1],s[2]]),...data.crossings.map(c=>[c[2],c[3]]),...data.landmarks.map(m=>[m[2],m[3]])]
  for(const [x,z] of points)assert.ok(x>=l&&x<=r&&z>=t&&z<=b,x+','+z)
})

test('a building address points into the footprint the game draws',()=>{
  const shapes=new Map<number,City['buildings']>()
  for(const b of city.buildings)shapes.set(b.id,[...shapes.get(b.id)??[],b])
  let checked=0
  for(const [,,x,z,ref] of data.addresses){
    const parts=ref[0]==='n'?undefined:shapes.get(Number(ref.slice(1)))
    if(!parts)continue
    // Way and relation ids may coincide; any part of that id counts.
    assert.ok(parts.some(b=>inside(x,z,b.p)||b.p.some(q=>Math.hypot(q[0]-x,q[1]-z)<1)),ref+' at '+x+','+z)
    checked++
  }
  assert.ok(checked>2500,String(checked))
})

test('exact addresses rank above streets, and equal scores prefer the nearer place',()=>{
  const hits=index.search('Сталеварів 15')
  assert.equal(hits[0].category,'address')
  assert.ok(hits.findIndex(h=>h.category==='street')>0)
  // Two streets named for Shevchenko: the nearer one comes first.
  const boulevard=data.streets.find(s=>s[0]==='бульвар Шевченка')!,street=data.streets.find(s=>s[0]==='вулиця Шевченка')!
  const nearStreet=index.search('Шевченка',[street[1],street[2]]).filter(h=>h.category==='street')
  const nearBoulevard=index.search('Шевченка',[boulevard[1],boulevard[2]]).filter(h=>h.category==='street')
  assert.equal(nearStreet[0].label,'вулиця Шевченка')
  assert.equal(nearBoulevard[0].label,'бульвар Шевченка')
  assert.ok(nearStreet[0].distance!<1)
})

test('partial input, typos and unrelated words',()=>{
  assert.equal(top('Собо').label,'Соборний проспект')
  assert.equal(top('Сталеварі').label,'вулиця Сталеварів')
  // «Сталевар» itself is the monument on Металургів.
  assert.equal(top('Сталевар').category,'landmark')
  assert.equal(top('Сталеаврів 15').label,'вулиця Сталеварів, 15')
  assert.equal(index.search('qwertyzxc').length,0)
  // One typo is allowed but not a different word.
  assert.equal(matchKey(['soborni'],['motorni']),0)
  assert.ok(matchKey(['stalevarov'],['stalevariv'])>=.6)
})

test('landmarks and curated places are found by name',()=>{
  assert.equal(top('цирк').category,'landmark')
  assert.match(top('цирк').label,/цирк/)
  const home=city.places[0]
  assert.deepEqual(top('Правди 6').p,home.p)
  assert.ok(top('Хортица').label.includes('Хортиц'))
})

test('69097 resolves to a single branch even when the player is near the other post office',()=>{
  const wrong=data.landmarks.find(row=>row[5]==='n1143576337')!
  const branch=data.landmarks.find(row=>row[5]==='n1143576339')!
  assert.equal(wrong[0],'Пошта')
  for(const query of ['69097','Укрпошта 69097']){
    const hits=index.search(query,[wrong[2],wrong[3]]).filter(hit=>hit.category==='landmark')
    assert.deepEqual(hits.map(hit=>hit.p),[[branch[2],branch[3]]])
  }
})

test('the sports palace and its abbreviation point to Yunist on Peremohy',()=>{
  for(const q of ['Палац спорту Юність','ПС Юність','Yunist Sports Palace']){
    const hit=top(q)
    assert.equal(hit.label,'Палац спорту «Юність»',q)
    assert.deepEqual(hit.p,[1003.2,1679.5],q)
  }
})

test('distances read in metres, then kilometres',()=>{
  assert.equal(formatDistance(4),'0 м')
  assert.equal(formatDistance(237),'240 м')
  assert.equal(formatDistance(1234),'1,2 км')
  assert.equal(formatDistance(12500),'13 км')
})

const outside:OutsideRow[]=JSON.parse(readFileSync('data/outsideStreets.json','utf8'))

test('the expanded rectangle distinguishes Vakhtenna and Vakhtova from streets still outside',()=>{
  for(const q of ['вахтенная','Вахтенна','вул. Вахтенна 5']){
    assert.equal(top(q).label,'вулиця Вахтенна',q)
    assert.ok(top(q).p[0]>7331)
    assert.ok(!outsideStreets(outside,q).some(o=>o.score>=top(q).score),q)
  }
  assert.equal(top('Вахтова').label,'вулиця Вахтова')
  assert.ok(top('Щаслива вулиця').p[0]<-4114)
  assert.ok(top('Бородинський ринок').p[1]<-4820)
  assert.ok(top('Інженерна площа').p[0]<-4714)
  // Retain a historical fixture for the outside-search fallback.
  const [far]=outsideStreets([['Інженерна площа',40,'захід',[]]],'Інженерна площа')
  assert.deepEqual([far?.name,far?.side,far?.metres],['Інженерна площа','захід',40])
  // Streets the player can reach never come back as outside the map.
  for(const q of ['Соборний','Сталеварів','Південноукраїнська','Металургів'])
    assert.ok(outsideStreets(outside,q).every(o=>o.score<=top(q).score),q)
})

test('every outside row is a distinct city street missing from the reachable index',()=>{
  const reachable=new Set(data.streets.flatMap(([name,,,alts])=>[name,...alts]))
  assert.ok(outside.length===0,String(outside.length))
  for(const [name,metres,side] of outside){
    assert.ok(!reachable.has(name),name)
    assert.ok(metres>0&&metres<15000,name)
    assert.ok(['північ','північний схід','схід','південний схід','південь','південний захід','захід','північний захід'].includes(side),side)
  }
  assert.equal(new Set(outside.map(r=>r[0])).size,outside.length)
  // Each one is found by its own name, unless the name is only type words
  // (Набережна вулиця), which the reachable index cannot match either.
  for(const [name] of outside)if(nameKey(name).tokens.length)assert.ok(outsideStreets(outside,name,8).some(o=>o.name===name),name)
})

// Class check for the movement rectangle: every named road the player can
// drive or walk is found as reachable, never reported beyond the map. This
// failed for the whole north strip when the index kept the pre-extension edge.
test('every named road in the city is searchable and none is called outside the map',()=>{
  // Named driveways (В'їзд на територію ...) are descriptions, not streets.
  const roads=new Map<string,[number,number][]>()
  for(const r of city.roads)if(r.name&&r.type!=='service')roads.set(r.name,[...(roads.get(r.name)??[]),...r.p])
  const [left,top_,right,bottom]=city.bounds
  const lost:string[]=[],far=new Set<string>()
  for(const [name,points] of roads){
    if(!nameKey(name).tokens.length||/^\d+$/.test(name))continue
    if(outside.some(([o])=>o===name))far.add(name)
    const hits=index.search(name,points[0]).filter(h=>h.category==='street'||h.category==='crossing')
    if(!hits.some(h=>h.score>=.8))lost.push(name)
    const [o]=outsideStreets(outside,name)
    if(o&&hits.length&&o.score>hits[0].score)far.add(name)
  }
  assert.deepEqual([...far],[],'reachable roads listed beyond the map')
  assert.deepEqual(lost,[],'named roads the search cannot find')
  for(const rows of [data.streets.map(r=>r[2]),data.addresses.map(r=>r[3])]){
    assert.ok(Math.min(...rows)<top_+600,'index reaches the north edge')
    assert.ok(Math.max(...rows)>bottom-600,'index reaches the south edge')
  }
  for(const [,x,z] of data.streets)assert.ok(x>=left-1&&x<=right+1&&z>=top_-1&&z<=bottom+1)
  for(const q of ['Морфлотська','Лассаля 63','Павлокічкаська']){
    const hit=top(q)
    assert.ok(hit&&hit.p[1]<-3336,q)
    assert.ok(outsideStreets(outside,q).every(o=>o.score<=hit.score),q)
  }
})

test('the computer club and the laser tag arena have distinct destinations',()=>{
  for(const query of ['Галактика','игротека Галактика']){
    const hit=top(query)
    assert.equal(hit.label,'Ігротека «Галактика»')
    assert.deepEqual(hit.p,[1042.255,625.975])
    assert.equal(hit.detail,'вулиця Сталеварів, 15')
  }
  assert.match(top('Лазертаг арена Галактика').label,/Лазертаг/)
})

test('short club names lead to separate doors in the same courtyard, with no invented house number',()=>{
  for(const name of ['ВК','АК']){
    const hit=top(name)
    assert.equal(hit.label,`Ігротека «${name}»`)
    assert.match(hit.detail,/коледжу .*орієнтовно/)
    assert.deepEqual(hit.p,name==='ВК'?[1054.105,247.277]:[1084.556,228.782])
  }
  assert.equal(index.search('игротека').filter(h=>h.label.startsWith('Ігротека «')).length,3)
})

test('restoring a clipped outline keeps one destination per source and house number',()=>{
  const numbers=new Set(data.addresses.map(([,number,,,ref])=>ref+'|'+number))
  const marks=new Set(data.landmarks.map(([name,,,,,ref])=>ref+'|'+name))
  assert.equal(numbers.size,data.addresses.length)
  assert.equal(marks.size,data.landmarks.length)
})

test('Zaitseva shops lead to the same Ukraina mall',()=>{
  const mall=data.landmarks.find(m=>m[5]==='w60908531')!
  for(const q of ['MEGASPORT','Мегаспорт','OGGI','Melrose','Сільпо Україна','MIDA','Міда','Jobs Cafe','Джобс'])
    assert.deepEqual(top(q).p,mall.slice(2,4),q)
})

test('district nicknames route from the dam to mapped streets without renaming a street',async()=>{
  const {surveyWorld:{world}}=await import('./surveyWorld.ts')
  const {route}=await import('../src/games/route.ts')
  const from:[number,number]=[-1230,-1538]
  for(const [district,street,...queries] of [
    ['Осипенківський мікрорайон','вулиця Руставі','Осіпок','Осипок','Осипенківський','Osypok'],
    ['Бородинський мікрорайон','вулиця Петра Сагайдачного','Бородок','Borodok'],
    ['Південний мікрорайон','Новокузнецька вулиця','Піски','Пески','Pisky','Peski'],
    ['Хортицький район','проспект Ювілейний','Бабурка','Baburka'],
    ['Верхня Хортиця','вулиця Тараса Бульби','Верхняя Хортица','Verkhnia Khortytsia'],
    ['Павло-Кічкас','вулиця Історична','павло кичкас','Павло Кічкас','Pavlo-Kichkas'],
  ]){
    const dest=top(district,from)
    assert.equal(dest.label,district)
    assert.equal(dest.detail,street)
    for(const q of queries)assert.deepEqual(top(q,from).p,dest.p,q)
    const path=route(world,from,dest.p)
    assert.ok(path&&path.length>1)
    const [x,z]=path.at(-1)!
    assert.ok(Math.hypot(x-dest.p[0],z-dest.p[1])<1)
  }
  assert.deepEqual(index.search('Бабурка',[3937,2359]).slice(0,2).map(h=>h.label),['Хортицький район','Поле Бабурка'])
  assert.equal(top('Поле Бабурка').label,'Поле Бабурка')
  assert.equal(top('Руставі 1').label,'вулиця Руставі, 1')
  assert.ok(!index.search('Осіпок 1').some(h=>h.category==='address'))
})

test('both names of the medical university lead to the campus, not its college',()=>{
  const campus=data.landmarks.find(row=>row[5]==='w162975642')!
  for(const q of ['ЗДМУ','ЗДМФУ','ZSMU','ZSMPhU','Запорізький державний медико-фармацевтичний університет']){
    const hit=top(q,[321,1472])
    assert.equal(hit.label,'Запорізький державний медичний університет',q)
    assert.deepEqual(hit.p,campus.slice(2,4),q)
  }
  assert.equal(top('Медичний коледж ЗДМУ').label,'Медичний коледж ЗДМУ')
})

test('the short cemetery name and English label select the same point on the Nasosna side',()=>{
  for(const name of ['Павло-Кічкаське кладовище','Кічкаське кладовище','Кічкаський цвинтар','Pavlo-Kichkas Cemetery']){
    const hit=top(name,[5293,-4842])
    assert.equal(hit.label,'Павло-Кічкаське кладовище')
    assert.equal(hit.detail,'вулиця Насосна')
    assert.deepEqual(hit.target,[5049.28,-4840.98])
  }
})

test('the Lakhtynska mound query distinguishes it from the mounds on Khortytsia',()=>{
  for(const q of ['Лахтинський курган','Курган на Лахтинській','Курган на Лахтинской','Lakhtynskyi burial mound']){
    const hit=top(q,[-5022,4012])
    assert.equal(hit.label,'Лахтинський курган',q)
    assert.deepEqual(hit.target,[-5051.47,4022.83])
  }
})

test('Hudymenka 16-A resolves to the same exact house as the renamed street',()=>{
  const from:[number,number]=[-5230,2846]
  const current=top('Героїв 93-ї Бригади 16-А',from)
  assert.equal(current.category,'address')
  assert.match(current.label,/16-?[АA]$/)
  for(const q of ['вулиця Гудименка 16-а','Гудыменко 16А','Гудименка 16А']){
    const hit=top(q,from)
    assert.equal(hit.approximate,false,q)
    assert.deepEqual(hit.target,current.target,q)
  }
})

test('the district registry resolves to Maiborody 25-Б',()=>{
  for(const q of ['Заводський РАЦС','Заводський ДРАЦС','Заводской ЗАГС','Zavodskyi Registry Office']){
    const hit=top(q,[2883,-4256])
    assert.equal(hit.label,'Заводський РАЦС',q)
    assert.equal(hit.detail,'вулиця Платона Майбороди, 25-Б')
    assert.deepEqual(hit.target,[2898,-4257])
  }
})
