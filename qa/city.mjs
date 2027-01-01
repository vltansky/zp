// The city harness: what to look at next, where to stand, what was seen, does the game agree.
//   pnpm city next [--top N] [--near x,z,r]        ranked list: contradictions, open gaps, doubtful houses
//   pnpm city look <way | x,z> [--from lon,lat] [--poses file]   everything known about one house and the camera pairs for it
//   pnpm city inspect <way | x,z | --list ids.json | --district name> [--out dir] [--discrepancies]
//   pnpm city sample <N> --seed <word> --out <dir> blind random houses, for an honest accuracy score
//   pnpm city add <batch.json>                     check a batch of observations and store it in qa/seen/
//   pnpm city check                                does the game still draw what was seen; exit 1 if not
//   pnpm city score                                how often the game is right, by how houses were picked
// Method, sources and limits: docs/harness.md. Pictures never enter the repository.
import {existsSync,mkdirSync,readFileSync,writeFileSync} from 'node:fs'
import {execFileSync} from 'node:child_process'
import {join,resolve} from 'node:path'
import {parseArgs} from 'node:util'
import {World} from '../src/geography.ts'
import {applyFloorGuesses} from '../src/floorGuess.ts'
import {countedFloors} from '../src/countedFloors.ts'
import {buildingStyle} from '../src/buildingStyle.ts'
import {Sight,above,aim,area,centre,check,facts,flatten,links,load,problems,project,sample,share,wallOf} from './cityFacts.mjs'
import {loadDecisions} from './gapDecisions.mjs'

const root=resolve(import.meta.dirname,'..')
const read=path=>JSON.parse(readFileSync(join(root,path),'utf8'))
// parseArgs treats a negative x coordinate like a flag. Move just the target
// behind -- so the common 'inspect -x,z --out dir' form remains valid.
const args=process.argv.slice(2)
if(args[0]==='inspect'&&/^-\d/.test(args[1]))args.push('--',...args.splice(1,1))
const {positionals:[command,target,...extra],values}=parseArgs({args,allowPositionals:true,options:{
  district:{type:'string'},list:{type:'string'},refs:{type:'string'},discrepancies:{type:'boolean'},compact:{type:'boolean'},
  top:{type:'string',default:'15'},near:{type:'string'},from:{type:'string'},poses:{type:'string'},seed:{type:'string'},out:{type:'string'}
}})
const fail=text=>{console.error(text);process.exit(2)}

function game(packed){
  const city=packed??read('data/city.json')
  const mapped=new Map(city.buildings.map(b=>[b.id,b.levels]))
  if(!packed)applyFloorGuesses(city.buildings)
  const world=new World(city),houses=new Map()
  for(const b of world.city.buildings){
    const s=buildingStyle(b)
    houses.set(b.id,{b,levels:s.levels,wall:wallOf(s),
      floorsFrom:countedFloors.has(b.id)?'counted':mapped.get(b.id)!=null&&mapped.get(b.id)===s.levels?'mapped':s.profile||s.heritage?'modelled':
        s.estimated===s.levels?'registry':b.height?'height':b.guess===s.levels?'neighbours':'default',
      wallFrom:s.block?'share':b.material?'mapped':'other'})
  }
  return {world,houses}
}
// Entrances need the real wall generator, so only observed houses are measured.
function entrances(rows,houses,packed=false){
  const ways=[...new Set(rows.filter(o=>o.fact==='entrances'&&o.value!==null&&houses.has(o.way)).map(o=>o.way))]
  if(!ways.length)return
  const out=execFileSync(process.execPath,['skills/zp-residential-factory/scripts/probe.mjs',...(packed?['--packed']:[])],{cwd:root,input:JSON.stringify(ways),maxBuffer:1<<26})
  for(const b of JSON.parse(out)){
    const house=houses.get(b.id)
    house.entrances=b.entries
    if(packed)house.facade={shared:b.shared,entrySites:b.sides,balconies:b.bal}
  }
}
const batches=load(),rows=flatten(batches)
const words=o=>`${o.way} ${o.fact}: видно ${o.value}, в игре ${o.drawn} (${o.source}, ${o.captured}${o.sure===false?', неуверенно':''})`
// Trees whose position is known. Yard trees without a survey are missing, so a clear ray is a hope, not a promise.
const sight=world=>new Sight(world.city,read('data/streetCrowns.json'))
const streets=()=>{
  const {streets,addresses}=read('data/addresses.json')
  return new Map(addresses.filter(a=>/^w\d/.test(a[4]??'')).map(a=>[Number(a[4].slice(1)),streets[a[0]][0]+', '+a[1]]))
}

// How likely the drawn floor count is wrong. Neighbours and default come from the hold-out in docs/floor-guess.md.
const doubt={neighbours:.12,default:.79,height:.2,registry:.1}
const homes=new Set(['yes','apartments','residential','dormitory','office','hotel'])
// Private houses and sheds are one storey almost always; the mistakes that change a street are bigger.
// A large nameless `yes` without a number is usually a works hall. Those are not studied from photos at all.
const counts=h=>homes.has(h.b.type)&&(h.b.type!=='yes'||!!h.b.number)&&!h.b.roof&&area(h.b.p)>=250
function ranked(houses,view){
  const answered=new Set(rows.map(o=>o.way+' '+o.fact))
  let candidates=[...houses.values()].filter(counts)
  if(values.near){
    const [x,z,r]=values.near.split(',').map(Number)
    if(![x,z,r].every(Number.isFinite))fail('--near x,z,r in metres')
    candidates=candidates.filter(({b})=>{const c=centre(b.p);return Math.hypot(c[0]-x,c[1]-z)<r})
  }
  const scored=candidates.flatMap(h=>{
    const open=[]
    if(!answered.has(h.b.id+' levels')&&doubt[h.floorsFrom])open.push(['levels',doubt[h.floorsFrom],h.floorsFrom])
    // Shares in docs/block-walls.md: about a quarter of the drawn lots miss.
    if(!answered.has(h.b.id+' wall')&&h.wallFrom==='share')open.push(['wall',.25,'share'])
    if(!open.length)return []
    const c=centre(h.b.p)
    return [{h,open,weight:open.reduce((s,o)=>s+o[1],0)*Math.sqrt(area(h.b.p))/(1+Math.hypot(...c)/2500)}]
  }).sort((p,q)=>q.weight-p.weight)
  const out=[]
  for(const row of scored.slice(0,Math.max(400,Number(values.top)*8))){
    const [best]=view.views(row.h.b,row.h.levels)
    if(best)out.push({...row,best,weight:row.weight*best.score})
  }
  return {rows:out.sort((p,q)=>q.weight-p.weight),total:candidates.length,waiting:scored.length}
}

// Poses for qa/layers.mjs, in the size of a full-screen street panorama so that the two can be laid side by side.
function poses(views,id){
  return views.map((v,i)=>({id:`h${id}-${i+1}`,...links(v).game,hour:13,viewportWidth:1211,viewportHeight:636}))
}
function save(views,id){
  if(!values.poses)return
  writeFileSync(values.poses,JSON.stringify(poses(views,id),null,1))
  console.log(`\nПозы записаны. До и после правки: pnpm layers <новая папка> <сборка.html> ${values.poses}`)
}
const commands={
  async inspect(){
    if(extra.length)fail('Use --list ids.json to inspect several buildings.')
    const {inspect}=await import('./cityInspect.mjs')
    await inspect(target,values,{game,entrances,batches,sight,poses})
  },
  next(){
    const {world,houses}=game()
    entrances(rows,houses)
    const {differ,split}=check(rows,houses)
    if(differ.length)console.log('Сначала расхождения с увиденным:\n'+differ.map(o=>'  '+words(o)).join('\n'))
    for(const [a,b] of split)console.log(`  спор двух наблюдений ${a.way} ${a.fact}: ${a.value} (${a.batch}) и ${b.value} (${b.batch})`)
    const near=p=>Math.hypot(...p)
    const gaps=loadDecisions().places.filter(p=>p.status==='open').sort((a,b)=>near(a.p)-near(b.p))
    console.log(`\nОткрытые места из qa/gapDecisions/, ближние к центру первыми, всего ${gaps.length}:`)
    for(const g of gaps.slice(0,Math.ceil(values.top/3)))console.log(`  ${g.p.join(',')}  ${g.name}: ${g.why}`)
    const list=ranked(houses,sight(world)),names=streets()
    console.log(`\nДома, где догадка дороже всего. Не проверено ${list.waiting} из ${list.total}:`)
    for(const {h,open,best} of list.rows.slice(0,Number(values.top)))
      console.log(`  ${h.b.id}  ${names.get(h.b.id)??h.b.number??'без адреса'}: ${open.map(([fact,,why])=>`${fact} ${h[fact]} (${why})`).join(', ')}; с ${best.street??'улицы без имени'} ${Math.round(best.distance)} м, деревьев на луче ${best.trees.toFixed(1)}`)
    console.log('\nДальше: pnpm city look <way>')
  },
  look(){
    const {world,houses}=game(),view=sight(world)
    let h=houses.get(Number(target))
    if(!h&&target?.includes(',')){
      const at=target.split(',').map(Number)
      if(at.length!==2||!at.every(Number.isFinite))fail('Pass a way id or x,z')
      h=[...houses.values()].filter(({b})=>b.p.length>2).map(h=>{const c=centre(h.b.p);return [Math.hypot(c[0]-at[0],c[1]-at[1]),h]}).sort((a,b)=>a[0]-b[0])[0][1]
    }
    if(!h)fail('No such building. Pass a way id or x,z')
    const {b}=h,mine=rows.filter(o=>o.way===b.id)
    entrances([...mine,{fact:'entrances',value:0,way:b.id}],houses)
    const c=centre(b.p)
    console.log(`${b.id}  ${streets().get(b.id)??b.number??'без адреса'}  ${b.type}, ${Math.round(area(b.p))} м², x ${c[0].toFixed(0)} z ${c[1].toFixed(0)}`)
    console.log(`В игре: этажей ${h.levels} (${h.floorsFrom}), стена ${h.wall} (${h.wallFrom}), входов на стенах ${h.entrances}`)
    console.log(mine.length?'Уже смотрели:\n'+mine.map(o=>`  ${o.fact} ${o.value??'не прочитать'} · ${o.source}, ${o.captured} · ${o.note??''}`).join('\n'):'Наблюдений нет')
    const grep=(text,...paths)=>{try{return execFileSync('git',['grep','-lFw',text,'--',...paths],{cwd:root,encoding:'utf8'}).trim().split('\n')}catch{return []}}
    const files=grep(String(b.id),'src','docs','data/*.md','qa/*.json','skills')
    if(files.length)console.log('Упомянут в: '+files.join(', '))
    const gaps=loadDecisions().places.filter(p=>Math.hypot(p.p[0]-c[0],p.p[1]-c[1])<80)
    for(const g of gaps)console.log(`Рядом решение о пробеле: ${g.name}, ${g.status}: ${g.why}`)
    const views=view.views(b,h.levels)
    if(values.from){
      const at=project(values.from.split(',').map(Number))
      if(!at.every(Number.isFinite))fail('--from lon,lat')
      const [v]=views.sort((p,q)=>Math.hypot(p.at[0]-at[0],p.at[1]-at[1])-Math.hypot(q.at[0]-at[0],q.at[1]-at[1]))
      const wall=v?[0,1].map(i=>(b.p[v.wall][i]+b.p[(v.wall+1)%b.p.length][i])/2):c
      const exact={at,...aim(at,wall,h.levels*3.05)}
      console.log('\nТочная пара для настоящей точки панорамы:\n  '+JSON.stringify(links(exact),null,1).replaceAll('\n','\n  '))
      return save([exact],b.id)
    }
    console.log(views.length?'\nОткуда смотреть (улица, один и тот же луч для панорамы и игры):':'\nС улиц стены не видно. Нужен снимок двора или вид сверху.')
    for(const v of views.slice(0,3)){
      const l=links(v)
      console.log(`  стена ${v.wall}, ${v.length.toFixed(0)} м · ${v.street??'улица без имени'} · ${v.distance.toFixed(0)} м · открыто ${Math.round(v.open*100)}% · деревьев ${v.trees.toFixed(1)}\n    панорама ${l.panorama}\n    игра     pnpm qa:live jump '${JSON.stringify(l.game)}'`)
    }
    const long=b.p.filter((p,i)=>{const q=b.p[(i+1)%b.p.length];return Math.hypot(p[0]-q[0],p[1]-q[1])>=7}).length
    if(views.length<long)console.log(`  С улиц не видно ${long-views.length} из ${long} стен. Про них с панорамы ничего не утверждайте.`)
    console.log('  сверху   '+above(b.p))
    save(views.slice(0,3),b.id)
    console.log('\nПанорама встаёт в ближайшую точку: возьмите её lon,lat из адреса вкладки и повторите с --from.')
  },
  sample(){
    if(!(target>0)||!values.seed||!values.out)fail('sample <N> --seed <word> --out <dir outside the repository>')
    const out=resolve(values.out)
    if(out.startsWith(root))fail('Use a folder outside the repository')
    if(existsSync(out))fail('Choose a new folder')
    const {world,houses}=game(),view=sight(world),frame=[...houses.values()].filter(h=>counts(h)&&h.floorsFrom!=='counted')
    const names=streets(),items=[]
    // Draw extra: a house no street sees cannot be scored, and the share of those is part of the answer.
    const drawn=sample(frame.map(h=>h.b.id),Number(target),values.seed)
    const lines=drawn.map(id=>{
      const h=houses.get(id),[best]=view.views(h.b,5)
      for(const fact of ['levels','wall'])items.push(best?{way:id,fact,value:'?',note:''}:{way:id,fact,value:null,note:'с улиц не видно'})
      return `${id}  ${names.get(id)??h.b.number??'без адреса'}\n  ${best?links(best).panorama:'с улиц не видно'}\n  ${above(h.b.p)}`
    })
    mkdirSync(out,{recursive:true})
    writeFileSync(join(out,'houses.txt'),Object.values(facts).slice(0,2).map(q=>q.question).join('\n')+'\n\n'+lines.join('\n\n')+'\n')
    const batch={batch:'random-'+values.seed.toLowerCase(),date:new Date().toISOString().slice(0,10),pick:'random',blind:true,seed:values.seed,
      frame:`${frame.length} homes and offices from 250 m2, floors not counted before`,source:'?',rights:'reference only, not stored',captured:'?',items}
    writeFileSync(join(out,'batch.json'),JSON.stringify(batch,null,1))
    console.log(`${out}: ${drawn.length} домов из ${frame.length}. Значений игры в файлах нет: не открывайте look и игру до pnpm city add.`)
  },
  add(){
    const batch=JSON.parse(readFileSync(target??fail('Pass a batch.json'),'utf8'))
    const errors=problems(batch),file=join(root,'qa/seen',batch.batch+'.json')
    const {houses}=game()
    for(const o of batch.items??[])if(!houses.has(o.way))errors.push(`${o.way} is not a building of the game`)
    if(existsSync(file))errors.push('this batch exists; an observation is not rewritten, add a new batch')
    if(errors.length)fail(errors.join('\n'))
    const {items,...head}=batch
    writeFileSync(file,format(head,items))
    console.log(`Записано ${items.length} в ${file}`)
    report(flatten([batch]),houses)
  },
  check(){
    const {houses}=game()
    if(report(rows,houses).length)process.exitCode=1
  },
  score(){
    const {houses}=game()
    entrances(rows,houses)
    const line=(name,r)=>r&&console.log(`  ${name}: ${r.right} из ${r.total}, ${Math.round(r.share*100)}% (95%: ${Math.round(r.low*100)}–${Math.round(r.high*100)}%)`)
    for(const random of [true,false]){
      const group=rows.filter(o=>o.pick==='random'===random)
      console.log(random?'Случайные дома, вслепую. Только это говорит о городе:':'\nДома, выбранные по подозрению. Доля ошибок завышена или уже исправлена:')
      if(!group.length)console.log('  нет ни одного. pnpm city sample 40 --seed <слово> --out <папка>')
      const {agree,differ,accepted,unseen}=check(group,houses)
      for(const fact of Object.keys(facts)){
        const of=list=>list.filter(o=>o.fact===fact).length
        line(fact,share(of(agree),of(agree)+of(differ)+of(accepted)))
        if(of(unseen))console.log(`    ещё ${of(unseen)} не прочитать`)
      }
    }
    const from=new Map()
    for(const h of houses.values())if(counts(h))from.set(h.floorsFrom,(from.get(h.floorsFrom)??0)+1)
    console.log('\nОткуда этажность у домов от 250 м²: '+[...from].sort((a,b)=>b[1]-a[1]).map(([k,n])=>`${k} ${n}`).join(', '))
  }
}
// One observation per line keeps a merge and a review readable.
const format=(head,items)=>JSON.stringify({...head,items:[]},null,1).replace('"items": []','"items": [\n  '+items.map(o=>JSON.stringify(o)).join(',\n  ')+'\n ]')+'\n'
function report(list,houses){
  entrances(list,houses)
  const r=check(list,houses)
  console.log(`Совпало ${r.agree.length}, расходится ${r.differ.length}, принято с причиной ${r.accepted.length}, не прочитать ${r.unseen.length}, снимок позже 2016: ${r.late.length}`)
  for(const o of r.differ)console.log('  '+words(o))
  for(const o of r.gone)console.log(`  ${o.way} больше нет в игре`)
  for(const [a,b] of r.split)console.log(`  спор ${a.way} ${a.fact}: ${a.value} (${a.batch}) и ${b.value} (${b.batch})`)
  return [...r.differ,...r.gone]
}
if(!commands[command])fail(readFileSync(import.meta.filename,'utf8').split('\n').filter((l,i)=>i<10).map(l=>l.replace(/^\/\/ ?/,'')).join('\n'))
await commands[command]()
