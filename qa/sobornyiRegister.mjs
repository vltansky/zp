// One register of the yards and shopfronts along Соборний from ДніпроГЕС to
// Донцова (docs/sobornyi-register.md, issue 168). Yards are blocks between
// public streets, computed from the map, so an address is never a yard and no
// building is listed twice. Their status is judged by hand in
// sobornyiYards.json; the status of a sign follows from the evidence the game
// itself records.
//
//   node qa/sobornyiRegister.mjs            rewrite the tables
//   node qa/sobornyiRegister.mjs --fetch    also re-read OSM histories (about a minute)
import {readFileSync,writeFileSync} from 'node:fs'
import {gunzipSync} from 'node:zlib'
import {cityPayload} from '../cityPayload.mjs'
import {interiors} from '../src/retail.ts'
import {targets} from './shopTargets.mjs'
import {cafeFor} from '../src/cafes.ts'
import {towerRetail} from '../src/avenueEvenPlan.ts'
import {panoramaPins} from '../src/panoramaShops.ts'
import tenants from '../data/sobornyiEraTenants.json' with {type:'json'}

const json=name=>JSON.parse(readFileSync(new URL(name,import.meta.url),'utf8'))
const city=JSON.parse(gunzipSync(Buffer.from(cityPayload(),'base64')))
const street='Соборний проспект'
const segments=city.roads.filter(r=>r.name===street).flatMap(r=>r.p.slice(1).map((p,i)=>[r.p[i],p]))
// Distance along the avenue, south-east positive; ends at Запорізька and Донцова.
const along=([x,z])=>.773*x+.634*z
const start=along([-1360,-1640])-100,end=along([2588,1562])+60
const centre=ring=>[0,1].map(k=>ring.reduce((s,p)=>s+p[k],0)/ring.length)

function nearest(p){
  let d=Infinity,side=''
  for(const s of segments){
    const [a,b]=along(s[0])<along(s[1])?s:[s[1],s[0]]
    const dx=b[0]-a[0],dz=b[1]-a[1]
    const f=Math.min(1,Math.max(0,((p[0]-a[0])*dx+(p[1]-a[1])*dz)/(dx*dx+dz*dz||1)))
    const e=Math.hypot(p[0]-a[0]-f*dx,p[1]-a[1]-f*dz)
    if(e<d){d=e;side=dx*(p[1]-a[1])-dz*(p[0]-a[0])>0?'ЮЗ':'СВ'}
  }
  return {d,side}
}

// Public streets drawn on a 3 m grid; every enclosed region is one block.
// Service roads and unnamed lanes stay inside it, since they belong to the yard.
const step=3,x0=-1900,z0=-2100,nx=1700,nz=1500
const through=new Set(['primary','secondary','tertiary','primary_link','secondary_link','tertiary_link'])
const local=new Set(['residential','unclassified','living_street'])
function regions(){
  const grid=new Int32Array(nx*nz)
  for(const r of city.roads){
    if(!through.has(r.type)&&!(local.has(r.type)&&r.name))continue
    for(let i=1;i<r.p.length;i++){
      const [a,b]=[r.p[i-1],r.p[i]],n=Math.ceil(Math.hypot(b[0]-a[0],b[1]-a[1]))+1
      for(let k=0;k<=n;k++){
        const cx=Math.floor((a[0]+(b[0]-a[0])*k/n-x0)/step),cz=Math.floor((a[1]+(b[1]-a[1])*k/n-z0)/step)
        for(const [x,z] of [[cx,cz],[cx+1,cz],[cx,cz+1],[cx+1,cz+1]])if(x>=0&&z>=0&&x<nx&&z<nz)grid[z*nx+x]=-1
      }
    }
  }
  let id=0
  for(let seed=0;seed<grid.length;seed++){
    if(grid[seed])continue
    const stack=[seed]
    grid[seed]=++id
    while(stack.length){
      const c=stack.pop(),x=c%nx
      for(const n of [x?c-1:-1,x<nx-1?c+1:-1,c-nx,c+nx])if(n>=0&&n<grid.length&&!grid[n]){grid[n]=id;stack.push(n)}
    }
  }
  return ([x,z])=>grid[Math.floor((z-z0)/step)*nx+Math.floor((x-x0)/step)]
}

const homes=new Set(['apartments','residential','house','dormitory','yes'])
// Blocks that face the avenue, with the buildings up to 260 m behind it.
export function blocks(){
  const at=regions(),out=new Map(),facing=new Set()
  for(const b of city.buildings){
    const c=centre(b.p),t=along(c)
    if(t<start||t>end)continue
    const {d,side}=nearest(c)
    if(d>260)continue
    const k=at(c)
    if(!out.has(k))out.set(k,[])
    out.get(k).push({id:b.id,home:homes.has(b.type),d,side,t})
    if(b.p.some(p=>nearest(p).d<45))facing.add(k)
  }
  return [...out].filter(([k])=>facing.has(k)).map(([,list])=>list).sort((a,b)=>a[0].t-b[0].t)
}

export function fronts(){
  return targets.map(r=>({...r,...nearest([r.x,r.z]),t:along([r.x,r.z])}))
    .filter(r=>r.t>start&&r.t<end&&r.d<75).sort((a,b)=>a.t-b.t)
}

// The period model of these fronts covers the later pin, so its sign never shows.
const covered=new Set([1464310031])
const surveyed=new Set([towerRetail.allo.node,towerRetail.gold.node])
const renamed=new Set(tenants.renamed.map(t=>t.node))
const plain=s=>(s??'').toLowerCase().replace(/[^0-9a-zа-яіїєґ]/g,'')
// A sign is confirmed by a dated catalogue entry, a dated photograph or a name
// in OSM at the end of 2016. A trade without a name is only an estimate.
export function evidence(front,then){
  if(front.id===428980449&&front.name==="McDonald's")return ['подтверждено','[фотопрогулка декабря 2015](mcdonalds.md)']
  if(front.node===705716127&&front.name==='Народная аптека')return ['подтверждено','[отчёт фонда 2015, знак сети](chains.md)']
  if(front.node===940534987&&front.name==='Копійка')return ['подтверждено','[открытие 19.06.2014, образец другой точки](chains.md)']
  if(front.node===705716122)return ['оценено','[протокол 2007, знак сети 2016](chains.md), точное место двери оценено']
  const cafe=cafeFor({node:front.node})
  if(cafe)return cafe.confidence==='low'?['оценено',`каталог кафе, ${cafe.date}, низкая уверенность`]:['подтверждено',`каталог кафе, ${cafe.date}`]
  if(front.period||covered.has(front.id)&&front.surveyed)return ['оценено','вывеска скрыта моделью фасада 2015 года']
  if(surveyed.has(front.node))return ['подтверждено','фото фасада, [перечень](avenue-even.md)']
  if(front.node===14197265802)return ['подтверждено','[фото 30.10.2015](places/sobornyi-153.md)']
  if(panoramaPins.has(front.node))return ['подтверждено','панорама августа 2016, [перечень](places/sobornyi-shopfronts.md)']
  if(renamed.has(front.node))return ['подтверждено','прежний арендатор, [источники](sobornyi-tenants.md)']
  if(front.photo)return ['подтверждено','датированное фото, `src/eraShops.ts`']
  if(!(front.node>0))return ['оценено','контур здания или своя модель, без отдельной даты']
  if(!then)return ['нет источника','точка OSM появилась после 2016 года']
  if(!then.name)return ['оценено',`OSM ${then.seen}: вид торговли без названия`]
  return ['подтверждено',`OSM ${then.seen}${plain(then.name)===plain(front.name)?'':`: «${then.name}»`}`]
}

async function history(node){
  for(let attempt=0;attempt<4;attempt++){
    const res=await fetch(`https://api.openstreetmap.org/api/0.6/node/${node}/history.json`,{headers:{'User-Agent':'zp-era-tenants/1.0'}})
    if(res.ok){
      const old=(await res.json()).elements.filter(v=>v.timestamp<'2017-01-01').at(-1)
      return old&&old.visible!==false?{seen:old.timestamp.slice(0,10),name:old.tags?.name??''}:null
    }
    await new Promise(r=>setTimeout(r,2000*(attempt+1)))
  }
  throw Error(`node ${node}: OSM API unavailable`)
}

// Use a mapped node where possible. Synthetic cafés use negative indices
// that can change when the catalogue is reordered, so key them like wall bays.
export const reviewKey=r=>r.id+'/'+(r.node>0?r.node:r.x.toFixed(1)+','+r.z.toFixed(1))
export function priorityGroup(r){
  if(interiors[r.cell]==='pharmacy')return 'pharmacy'
  if(r.name==='Апельмон')return 'apelmon'
  if(cafeFor({node:r.node})||interiors[r.cell]==='cafe')return 'food'
}

async function main(){
  const list=fronts()
  let past=json('sobornyiTenants2016.json')
  if(process.argv.includes('--fetch')){
    const nodes=[...new Set(list.map(r=>r.node).filter(n=>n>0))].sort((a,b)=>a-b),found={}
    // Two requests at a time, the limit the OSM API asks bulk readers to keep.
    await Promise.all([0,1].map(async k=>{for(let i=k;i<nodes.length;i+=2)found[nodes[i]]=await history(nodes[i])}))
    past=Object.fromEntries(nodes.map(n=>[n,found[n]]))
    writeFileSync(new URL('sobornyiTenants2016.json',import.meta.url),'{\n'+nodes.map(n=>` "${n}":${JSON.stringify(past[n])}`).join(',\n')+'\n}\n')
  }
  const yards=json('sobornyiYards.json')
  const address=new Map(city.buildings.map(b=>[b.id,b.number]))
  const way=id=>`[${id}](https://www.openstreetmap.org/way/${id})`
  const rows=yards.map(y=>`| ${y.id} | ${y.place} | ${y.buildings.length} | ${y.docs.map(d=>`[${d.split('/').at(-1).replace('.md','')}](${d})`).join(', ')} | **${y.status}** | ${y.source} | ${y.estimated} | ${y.missing} |`)
  const count={}
  const priority={pharmacy:0,apelmon:0,food:0}
  const reviews=json('sobornyiReviews.json')
  let accepted=0,first=0
  const shops=list.map(r=>{
    const group=priorityGroup(r)
    if(group)priority[group]++
    const [status,why]=evidence(r,past[r.node])
    count[status]=(count[status]??0)+1
    const reference=r.node===1013328535?'[кадр 147, сентябрь 2015](places/sobornyi-september.md)':
      r.node===4314573490?'[фото 2021, форма арки оценочная](chains.md)':
      r.id===60908477&&group==='pharmacy'?'[панорама 2016, детали оценочные](chains.md)':''
    const record=reviews[reviewKey(r)]
    if(record&&record.name!==r.name)throw Error('Review tenant changed: '+reviewKey(r))
    if(record?.accepted){accepted++;if(group)first++}
    const label=record?.accepted?'принято':group?'проверить':'в очереди'
    const review=' · '+label+(reference?' · '+reference:'')+(record?' · '+record.note:'')
    return `| ${address.get(r.id)??''} · ${way(r.id)} | ${r.side} | ${r.name} | **${status}** | ${why}${review} |`
  })
  const file=new URL('../docs/sobornyi-register.md',import.meta.url)
  const total=priority.pharmacy+priority.apelmon+priority.food
  const text=readFileSync(file,'utf8').replace(/^Принято .+$/m,
    `Принято ${first} из ${total} приоритетных витрин, всего ${accepted} из ${list.length}.`)
  const fill=(s,name,body)=>s.replace(new RegExp(`(<!-- ${name} -->)[^]*?(<!-- /${name} -->)`),(_,a,b)=>`${a}\n${body}\n${b}`)
  const table=(head,body)=>[`| ${head.join(' | ')} |`,`|${' --- |'.repeat(head.length)}`,...body].join('\n')
  writeFileSync(file,fill(fill(text,'yards',table(['№','Дома','Корпусов','Где описан','Статус','Источник и дата','Что оценено','Чего не хватает'],rows)),
    'shops',table(['Дом · контур','Сторона','Вывеска в игре','Статус','Основание'],shops)))
  console.log(yards.length,'yards;',list.length,'signs',count,'priority',priority)
}
if(import.meta.main)await main()
