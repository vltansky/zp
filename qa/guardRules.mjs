// Pure part of qa/guard.mjs: what counts as worse, checked by qa/guard.spec.ts.

// Allowed growth over the recorded value: a share of it, or the flat amount
// when that is larger, so small numbers do not fail on one extra object.
export const growth={
  calls:[.06,15],triangles:[.06,20_000],spikeCalls:[.08,20],spikeTriangles:[.08,40_000],
  arrivalCalls:[.1,40],arrivalTriangles:[.1,80_000],work:[.15,10_000],programs:[.06,4],
  textureMB:[.04,3],bufferMB:[.04,2],geometryMB:[.06,2],heapMB:[.12,5],fileMB:[.03,.3],
}
// A real saving leaves these alone, so a drop means that something vanished.
const content={programs:.12,geometryMB:.12}
const names={
  calls:'draw calls per frame',triangles:'triangles per frame',spikeCalls:'draw calls in a heavy frame',spikeTriangles:'triangles in a heavy frame',
  arrivalCalls:'draw calls on arrival',arrivalTriangles:'triangles on arrival',work:'function calls per frame',programs:'shader programs',
  textureMB:'texture memory, MB',bufferMB:'render buffer memory, MB',geometryMB:'geometry memory, MB',heapMB:'script memory, MB',fileMB:'file size, MB',
}

// Whole-picture shares that may drift, and how many of the picture's cells may
// look different, before a view counts as damaged. Tuned on real commits and on
// planted faults, see docs/guard.md.
export const drift={light:.05,detail:.08,colour:.1,cells:.1}
const cellLight=20,cellDetail=.45

// Brightness, fine detail and colour of raw RGB pixels, plus a coarse grid that
// shows where a picture changed. Small numbers live in git better than images.
export function pictureStats(data,width,height,cell=40){
  const cols=Math.floor(width/cell),rows=Math.floor(height/cell),n=cols*rows
  const light=new Float64Array(n),detail=new Float64Array(n)
  let colour=0,pixels=0
  const luma=i=>.2126*data[i]+.7152*data[i+1]+.0722*data[i+2]
  for(let y=0;y<rows*cell;y++)for(let x=0;x<cols*cell;x++){
    const i=(y*width+x)*3,k=Math.floor(y/cell)*cols+Math.floor(x/cell),l=luma(i)
    light[k]+=l
    if(x+1<width)detail[k]+=Math.abs(l-luma(i+3))
    if(y+1<height)detail[k]+=Math.abs(l-luma(i+width*3))
    colour+=Math.max(data[i],data[i+1],data[i+2])-Math.min(data[i],data[i+1],data[i+2])
    pixels++
  }
  const mean=a=>a.reduce((s,v)=>s+v,0)/pixels
  const round=(v,d=1)=>+v.toFixed(d)
  return {light:round(mean(light)),detail:round(mean(detail),2),colour:round(colour/pixels),
    lightGrid:[...light].map(v=>Math.round(v/cell**2)),detailGrid:[...detail].map(v=>round(v/cell**2))}
}

export function comparePicture(want,got){
  const problems=[]
  for(const key of ['light','detail','colour']){
    const change=got[key]/Math.max(want[key],.01)-1
    if(Math.abs(change)>drift[key])problems.push(`picture ${key} ${want[key]} -> ${got[key]} (${percent(change)}, allowed ±${drift[key]*100}%)`)
  }
  if(want.lightGrid.length!==got.lightGrid.length)return [...problems,'picture size changed']
  // The floor of 3 keeps noise in an almost flat sky or night cell from counting.
  const off=want.lightGrid.filter((v,i)=>Math.abs(v-got.lightGrid[i])>cellLight
    ||Math.abs(want.detailGrid[i]-got.detailGrid[i])>cellDetail*Math.max(want.detailGrid[i],3)).length/want.lightGrid.length
  if(off>drift.cells)problems.push(`${Math.round(off*100)}% of the picture looks different (allowed ${drift.cells*100}%)`)
  return problems
}

const percent=v=>(v>0?'+':'')+(v*100).toFixed(1)+'%'

// Parses a guard CLI part like "day", "files", or "day:courtyard,avenue".
// Preserves each view's original index in views[part] so held-clock timestamps
// match a full part run, and runs shaderStops once (on the full part or the
// shard that includes the part's first view, keeping day:car balanced in CI).
export function parseGuardPart(spec,views){
  if(spec==='files')return {part:'files',selected:[],runShaderStops:false}
  const sep=spec.indexOf(':')
  const part=sep<0?spec:spec.slice(0,sep)
  const list=views[part]
  if(!list)throw Error('Unknown part '+spec)
  if(sep<0)return {part,selected:list.map((v,index)=>({v,index})),runShaderStops:true}
  const wanted=new Set(spec.slice(sep+1).split(',').filter(Boolean))
  if(!wanted.size)throw Error('Unknown view filter in '+spec)
  const valid=new Set(list.map(v=>v.id))
  for(const id of wanted)if(!valid.has(id))throw Error(`Unknown view "${id}" in part ${part}`)
  const selected=list.map((v,index)=>({v,index})).filter(({v})=>wanted.has(v.id))
  const runShaderStops=selected.some(({index})=>index===0)
  return {part,selected,runShaderStops}
}

export function guardReportName(parts){
  return `report-${parts.map(p=>p.replace(/[^a-z0-9_-]+/gi,'_')).join('-')}.json`
}

// Returns failures, and gains large enough that the recorded limit should follow them down.
export function compareGuard(limits,report){
  const failures=[],gains=[]
  for(const [view,got] of Object.entries(report)){
    const want=limits[view]
    if(!want){failures.push(`${view}: no recorded limits`);continue}
    for(const key of Object.keys(want.numbers))if(!(key in got.numbers))failures.push(`${view}: ${key} was not measured`)
    for(const [key,value] of Object.entries(got.numbers)){
      const base=want.numbers[key],[share,flat]=growth[key]??growth.fileMB,name=names[key]??`${key} files, MB`
      if(base===undefined){failures.push(`${view}: ${name} has no recorded limit`);continue}
      const room=Math.max(base*share,flat),change=base?percent(value/base-1):'new'
      if(value>base+room)failures.push(`${view}: ${name} ${base} -> ${value} (${change}, allowed up to ${+(base+room).toFixed(1)})`)
      else if(content[key]&&value<base*(1-content[key]))failures.push(`${view}: ${name} ${base} -> ${value} (${change}), part of the city may be missing`)
      else if(value<base-room)gains.push(`${view}: ${name} ${base} -> ${value} (${change})`)
    }
    if(want.picture)for(const p of comparePicture(want.picture,got.picture))failures.push(`${view}: ${p}`)
  }
  return {failures,gains}
}
