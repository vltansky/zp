// What does the real city have that nobody has decided about yet?
//
// gapAudit.mjs asks about categories somebody listed in advance, so a kind
// missing from its table (lock gates, pylons, cemeteries) is never reported.
// This census starts from the sources instead: every OSM tag value and every
// place residents named on Wikimapia. A kind is settled only by a line in
// qa/gapDecisions/. Anything else is printed and fails the run.
//
//   node qa/gapCensus.mjs fetch <scratch dir>            download both sources, about 3 minutes
//   node qa/gapCensus.mjs <scratch dir> [--top N] [--json]
//
// Downloads stay outside Git: OSM is ODbL, Wikimapia is CC BY-SA.
import {existsSync,mkdirSync,readFileSync,readdirSync,writeFileSync} from 'node:fs'
import {join,resolve} from 'node:path'
import {pathToFileURL} from 'node:url'
import {execFile} from 'node:child_process'
import {promisify} from 'node:util'
import {compare,runtime,summarize} from './coverageOsm.mjs'
import {loadDecisions} from './gapDecisions.mjs'

const root=new URL('../',import.meta.url)
const read=path=>JSON.parse(readFileSync(new URL(path,root),'utf8'))
const EAST=74800,SOUTH=111180
const lon=x=>35.11+x/EAST,lat=z=>47.85-z/SOUTH
const project=(lo,la)=>[(lo-35.11)*EAST,(47.85-la)*SOUTH]
const sleep=ms=>new Promise(done=>setTimeout(done,ms))
const run=promisify(execFile)

// curl follows the proxy settings of cloud containers, fetch() does not.
async function get(url){
  const {stdout}=await run('curl',['-sSL','--compressed','-m','90','-A','Mozilla/5.0 (map gap census)','-w','\n%{http_code}',url],{encoding:'buffer',maxBuffer:1<<28})
  const cut=stdout.lastIndexOf(10)
  return {status:Number(stdout.subarray(cut+1).toString()),body:stdout.subarray(0,cut)}
}

// ---- sources ----
// The path spells the tile's quadkey from the south-west, three digits a folder.
export function tilePath(x,y,zoom){
  const row=2**zoom-1-y
  let key='0'
  for(let bit=zoom-1;bit>=0;bit--)key+=(x>>bit&1)+2*(row>>bit&1)
  return key.match(/.{1,3}/g).join('/')
}
function tiles([x0,z0,x1,z1],zoom){
  const n=2**zoom,column=x=>Math.floor((lon(x)+180)/360*n)
  const row=z=>Math.floor((1-Math.asinh(Math.tan(lat(z)*Math.PI/180))/Math.PI)/2*n)
  const out=[]
  for(let x=column(x0);x<=column(x1);x++)for(let y=row(z0);y<=row(z1);y++)out.push([x,y])
  return out
}
async function fetchOsm(box,dir,depth=0){
  const file=join(dir,'osm-'+box.map(Math.round).join('_')+'.json')
  if(existsSync(file))return
  const [x0,z0,x1,z1]=box,url='https://api.openstreetmap.org/api/0.6/map.json?bbox='+[lon(x0),lat(z1),lon(x1),lat(z0)].map(v=>v.toFixed(6))
  const {status,body}=await get(url)
  if(status===200)return writeFileSync(file,body)
  // 400 means too many nodes in the box.
  if(status!==400||depth>3)throw Error(`OSM answered ${status} for ${box}`)
  const x=(x0+x1)/2,z=(z0+z1)/2
  for(const part of [[x0,z0,x,z],[x,z0,x1,z],[x0,z,x,z1],[x,z,x1,z1]])await fetchOsm(part,dir,depth+1)
}
async function download(dir,bounds){
  mkdirSync(dir,{recursive:true})
  const [x0,z0,x1,z1]=bounds,n=10,boxes=[]
  for(let i=0;i<n;i++)for(let j=0;j<n;j++)
    boxes.push([x0+(x1-x0)*i/n,z0+(z1-z0)*j/n,x0+(x1-x0)*(i+1)/n,z0+(z1-z0)*(j+1)/n])
  await Promise.all([0,1,2,3].map(async k=>{for(let i=k;i<boxes.length;i+=4)await fetchOsm(boxes[i],dir)}))
  for(const [x,y] of tiles(bounds,14)){
    const file=join(dir,`wikimapia-${x}_${y}.txt`)
    if(existsSync(file))continue
    const {status,body}=await get('https://wikimapia.org/z1/itiles/'+tilePath(x,y,14)+'.xy')
    if(status!==200)throw Error(`Wikimapia answered ${status}; stop and continue later`)
    writeFileSync(file,body)
    await sleep(1000)
  }
}

// ---- parsing ----
// Same row shape as coverage_source.py, from the public API instead of a PBF.
export function inventory(elements,bounds,labels){
  const [x0,z0,x1,z1]=bounds,nodes=new Map(),rows=[]
  for(const e of elements)if(e.type==='node')nodes.set(e.id,project(e.lon,e.lat))
  for(const e of elements){
    if(!e.tags)continue
    const line=(e.type==='node'?[nodes.get(e.id)]:(e.nodes??[]).map(id=>nodes.get(id)))
      .filter(p=>p&&p[0]>=x0&&p[0]<=x1&&p[1]>=z0&&p[1]<=z1)
    if(!line.length&&e.type!=='relation')continue
    const types=Object.entries(e.tags).filter(([k])=>labels.has(k)).map(([k,v])=>[labels.get(k),k,v])
    const row={id:e.type[0]+e.id,types:types.length?types:[['other','other',e.tags.type??'tagged']],
      name:e.tags['name:uk']??e.tags.name,start:e.tags.start_date??e.tags.opening_date,
      p:line.length?[0,1].map(i=>line.reduce((sum,p)=>sum+p[i],0)/line.length):null}
    if(e.type==='way'&&e.nodes[0]===e.nodes.at(-1)&&line.length>3)
      row.boundary=line.slice(0,-1).filter((_p,i)=>i%Math.max(1,Math.ceil(line.length/8))===0)
    if(e.type==='relation')row.members=e.members.map(m=>[m.type[0]+m.ref,m.role])
    rows.push(row)
  }
  return rows
}
export function families(source=readFileSync(new URL('qa/coverage_source.py',root),'utf8')){
  const block=source.match(/^FAMILIES = \{\n([\s\S]*?)^\}/m)[1]
  return new Map([...block.matchAll(/"(\w+)": "([^"]+)"/g)].flatMap(([,family,keys])=>keys.split(' ').map(k=>[k,family])))
}
function outline(text){
  const values=[]
  for(let i=0;i<text.length;){
    let value=0,shift=0,c
    do{c=text.charCodeAt(i++)-63;value|=(c&31)<<shift;shift+=5}while(c>=32&&i<text.length)
    values.push(value&1?~(value>>1):value>>1)
  }
  const ring=[]
  let x=0,y=0
  for(let i=0;i+1<values.length;i+=2){x+=values[i];y+=values[i+1];ring.push(project(x/1e6,y/1e6))}
  return ring
}
// id|size|bounds|zoom|categories|names|1|outline. Each name starts with one
// character for its language: ! Russian, E Ukrainian, space English.
export function named(text){
  return text.split(/\n(?=\d+[:|])/).flatMap(line=>{
    const cells=line.split('|')
    if(cells.length<8)return []
    const names=new Map(cells[5].split('\x1f').filter(n=>n.length>1).map(n=>[n[0],n.slice(1).replace(/\s/g,' ')]))
    const ring=outline(cells.slice(7).join('|').split('\n')[0])
    if(!names.size||ring.length<3)return []
    return [{id:Number(cells[0].split(':').at(-1)),name:names.get('!')??names.get('E')??[...names.values()][0],languages:names.size,ring}]
  })
}

// ---- evidence ----
function inside([x,z],ring){
  let hit=false
  for(let i=0,j=ring.length-1;i<ring.length;j=i++){
    const [a,b]=ring[i],[u,v]=ring[j]
    if((b>z)!==(v>z)&&x<(u-a)*(z-b)/(v-b)+a)hit=!hit
  }
  return hit
}
const box=ring=>[Math.min(...ring.map(p=>p[0])),Math.min(...ring.map(p=>p[1])),Math.max(...ring.map(p=>p[0])),Math.max(...ring.map(p=>p[1]))]
class Grid{
  cells=new Map();
  *keys([x0,z0,x1,z1]){for(let i=Math.floor(x0/64);i<=Math.floor(x1/64);i++)for(let j=Math.floor(z0/64);j<=Math.floor(z1/64);j++)yield i+','+j}
  add(value,area){for(const k of this.keys(area))this.cells.has(k)?this.cells.get(k).push(value):this.cells.set(k,[value])}
  near(area){return new Set([...this.keys(area)].flatMap(k=>this.cells.get(k)??[]))}
}
function evidence(city){
  const buildings=new Grid(),points=new Grid(),[x0,z0,x1,z1]=city.bounds
  for(const b of city.buildings)buildings.add(b.p,box(b.p))
  const point=p=>points.add(p,[...p,...p])
  for(const i of city.items)if(i.type!=='tree'&&i.type!=='crossing')point(i.p)
  for(const d of [...read('data/details.json'),...read('data/playgrounds.json').sites])for(const p of d.p)point(p)
  // Hand-made places keep their coordinates in the source as number pairs.
  for(const dir of ['src/','src/places/'])for(const f of readdirSync(new URL(dir,root)))if(f.endsWith('.ts'))
    for(const [,a,b] of readFileSync(new URL(dir+f,root),'utf8').matchAll(/(-?\d{1,4}(?:\.\d+)?)\s*,\s*(-?\d{1,4}(?:\.\d+)?)/g)){
      const p=[Number(a),Number(b)]
      if(p[0]>x0&&p[0]<x1&&p[1]>z0&&p[1]<z1&&Math.hypot(...p)>60)point(p)
    }
  return ring=>{
    const area=box(ring),[a,b,c,d]=area,rows=[...buildings.near(area)],samples=[]
    for(let i=.5;i<7;i++)for(let j=.5;j<7;j++){const p=[a+(c-a)*i/7,b+(d-b)*j/7];if(inside(p,ring))samples.push(p)}
    if(!samples.length)samples.push(ring[0])
    return {built:samples.filter(p=>rows.some(r=>inside(p,r))).length/samples.length,
      made:[...points.near(area)].filter(p=>inside(p,ring)).length}
  }
}

// ---- decisions ----
export function decide(type,decisions){
  return decisions.kinds.find(d=>new RegExp('^(?:'+d.match+')$').test(type))
}
export function kinds(totals,decisions){
  return totals.filter(t=>t.type.includes('/')).flatMap(t=>{
    const type=t.type.slice(t.type.indexOf('/')+1)
    const drawn=(t['3d-evidence']??0)+(t['atlas-evidence']??0)+(t.indexed??0),absent=t.total-drawn-(t['excluded/datable']??0)
    // A kind drawn in at least a quarter of its places has an owner already.
    if(absent<=0||drawn/t.total>=.25)return []
    return [{type,total:t.total,absent,decision:decide(type,decisions)}]
  }).sort((a,b)=>b.absent-a.absent)
}
const ringArea=r=>Math.abs(r.reduce((s,[x,z],i)=>{const [u,v]=r[(i+1)%r.length];return s+x*v-z*u},0))/2
export function unmade(places,proof,decisions,[x0,z0,x1,z1]){
  const known=new Set(decisions.places.map(p=>p.id)),noise=new RegExp(decisions.noise,'i')
  return places.flatMap(o=>{
    const p=[0,1].map(i=>o.ring.reduce((s,q)=>s+q[i],0)/o.ring.length),area=ringArea(o.ring)
    if(p[0]<x0||p[0]>x1||p[1]<z0||p[1]>z1||area<40||area>4e5||known.has(o.id)||noise.test(o.name))return []
    const {built,made}=proof(o.ring)
    return built<.12&&!made?[{id:o.id,name:o.name,languages:o.languages,area:Math.round(area),p:p.map(Math.round)}]:[]
  // Residents translate the names of places everybody knows.
  }).sort((a,b)=>b.languages-a.languages||b.area-a.area)
}

export async function census(dir){
  const city=read('data/city.json'),decisions=loadDecisions()
  const files=readdirSync(dir),elements=new Map(),places=new Map()
  for(const f of files.filter(f=>f.startsWith('osm-')))
    for(const e of JSON.parse(readFileSync(join(dir,f),'utf8')).elements)elements.set(e.type+e.id,e)
  for(const f of files.filter(f=>f.startsWith('wikimapia-')))
    for(const o of named(readFileSync(join(dir,f),'utf8')))places.set(o.id,o)
  if(!elements.size||!places.size)throw Error('Run node qa/gapCensus.mjs fetch '+dir+' first')
  const rows=compare(inventory([...elements.values()],city.bounds,families()),await runtime())
  return {objects:rows.length,named:places.size,kinds:kinds(summarize(rows),decisions),
    places:unmade([...places.values()],evidence(city),decisions,city.bounds),open:decisions.places}
}

if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){
  const args=process.argv.slice(2),top=args.includes('--top')?Number(args[args.indexOf('--top')+1]):60
  if(args[0]==='fetch'&&args[1])await download(resolve(args[1]),read('data/city.json').bounds)
  else if(!args[0]||args[0].startsWith('--'))throw Error('Usage: node qa/gapCensus.mjs [fetch] <scratch dir> [--top N] [--json]')
  else{
    const report=await census(resolve(args[0]))
    const undecided=report.kinds.filter(k=>!k.decision),open=report.kinds.filter(k=>k.decision?.status==='open')
    if(args.includes('--json'))console.log(JSON.stringify(report))
    else{
      console.log(`${report.objects} OSM objects, ${report.named} places named by residents`)
      console.log(`\nKinds nobody has decided about: ${undecided.length}`)
      for(const k of undecided)console.log(`  ${k.type}  ${k.absent} of ${k.total}`)
      console.log('\nKnown gaps by kind')
      for(const [why,rows] of Map.groupBy(open,k=>k.decision.why))
        console.log(`  ${rows.reduce((n,k)=>n+k.absent,0)}  ${why}\n      ${rows.slice(0,6).map(k=>k.type+' '+k.absent).join(', ')}`)
      console.log(`\nKnown gaps by place: ${report.open.filter(p=>p.status==='open').length}`)
      for(const p of report.open)if(p.status==='open')console.log(`  ${p.name}  (${p.p})  ${p.why}`)
      console.log(`\nNamed places with nothing in the game, first ${Math.min(top,report.places.length)} of ${report.places.length}`)
      for(const o of report.places.slice(0,top))console.log(`  ${o.id}  ${o.name}  ${o.area} m² (${o.p})  wikimapia.org/${o.id}/`)
    }
    if(undecided.length)process.exitCode=1
  }
}
