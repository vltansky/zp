// Local, blind aerial references. Only footprints enter the sheet, never game labels.
import assert from 'node:assert/strict'
import {execFile} from 'node:child_process'
import {mkdir,readFile,realpath,rename,writeFile} from 'node:fs/promises'
import {join,sep} from 'node:path'
import {parseArgs,promisify} from 'node:util'
import sharp from 'sharp'

const run=promisify(execFile)
const base='https://wayback.maptiles.arcgis.com/arcgis/rest/services/World_Imagery/WMTS/1.0.0/default028mm/MapServer/tile/'
const width=500,height=210
function pixel([x,z]){
  const lon=35.11+x/74800,lat=47.85-z/111180
  return [(lon+180)/360*2**26,(1-Math.asinh(Math.tan(lat*Math.PI/180))/Math.PI)/2*2**26]
}

export function footprint({id:way,p}){
  const points=p.map(pixel)
  const edges=points.map(([x,y],edge)=>{
    const [a,b]=points[(edge+1)%points.length]
    return {edge,x:(x+a)/2,y:(y+b)/2,length:Math.hypot(a-x,b-y),angle:Math.atan2(b-y,a-x)}
  })
  let {angle}=edges.reduce((a,b)=>a.length>=b.length?a:b)
  if(Math.cos(angle)<0)angle+=Math.PI
  const [x,y]=[0,1].map(k=>points.reduce((s,v)=>s+v[k],0)/points.length)
  const r=Math.ceil(Math.max(...points.map(([a,b])=>Math.hypot(a-x,b-y)))+74)
  assert(r<780,'Oversize footprint '+way+' needs manual inspection')
  const tiles=[]
  for(let i=Math.floor((y-r)/256);i<=Math.floor((y+r)/256);i++)
    for(let j=Math.floor((x-r)/256);j<=Math.floor((x+r)/256);j++)tiles.push({i,j})
  const sides=edges.map(({edge,x:a,y:b,length})=>({
    edge,length:Math.round(length),u:Math.round((a-x)*Math.cos(angle)+(b-y)*Math.sin(angle)),
    v:Math.round((b-y)*Math.cos(angle)-(a-x)*Math.sin(angle))
  }))
  return {way,x,y,r,angle,sides,tiles}
}

async function checked(bytes){
  const {info}=await sharp(bytes).raw().toBuffer({resolveWithObject:true})
  assert(info.width===256&&info.height===256,'Expected a 256px reference tile')
  return bytes
}

export async function tile(path,url,fetchBytes){
  try{return await checked(await readFile(path))}catch(e){
    if(e.code&&e.code!=='ENOENT'&&e.code!=='ERR_ASSERTION')throw e
  }
  assert(fetchBytes,'Missing or invalid cached tile '+path)
  const data=await checked(await fetchBytes(url))
  const tmp=path+'.'+process.pid+'.tmp'
  await writeFile(tmp,data)
  await rename(tmp,path)
  return data
}

async function crop({x,y,r,angle,tiles},images){
  const {i:top,j:left}=tiles[0],last=tiles.at(-1)
  const canvas=sharp({create:{width:(last.j-left+1)*256,height:(last.i-top+1)*256,channels:3,background:'black'}})
  const raw=await canvas.composite(tiles.map(({i,j})=>({
    top:(i-top)*256,left:(j-left)*256,input:images.get(i+'/'+j)
  }))).png().toBuffer()
  const square=await sharp(raw).extract({top:Math.round(y)-top*256-r,left:Math.round(x)-left*256-r,width:2*r,height:2*r}).png().toBuffer()
  const {data,info}=await sharp(square).rotate(-angle*180/Math.PI).png().toBuffer({resolveWithObject:true})
  return sharp(data).extract({left:Math.floor(info.width/2)-r,top:Math.floor(info.height/2)-r,width:2*r,height:2*r})
}

export async function references(args){
  const {values:v,positionals}=parseArgs({args,allowPositionals:true,options:{
    out:{type:'string'},cache:{type:'string'},release:{type:'string'},offline:{type:'boolean'},discover:{type:'boolean'}
  }})
  assert(positionals.length===1&&v.out&&/^\d{1,8}$/.test(v.release),'place references ids.json --release <Wayback ID> --out <new external directory> [--cache <external directory>] [--offline]')
  const ids=JSON.parse(await readFile(positionals[0],'utf8'))
  assert(Array.isArray(ids)&&ids.length>0&&ids.length<=20&&ids.every(Number.isSafeInteger)&&new Set(ids).size===ids.length,'Expected 1–20 unique way IDs')
  const {buildings}=JSON.parse(await readFile('data/city.json','utf8'))
  const byId=new Map(buildings.map(b=>[b.id,b]))
  const plans=ids.map(id=>{assert(byId.has(id),'Unknown building '+id);return footprint(byId.get(id))})
  const root=await realpath('.')
  await mkdir(v.out)
  const out=await realpath(v.out)
  assert(!out.startsWith(root+sep),'Keep references outside the repository')
  const cache=v.cache??join(out,'references')
  await mkdir(cache,{recursive:true})
  const directory=await realpath(cache)
  assert(directory!==root&&!directory.startsWith(root+sep),'Keep references outside the repository')
  const scan=v.discover?import('./placeDiscover.mjs').then(m=>m.discover(ids.map(id=>byId.get(id)),{...v,out,cache})):null
  const keys=[...new Set(plans.flatMap(p=>p.tiles.map(({i,j})=>i+'/'+j)))]
  const pending=[...keys],images=new Map()
  let fetched=0
  const url=key=>base+v.release+'/18/'+key
  async function download(src){
    fetched++
    return (await run('curl',['-fsSL','--proto','=https','--retry','2','--max-time','20',src],{encoding:'buffer'})).stdout
  }
  const load=Promise.all(Array.from({length:6},async()=>{
    while(pending.length){
      const key=pending.pop()
      images.set(key,await tile(join(cache,v.release+'-18-'+key.replace('/','-')+'.img'),url(key),v.offline?null:download))
    }
  }))
  const [,records]=await Promise.all([load,scan])
  const items=[],layers=[],cols=Math.min(2,ids.length)
  for(const [n,plan] of plans.entries()){
    const {way,sides,tiles,r}=plan
    const img=await crop(plan,images)
    const full=await img.png().toBuffer()
    await writeFile(join(out,way+'.png'),full)
    const left=n%cols*width,top=Math.floor(n/cols)*height
    const longest=Math.max(...sides.map(s=>s.length))
    const label=way+'    '+sides.filter(s=>s.length>=longest*.8).map(s=>'e'+s.edge+' '+(s.v<0?'upper':'lower')).join('   ')
    const span=Math.min(2*r,Math.max(148,2*Math.ceil(Math.max(...sides.map(s=>Math.abs(s.v)))+52)))
    layers.push({left,top,input:Buffer.from('<svg width="500" height="24"><text x="7" y="18" fill="white" font-size="16">'+label+'</text></svg>')},
      {left,top:top+24,input:await sharp(full).extract({left:0,top:r-span/2,width:2*r,height:span}).resize(width,height-24,{fit:'contain'}).png().toBuffer()})
    items.push({way,source:tiles.map(({i,j})=>url(i+'/'+j)),date:'Wayback release '+v.release+', capture unknown',rights:'Esri World Imagery and providers, reference only',sides,observation:null})
  }
  await sharp({create:{width:width*cols,height:height*Math.ceil(ids.length/cols),channels:3,background:'#122632'}}).composite(layers).jpeg({quality:94}).toFile(join(out,'refs.jpg'))
  await writeFile(join(out,'index.json'),JSON.stringify({kind:'wayback-roofs',items})+'\n',{flag:'wx'})
  if(records)(await import('./placeDossier.mjs')).dossier(out,{items},records)
  console.log(JSON.stringify({out,ways:ids.length,tiles:keys.length,fetched,cached:keys.length-fetched}))
}
