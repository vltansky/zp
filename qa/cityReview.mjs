import {copyFileSync,existsSync,mkdirSync,readFileSync,writeFileSync} from 'node:fs'
import {join,resolve} from 'node:path'
import {strict as assert} from 'node:assert'
import {createHash} from 'node:crypto'

// Each sweep keeps its own poses. Match by id and lens, never by filename
// order or proximity. Different generations can have different camera counts.
const [output,game,...roots]=process.argv.slice(2)
assert.ok(output&&game&&roots.length,'Pass a new folder, game HTML and one or more before=after directory pairs')
const dir=resolve(output)
mkdirSync(dir,{recursive:true})
const read=(path)=>JSON.parse(readFileSync(path,'utf8'))
const hash=(path)=>createHash('sha256').update(readFileSync(path)).digest('hex')
const cityViews=new Set(read('qa/prospectViews.json').map(v=>v.id))
const names=new Map(Object.entries({
  c442489297:'Bella Vita',
  c2431416232:'Malibu',
  c4809992724:'Піца-Сіті',
  c4965892940:'Барбекю №1',
  c5518738829:'Da Vinci',
  c5518743827:'Козацьке подвір’я',
  c10814902879:'Добра піца',
  c12855449784:'Свято',
  c13201059084:'Coffee Mood',
  c13201059110:'Coffee Art',
  c13890784202:'Пічки-Лавочки',
  station:'Привокзальная площадь',
  square:'Площадь Металлистов',
  belfort:'Бельфорский бульвар',
  garden:'Со стороны Соборного',
  gamma:'Гамма. Верхний корпус',
  registrySide:'Институт со стороны ЗАГСа',
  park:'Парковый бульвар',
  green:'Сквер Запорожских стрелков',
  works:'Гамма. Вдоль бульвара',
  lower:'Южное крыло',lowerSide:'Вдоль нижнего корпуса',storage:'Склад №38',workshop:'Корпус 20-А',
  mac:'Вход в Макдональдс','mac-side':'Фасад на Металлургов',drive:'Подъезд к МакДрайву',
  menu:'МакДрайв. Меню',window:'Касса и выдача',metal:'Перекрёсток Металлургов и Соборного',
  metalSide:'Соборный, 220',dumka:'Думка. Летняя площадка',dumkaEast:'Проход мимо террасы',
  wedding:'Центральный ЗАГС',office:'Запорожгражданпроект',dk:'ДК Днепроспецсталь',
  dkSide:'Дворец со стороны бульвара','71':'Гимназия №71',schoolSide:'Двор гимназии',
  lyceum:'Лицей №79',alef:'ОРТ Алеф',opposite:'Напротив Алефа',bench:'Скамейка у дорожки',
  rail:'Ограда во дворе',may:'Маяковского. Из сквера',may2:'Маяковского. Со стороны проспекта',
  fountain:'Фонтан жизни',schools:'Школы на карте',balka:'Балка',balkaSide:'Балка. Сбоку',
  balkaFar:'Балка. Дальний вид',rainbow:'Радуга',rainbowTop:'Верх каскада',pond:'Пруд',
  pondFar:'Пруд. Дальний вид',stairs:'Радуга. Лестница',bridge:'Мост',bulvar:'Бульвар Шевченко',
  pool:'Чаша фонтана',globe:'Фонтан на бульваре',apron:'Площадка у часов',labour:'Парк Трудовой Славы',
  grove:'Роща',promenade:'Прогулочная аллея',pondLane:'Дорожка у воды',prince:'Святослав',
  'prince-far':'Святослав. Дальний вид',side:'Святослав. Сбоку',cross:'Мемориал',steel:'Сталевар',
  bucket:'Ковш',bust:'Бюст',plane:'Памятник авиаторам',industry:'Стела напротив Макдональдса',
  'industry-side':'Стела. Сбоку'
}))
const seen=new Set(),pairs=[]
function poses(root){
  if(existsSync(join(root,'angles.json'))){
    const {records,errors}=read(join(root,'angles.json'))
    assert.deepEqual(errors,[])
    return records
  }
  if(existsSync(join(root,'lod.json'))){
    assert.equal(read(join(root,'lod.json')).lost,false)
    return [{id:'schools'}]
  }
  assert.deepEqual(read(join(root,'results.json')).errors,[])
  return read(join(root,'poses.json'))
}
const lens=v=>[v.x,v.z,v.yaw,v.pitch,v.fov,v.hour??14,v.weather??'Clear',v.eyeHeight??1.64,v.width??1120,v.height??680]
for(const root of roots){
  const [before,after]=root.split('=')
  const current=new Map(poses(after).map(v=>[v.id,v]))
  for(const pose of poses(before)){
    const {id}=pose
    assert.ok(names.has(id)&&!seen.has(id)&&current.has(id),id)
    assert.deepEqual(lens(pose),lens(current.get(id)),id)
    seen.add(id)
    const files=[before,after].map((folder,i)=>{
      const file=id+'-'+i+'.png',source=join(folder,id+'.png')
      copyFileSync(source,join(dir,file))
      return file
    })
    pairs.push({id,label:names.get(id),files,link:cityViews.has(id)?'game.html#city-'+id:null})
  }
}
const digest=hash(game)
copyFileSync(game,join(dir,'game.html'))
assert.equal(digest,hash(join(dir,'game.html')))
const order=['metal','dumka','menu','window','wedding','dk','fountain','alef','71','schools','bench','rail','stairs','globe','industry','prince']
const rank=p=>order.includes(p.id)?order.indexOf(p.id):order.length
pairs.sort((a,b)=>rank(a)-rank(b))
writeFileSync(join(dir,'review.json'),JSON.stringify({digest,pairs},null,2))
writeFileSync(join(dir,'index.html'),`<!doctype html><html lang="ru"><meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1"><title>Запорожье · Сравнение</title>
<style>
*{box-sizing:border-box}body{background:#182320;color:#f4f0e6;font:16px system-ui;margin:0 auto;padding:3vw;max-width:1510px}
header,nav,footer{display:flex;align-items:center;gap:1em;flex-wrap:wrap}h1{font-size:clamp(24px,3vw,44px);letter-spacing:-.04em;margin:0 auto 0 0}
button,a,select{font:inherit;color:inherit;background:#30433d;padding:.58em .9em;border:0;border-radius:.5em;cursor:pointer;text-decoration:none}select{max-width:100%}button:hover,a:hover{background:#476259}
main{position:relative;margin:20px 0 14px;overflow:hidden;border-radius:12px;background:#111;isolation:isolate}
img{display:block;width:100%;user-select:none}#old{position:absolute;inset:0;clip-path:inset(0 calc(100% - var(--pos)) 0 0)}
#divide{left:var(--pos);position:absolute;top:0;bottom:0;width:2px;background:white;pointer-events:none}
input{position:absolute;inset:0;margin:0;width:100%;height:100%;opacity:0;cursor:ew-resize}
main:focus-within{outline:2px solid #82ddb3}b{position:absolute;top:14px;left:14px;padding:.4em .74em;background:#13221de6;border-radius:4px;pointer-events:none}b+b{left:auto;right:14px}
footer{justify-content:space-between}footer a{background:transparent;padding:0;text-decoration:underline}small{color:#b6cdc3}#go{background:#acedd1;color:#143628;font-weight:650}
</style><header><h1>Запорожье</h1><small id="count"></small><nav><button id="prev" aria-label="Предыдущий ракурс">←</button><select id="places" aria-label="Место"></select><button id="next" aria-label="Следующий ракурс">→</button></nav></header>
<main style="--pos:50%"><img id="new" alt="После"><img id="old" alt="До"><div id="divide"></div>
<input type="range" value="50" aria-label="Сравнить виды до и после"><b>До</b><b>После</b></main>
<footer><a id="left">До · PNG</a><a id="go">Открыть в игре</a><a id="right">После · PNG</a></footer>
<script>
const views=${JSON.stringify(pairs)}
const el=s=>document.querySelector(s),list=el('#places'),slider=el('input')
views.forEach(({label,id})=>list.add(new Option(label,id)))
function show(i){
 i=(i+views.length)%views.length
 const v=views[i]
 list.selectedIndex=i
 el('#count').textContent=(i+1)+' / '+views.length
 el('#old').src=el('#left').href=v.files[0]
 el('#new').src=el('#right').href=v.files[1]
 el('#go').hidden=!v.link
 el('#go').href=v.link||'game.html'
 slider.value=50
 slider.oninput()
 history.replaceState(null,'','#'+v.id)
}
slider.oninput=()=>el('main').style.setProperty('--pos',slider.value+'%')
list.onchange=()=>show(list.selectedIndex)
el('#prev').onclick=()=>show(list.selectedIndex-1)
el('#next').onclick=()=>show(list.selectedIndex+1)
show(Math.max(0,views.findIndex(v=>v.id===location.hash.slice(1))))
</script></html>`)
console.log(pairs.length,'pairs',digest,join(dir,'index.html'))
