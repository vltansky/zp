// Catches a slower, heavier or worse-looking game. Run it before
// pushing a game change, CI does not. Limits are in qa/guard.json.
//   pnpm build && pnpm guard                         all parts
//   pnpm guard phone day files                       only these parts
//   pnpm guard day:courtyard,avenue day:car          subset of views in a part
//   pnpm guard --update --reason "why it may grow"   record the current numbers
//   --html file   a prepared standalone build   --out dir   pictures and report
// The game runs on a clock that moves only when this script asks for a frame,
// with seeded randomness, so counts repeat exactly on any machine. Frame time
// is not measured: without a real graphics card it is noise.
import {mkdir,readFile,readdir,stat,writeFile} from 'node:fs/promises'
import {browserLimit} from './schedule.mjs'
import {join,resolve} from 'node:path'
import {parseArgs} from 'node:util'
import sharp from 'sharp'
import {openGame,withBrowser} from './harness.mjs'
import {gpuMemory} from './gpuMemory.mjs'
import {compareGuard,guardReportName,parseGuardPart,pictureStats} from './guardRules.mjs'

const root=resolve(import.meta.dirname,'..'),limitsFile=join(root,'qa/guard.json')
const {values:opt,positionals}=parseArgs({allowPositionals:true,options:{
  html:{type:'string'},out:{type:'string',default:join(root,'dist/qa/guard')},update:{type:'boolean'},reason:{type:'string'}}})
const parts=positionals.length?positionals:['files','phone','day','dark','winter']
if(opt.update&&!opt.reason?.trim()){console.error('--update needs --reason "why these numbers are right"');process.exit(2)}

// Each view covers a different path: leaves and yard props, the busy avenue,
// wet ground and fog, lit windows and lamps. `drive` crosses streamed cells.
const views={
  day:[
    {id:'courtyard',x:-19,z:-162,yaw:1.64,pitch:.175,fov:62},
    {id:'avenue',x:101.476375,z:-448.955029,yaw:2.266926,pitch:.14,fov:54,drive:true},
    // In the car the street ahead is longer and passing cars lift the fluff.
    {id:'car',x:101.476375,z:-448.955029,yaw:2.266926,pitch:.14,fov:54,drive:true,car:true},
  ],
  // The season every new player opens in.
  winter:[
    {id:'avenue',x:101.476375,z:-448.955029,yaw:2.266926,pitch:.14,fov:54},
  ],
  dark:[
    {id:'rain',x:1406,z:556,yaw:-.36,pitch:.05,fov:60,weather:'Rain'},
    {id:'night',x:2448,z:1407,yaw:-.15,pitch:.17,fov:65,hour:21.5},
  ],
  phone:[
    {id:'courtyard',x:-19,z:-162,yaw:1.2,pitch:.175,fov:62},
    {id:'avenue',x:101.476375,z:-448.955029,yaw:2.266926,pitch:.14,fov:54},
  ],
}
const desktop={query:'qa',viewport:{width:640,height:400}}
const devices={
  day:desktop,dark:desktop,winter:{...desktop,query:'qa&season=winter'},
  phone:{query:'qa&mobile=1',viewport:{width:400,height:800},hasTouch:true,isMobile:true,deviceScaleFactor:1},
}

// Replaces the page's clock, randomness and animation frames before it loads.
function heldClock(){
  const raf=window.requestAnimationFrame.bind(window)
  let queue=[],id=0,allowed=Infinity,time=1000,seed=1
  const held=window.__held={rows:[]}
  performance.now=()=>time
  Math.random=()=>{
    seed=seed+0x6D2B79F5|0
    let t=Math.imul(seed^seed>>>15,1|seed)
    t=t+Math.imul(t^t>>>7,61|t)^t
    return ((t^t>>>14)>>>0)/4294967296
  }
  window.requestAnimationFrame=f=>{queue.push([++id,f]);return id}
  window.cancelAnimationFrame=n=>{queue=queue.filter(q=>q[0]!==n)}
  const pump=()=>{
    raf(pump)
    if(!queue.length||allowed<=0)return
    allowed--;time+=1000/30
    const now=queue;queue=[]
    for(const [,f] of now)f(time)
    held.frame?.()
    if(!allowed)held.done?.()
  }
  raf(pump)
  held.stop=()=>{allowed=0}
  held.reset=t=>{time=t;seed=1}
  held.run=n=>new Promise(r=>{held.done=r;allowed=n})
}

// Counts at the GL level, because passes reset renderer.info between them.
function countDraws(){
  const held=window.__held,gl=sim.renderer.getContext()
  held.stop()
  let calls=0,triangles=0
  const add=(mode,count,copies=1)=>{calls++;if(mode===gl.TRIANGLES)triangles+=count*copies/3}
  const wrap=(o,name,f)=>{const draw=o[name];o[name]=function(...a){f(...a);return draw.apply(this,a)}}
  wrap(gl,'drawElements',(m,n)=>add(m,n))
  wrap(gl,'drawArrays',(m,_,n)=>add(m,n))
  wrap(gl,'drawElementsInstanced',(m,n,_,__,k)=>add(m,n,k))
  wrap(gl,'drawArraysInstanced',(m,_,n,k)=>add(m,n,k))
  const multi=gl.getExtension('WEBGL_multi_draw')
  const sum=(a,from,n)=>{let s=0;for(let i=0;i<n;i++)s+=a[from+i];return s}
  if(multi){
    wrap(multi,'multiDrawElementsWEBGL',(m,a,from,_,__,___,n)=>add(m,sum(a,from,n)))
    wrap(multi,'multiDrawArraysWEBGL',(m,_,__,a,from,n)=>add(m,sum(a,from,n)))
  }
  held.frame=()=>{
    held.rows.push([calls,triangles]);calls=triangles=0
    // Read before Chrome discards the canvas at the end of the frame.
    if(held.want){held.png=sim.renderer.domElement.toDataURL();held.want=false}
  }
}

// Mac graphics drivers convert vertex data whose step is not a multiple of four
// bytes, and do it again after every change. Data written once or twice while
// streets load does not matter, data written most frames of a drive does.
function watchVertices(){
  const step=a=>a.isInterleavedBufferAttribute?a.data.stride*a.data.array.BYTES_PER_ELEMENT:a.itemSize*a.array.BYTES_PER_ELEMENT
  const uneven=new Map()
  __held.vertices=()=>{
    let scene=sim.car;while(scene.parent)scene=scene.parent
    scene.traverse(o=>{
      for(const [name,a] of Object.entries(o.geometry?.attributes??{})){
        if(!a.array||step(a)%4===0)continue
        const version=(a.data??a).version,seen=uneven.get(a)
        if(!seen)uneven.set(a,{name:`${o.name||o.type} ${name}, ${step(a)} bytes`,version,changes:0})
        else if(seen.version!==version){seen.version=version;seen.changes++}
      }
    })
    return [...new Set([...uneven.values()].filter(u=>u.changes>8).map(u=>u.name))]
  }
}

// WebGL2 promises 224 fragment vectors, and many Android phones give no more.
// A shader over the limit is refused there and draws nothing: on 31 December 2026
// such players drove on blank sky. Software Chrome allows 4096, so name the
// smallest phone in two parts and count what every shader takes.
const fewestUniforms=224
const small=part=>part==='phone'||part==='winter'
function fewUniforms(){
  const proto=WebGL2RenderingContext.prototype,get=proto.getParameter
  proto.getParameter=function(name){return name===this.MAX_FRAGMENT_UNIFORM_VECTORS?224:get.call(this,name)}
}
function crowdedShaders(limit){
  const gl=sim.renderer.getContext(),out=[]
  for(const p of sim.renderer.info.programs){
    const source=gl.getShaderSource(p.fragmentShader)??''
    let rows=0,loose=0
    for(let i=gl.getProgramParameter(p.program,gl.ACTIVE_UNIFORMS)-1;i>=0;i--){
      const {name,size,type}=gl.getActiveUniform(p.program,i)
      // Declared and read: a uniform of the vertex shader alone costs nothing here.
      if((source.match(new RegExp('\\b'+name.split(/[.[]/)[0]+'\\b','g'))??[]).length<2)continue
      if(type===gl.FLOAT_MAT4)rows+=4*size
      else if(type===gl.FLOAT_MAT3)rows+=3*size
      else if(size>1||type===gl.FLOAT_VEC4||type===gl.FLOAT_VEC3)rows+=size
      else loose+=type===gl.FLOAT_VEC2?2:1
    }
    const total=rows+Math.ceil(loose/4)
    if(total>limit)out.push(`${p.name||p.type||'material'} ${p.cacheKey.slice(0,80)}: ${total} vectors`)
  }
  return out
}

const mean=a=>a.reduce((s,v)=>s+v,0)/a.length
// The second heaviest frame keeps the breeze's shadow redraws, which come every
// few frames, and leaves out a rare full redraw that may fall in either window.
const spike=a=>[...a].sort((x,y)=>y-x)[1]
const MB=b=>+(b/2**20).toFixed(1)
const run=(page,n)=>page.evaluate(n=>__held.run(n),n)
// The Damba deck.
const shaderStops={day:[[3227,2024,-.94]]}
const rows=async page=>page.evaluate(()=>__held.rows.splice(0))
const summary=(list,prefix='')=>prefix
  ?{[prefix+'Calls']:Math.max(...list.map(r=>r[0])),[prefix+'Triangles']:Math.round(Math.max(...list.map(r=>r[1])))}
  :{calls:Math.round(mean(list.map(r=>r[0]))),triangles:Math.round(mean(list.map(r=>r[1]))),
    spikeCalls:spike(list.map(r=>r[0])),spikeTriangles:Math.round(spike(list.map(r=>r[1])))}

async function settle(page,id){
  // Workers and image decoding answer in real time, so a slow machine needs
  // fewer frames for it than a fast one. Two quiet looks end the wait.
  for(let quiet=0,n=0,last;quiet<2;n++){
    if(n>30)throw Error(id+' did not settle')
    await new Promise(r=>setTimeout(r,700))
    await run(page,2)
    const {busy,revision}=await page.evaluate(()=>({busy:sim.glazing.busy||!!sim.bounce?.busy||sim.district.queue.length>0,
      revision:[sim.district.shadowRevision,sim.landmarkStream.revision,sim.renderer.info.programs.length].join()}))
    quiet=busy||revision!==last?0:quiet+1
    last=revision
  }
}
async function measure({part,selected,runShaderStops}){
  const report={},frames=12
  await withBrowser(async browser=>{
    const {page,errors}=await openGame(browser,{...devices[part],file:opt.html,init:[gpuMemory,heldClock,...small(part)?[fewUniforms]:[]],console:true,maxLength:400,timeout:300_000})
    await page.evaluate(countDraws)
    await page.evaluate(watchVertices)
    let uneven=[]
    const cdp=await page.context().newCDPSession(page)
    await cdp.send('Profiler.enable')
    // Skips pixels, not work: every draw call and triangle is still issued.
    const pixels=on=>page.evaluate(on=>{const gl=sim.renderer.getContext();on?gl.disable(gl.RASTERIZER_DISCARD):gl.enable(gl.RASTERIZER_DISCARD)},on)
    for(const {v,index:i} of selected){
      const id=`${part} ${v.id}`,started=Date.now()
      const arrive=time=>page.evaluate(({v,time})=>{
        __held.reset(time);__held.rows=[]
        const {sky,city,jump,district,player}=sim
        // How long the wait took must not show in where the drops hang.
        sky.rain.offset.set(0,0,0);sky.rain.cursor=sky.rain.owed=0
        sky.hour=v.hour??14;sky.weather=v.weather??'Clear';sky.set()
        jump({...city.places[0],id:'probe',p:[v.x,v.z],target:[v.x+Math.sin(v.yaw),v.z-Math.cos(v.yaw)]},v)
        player.drive=!!v.car
        document.body.classList.add('clean')
        district.load(Infinity)
      },{v,time})
      await arrive(1e5*(2*i+1))
      await run(page,6)
      await settle(page,id)
      const arrival=summary(await rows(page),'arrival')
      // The overview map takes one block every 250 ms of the held clock and then
      // prepares all its trees in a single frame, which must not be measured.
      await pixels(false)
      for(let n=0;!await page.evaluate(()=>sim.district.mapRested);n++){
        if(n>60)throw Error(id+': the overview map did not rest')
        await new Promise(r=>setTimeout(r,150))
        await run(page,8)
      }
      await pixels(true)
      // Arrive again now that everything is loaded: cars and people start from
      // the same places however long the wait took.
      await arrive(1e5*(2*i+2))
      await run(page,6)
      await page.evaluate(()=>{__held.want=true})
      await run(page,2)
      const png=Buffer.from((await page.evaluate(()=>__held.png)).split(',')[1],'base64')
      const file=join(opt.out,id.replace(' ','-')+'.png')
      await writeFile(file,png)
      const {data,info}=await sharp(png).removeAlpha().raw().toBuffer({resolveWithObject:true})
      await rows(page)

      await pixels(false)
      await cdp.send('Profiler.startPreciseCoverage',{callCount:true,detailed:false})
      await cdp.send('Profiler.takePreciseCoverage')
      await run(page,frames)
      const {result}=await cdp.send('Profiler.takePreciseCoverage')
      await cdp.send('Profiler.stopPreciseCoverage')
      const work=Math.round(result.flatMap(s=>s.functions).reduce((s,f)=>s+f.ranges[0].count,0)/frames)
      const steady=summary(await rows(page))
      await cdp.send('HeapProfiler.collectGarbage')
      const {usedSize}=await cdp.send('Runtime.getHeapUsage')
      const memory=await page.evaluate(()=>{
        const {textures,buffers,vertices}=__gpu,sum=a=>a.reduce((s,v)=>s+v,0)
        return {programs:sim.renderer.info.programs.length,texture:sum([...textures.values()].flatMap(t=>[...t.levels.values()])),
          buffer:sum([...buffers.values()].map(b=>b.bytes)),geometry:sum([...vertices.values()])}
      })
      report[id]={numbers:{...steady,...arrival,work,programs:memory.programs,textureMB:MB(memory.texture),bufferMB:MB(memory.buffer),
        geometryMB:MB(memory.geometry),heapMB:MB(usedSize)},picture:pictureStats(data,info.width,info.height)}
      if(v.drive){
        // 1.5 m a frame is a fast car at 30 frames a second. Loading each cell
        // at once keeps the background workers' timing out of the counts.
        for(let n=0;n<40;n++){
          await page.evaluate(({x,z})=>{
            const {player,district,sky}=sim
            player.x=x;player.z=z;district.update(x,z,player.yaw,sky.quality,player.yaw,0,1,false,player.drive);district.load(Infinity)
          },{x:v.x+Math.sin(v.yaw)*1.5*n,z:v.z-Math.cos(v.yaw)*1.5*n})
          await run(page,1)
          uneven=await page.evaluate(()=>__held.vertices())
        }
        report[v.car?`${part} ${v.id} drive`:`${part} drive`]={numbers:summary(await rows(page))}
      }
      await pixels(true)
      console.log(`${id}  ${Math.round((Date.now()-started)/1000)} s`)
    }
    // A shader the browser refuses leaves its surface undrawn without an error:
    // the game does not ask, for speed. Look at every program, and at places
    // with materials of their own that no measured view shows.
    for(const [x,z,yaw] of runShaderStops?shaderStops[part]??[]:[]){
      await page.evaluate(([x,z,yaw])=>{
        sim.jump({...sim.city.places[0],id:'probe',p:[x,z],target:[x+Math.sin(yaw),z-Math.cos(yaw)]},{x,z,yaw});sim.district.load(Infinity)
      },[x,z,yaw])
      await run(page,6)
      await settle(page,`${part} shaders at ${x}, ${z}`)
      await run(page,6)
    }
    const refused=await page.evaluate(()=>{
      const gl=sim.renderer.getContext()
      return sim.renderer.info.programs.filter(p=>!gl.getProgramParameter(p.program,gl.LINK_STATUS)).map(p=>{
        const shader=gl.createShader(gl.FRAGMENT_SHADER)
        gl.shaderSource(shader,gl.getShaderSource(p.fragmentShader));gl.compileShader(shader)
        return (p.name||p.type||'material')+' '+p.cacheKey.slice(0,80)+': '+(gl.getShaderInfoLog(shader)||gl.getProgramInfoLog(p.program))
      })
    })
    const crowded=small(part)?await page.evaluate(crowdedShaders,fewestUniforms):[]
    if(crowded.length)throw Error(`${part}: phones with the fewest shader uniforms WebGL2 allows would not draw these at all, see docs/guard.md\n`+crowded.join('\n'))
    if(uneven.length)throw Error(`${part}: vertex data that changes while playing must take a multiple of 4 bytes, see docs/guard.md\n`+uneven.join('\n'))
    if(refused.length)throw Error(`${part}: the browser refused ${refused.length} shaders\n`+refused.slice(0,3).join('\n'))
    if(errors.length)throw Error(`${part}: errors in the page\n`+errors.slice(0,5).join('\n'))
  })
  return report
}

// What a player downloads. Names carry a content hash, so group by type.
async function files(){
  const dir=join(root,'dist/assets'),sizes={}
  for(const name of await readdir(dir)){
    const type=name.split('.').at(-1),{size}=await stat(join(dir,name))
    const group={js:'code',css:'code',bin:/\.glb-/.test(name)?'model':'map'}[type]??'media'
    sizes[group]=(sizes[group]??0)+size
  }
  return {files:{numbers:Object.fromEntries(Object.entries(sizes).sort().map(([k,v])=>[k,MB(v)]))}}
}

await mkdir(opt.out,{recursive:true})
const parsed=parts.map(spec=>({spec,...parseGuardPart(spec,views)}))
// Guard owns the browser queue for the entire comparison, but each
// simultaneous page still consumes a software renderer.
const jobs=browserLimit
const queue=[...new Map(parsed.map(item=>[item.spec,item])).values()],measured={}
await Promise.all(Array.from({length:Math.min(jobs,queue.length)},async()=>{
  while(queue.length){const item=queue.shift();measured[item.spec]=item.part==='files'?await files():await measure(item)}
}))
const report=Object.assign({},...parts.map(spec=>measured[spec]))
await writeFile(join(opt.out,guardReportName(parts)),JSON.stringify(report,null,1))
for(const [view,{numbers}] of Object.entries(report))console.log(view.padEnd(18),Object.entries(numbers).map(([k,v])=>k+' '+v).join('  '))

const saved=JSON.parse(await readFile(limitsFile,'utf8').catch(()=>'{"views":{}}'))
if(opt.update){
  const views={...saved.views,...report}
  // One line per picture grid keeps the file readable and its diffs small.
  const text=JSON.stringify({reason:opt.reason.trim(),views},null,1).replace(/\[[\d\s.,-]+\]/g,a=>a.replace(/\s+/g,''))
  await writeFile(limitsFile,text+'\n')
  console.log('Recorded in qa/guard.json')
}else{
  const {failures,gains}=compareGuard(saved.views,report)
  if(gains.length)console.log('\nBetter than recorded. Keep the gain with --update:\n  '+gains.join('\n  '))
  if(failures.length){
    console.error(`\n${failures.length} worse than recorded:\n  ${failures.join('\n  ')}\n\nPictures: ${opt.out}\n`
      +'Find the cause first. If the change is meant, run the same parts with --update --reason "why" and commit qa/guard.json with it.')
    process.exitCode=1
  }else console.log('\nguard ok')
}
