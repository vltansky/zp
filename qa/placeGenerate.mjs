// Compile a reviewed description into ordinary, editable project files.
// Only the CLI resolves the live world. Planning and writing are separate.
import assert from 'node:assert/strict'
import {existsSync,readFileSync,writeFileSync,unlinkSync,realpathSync,lstatSync} from 'node:fs'
import {dirname,join,resolve} from 'node:path'
import {parseArgs} from 'node:util'
import {facts,problems} from './cityFacts.mjs'
import {importSource} from './mount.mjs'
import {geometry,geometryTest} from './placeGeometry.mjs'

const root=resolve(import.meta.dirname,'..')
const json=JSON.stringify
function keys(record,allowed){
  assert(record&&typeof record==='object'&&!Array.isArray(record),'expected an object')
  for(const k of Object.keys(record))assert(allowed.split(' ').includes(k),'unknown field '+k)
}
function label(s){
  assert(typeof s==='string'&&s.trim()&&!/[\p{Cc}<>\[\]]/u.test(s),'expected a single plain-text line')
}
function color(s){
  assert(typeof s==='string'&&/^#[\da-f]{6}$/i.test(s),'expected #rrggbb')
  return parseInt(s.slice(1),16)
}
function segment(p,edge){
  assert(Number.isInteger(edge)&&edge>=0&&edge<p.length,'invalid footprint edge')
  const next=(edge+1)%p.length
  const reversed=p.reduce((sum,[x,z],i)=>sum+x*p[(i+1)%p.length][1]-z*p[(i+1)%p.length][0],0)>0
  const from=reversed?next:edge,to=reversed?edge:next
  const [x,z]=p[from],[a,b]=p[to],length=Math.hypot(a-x,b-z)
  return {from,to,length,point:at=>[x+(a-x)*at/length,z+(b-z)*at/length]}
}
function span(p,edge,at,width){
  const line=segment(p,edge)
  assert(Number.isFinite(at)&&Number.isFinite(width)&&width>0&&at-width/2>=0&&at+width/2<=line.length,'outside wall')
  return line
}

export function planPlace(spec,context,base=root){
  keys(spec,'name title way evidence levels wall entrances storefronts sections balconies')
  const {name,title,way,evidence,levels,wall,entrances,storefronts=[],sections=[],balconies=[]}=spec
  const {building:b,owned,wallKnown,counted,shops=[]}=context
  assert(Number.isSafeInteger(way)&&way!==0&&b?.id===way,'unknown building')
  assert(typeof name==='string'&&/^[a-z][a-z0-9]*(-[a-z0-9]+)*$/.test(name)&&name!=='index','use a lowercase slug')
  const id='site'+name.split('-').map(part=>part[0].toUpperCase()+part.slice(1)).join('')
  label(title)
  keys(evidence,'source captured rights view uncertainty')
  for(const key of ['source','captured','rights','view','uncertainty'])label(evidence[key])
  assert(/^(19|20)\d\d(-(0[1-9]|1[0-2]))?$/.test(evidence.captured),'supply capture year or month')
  assert(!owned,'a renderer owns this building, edit the existing place')
  for(const list of [storefronts,sections,balconies])assert(Array.isArray(list),'expected an array')
  assert(levels!==undefined||wall!==undefined||entrances||storefronts.length||sections.length||balconies.length,'empty correction')
  const edits=new Map()
  function edit(path,change){
    const file=join(base,path)
    assert(!edits.has(path),'duplicate edit '+path)
    assert.equal(realpathSync(dirname(file)),dirname(file),'unexpected symlink in '+file)
    if(existsSync(file))assert(lstatSync(file).isFile(),'expected a regular file '+file)
    const before=existsSync(file)?readFileSync(file,'utf8'):undefined
    if(typeof change==='string')assert.equal(before,undefined,'already exists '+path)
    const after=typeof change==='function'?change(before):change
    assert(after&&before!==after,'missing registration anchor '+path)
    edits.set(path,{before,after})
  }
  const note='docs/places/'+name+'.md'
  const insert=(file,anchor,line)=>edit(file,text=>{
    assert.equal(text.split(anchor).length,2,'expected one anchor in '+file)
    return text.replace(anchor,()=>anchor+'\n  '+line+' // '+note)
  })
  const patch={},items=[]
  const fact=(fact,value)=>items.push({way,fact,value})
  const p=b.p
  if(levels!==undefined){
    assert(facts.levels.valid(levels)&&!counted,'invalid or already counted levels')
    assert(b.height==null,'explicit height requires manual review')
    if(b.levels==null)insert('src/countedFloors.ts','export const countedFloors=new Map<number,number>([',`[${way},${levels}],`)
    else patch.levels=levels
    // One level count cannot describe both roof heights.
    if(!sections.length)fact('levels',levels)
  }
  if(wall!==undefined){
    assert(facts.wall.valid(wall)&&!wallKnown&&!b.material,'invalid or already surveyed material')
    insert('src/buildingStyle.ts','export const photographedWall=new Map<number,BlockWall>([',`[${way},'${wall}'],`)
    fact('wall',wall)
  }
  if(entrances!==undefined){
    assert(Array.isArray(entrances)&&facts.entrances.valid(entrances.length)&&!b.entrances?.length,'supply the complete set of unmapped entrances')
    patch.entrances=entrances.map(e=>{
      keys(e,'edge at')
      return span(p,e.edge,e.at,1.6).point(e.at)
    })
    for(const [i,[x,z]] of patch.entrances.entries())
      assert(patch.entrances.slice(0,i).every(([a,b])=>Math.hypot(x-a,z-b)>1.6),'overlapping entrances')
    fact('entrances',entrances.length)
  }
  if(Object.keys(patch).length){
    // One lookup during the existing pass, independent of the number of sites.
    const path='src/places/scenery/placeCorrections.ts'
    const anchor='const surveyed=new Map<number,Partial<Building>>(['
    const line=`  [${way},${json(patch)}], // ${note}`
    if(existsSync(join(base,path))){
      edit(path,s=>{
        assert(!s.includes('  ['+way+','),'previous correction for this building')
        return s.replace(anchor,anchor+'\n'+line)
      })
    }else{
      edit(path,`import type {Building} from '../../types.ts'

${anchor}
${line}
])
export function placeCorrection(b:Building):Building{
  const patch=surveyed.get(b.id)
  return patch?{...b,...patch}:b
}
`)
      edit('src/geography.ts',s=>{
        const anchor='resolvedOutlines(city.buildings).map(b=>',start=s.indexOf(anchor)
        assert.equal(s.split(anchor).length,2,'review the World preparation pass')
        const end=s.indexOf('\n',start),line=s.slice(start,end)
        assert(line.endsWith(')')&&!line.includes('{'),'review the World preparation pass')
        return "import {placeCorrection} from './places/scenery/placeCorrections.ts'\n"+s.replace(line,()=>anchor+'placeCorrection('+line.slice(anchor.length)+')')
      })
    }
  }
  const fronts=[]
  for(const s of storefronts){
    assert(evidence.captured.startsWith('2016'),'storefronts require 2016 evidence')
    keys(s,'name retail edge at width tone ink doorOffset')
    label(s.name)
    assert(/^[a-z][a-z_]*$/.test(s.retail)&&typeof s.retail==='string'&&s.width>=2.5,'invalid storefront')
    const {from,to}=span(p,s.edge,s.at,s.width)
    if(entrances)for(const e of entrances)if(e.edge===s.edge)
      assert(Math.abs(e.at-s.at)>=s.width/2+.8,'storefront covers a residential entrance')
    const fascia={width:s.width,tone:color(s.tone)}
    if(s.ink!==undefined)fascia.ink=color(s.ink)
    if(s.doorOffset!==undefined){
      assert(Number.isFinite(s.doorOffset)&&Math.abs(s.doorOffset)+.75<=s.width/2,'door outside storefront')
      fascia.doorOffset=s.doorOffset
    }
    for(const other of [...shops,...fronts])if(other.building===way&&other.from===from&&other.to===to)
      assert(Math.abs(other.at-s.at)>=(s.width+(other.fascia?.width??2.5))/2,'overlapping storefronts')
    fronts.push({building:way,from,to,at:s.at,name:s.name,retail:s.retail,fascia})
  }
  if(fronts.length)insert('src/panoramaShops.ts','export const panoramaShops:PhotographedShop[]=[',fronts.map(s=>json(s)+',').join('\n  '))
  const model={sections,balconies}
  const hasGeometry=sections.length||balconies.length
  if(hasGeometry){
    const source=geometry({b,model,levels:levels??b.levels,name,keys,span})
    edit('src/places/'+id+'.ts',source)
    edit('src/places/index.ts',s=>{
      const lines=s.split('\n'),i=lines.findIndex(l=>l.startsWith('export ')&&l.split(' ')[3].slice(0,-1)>id)
      assert(lines.at(-1)===''&&lines.some(l=>l.startsWith('export '))&&!s.includes('place as '+id+'}'),'invalid place index')
      lines.splice(i<0?lines.length-1:i,0,`export {place as ${id}} from './${id}.ts'`)
      return lines.join('\n')
    })
  }
  if(items.length){
    const batch={batch:name,date:new Date().toISOString().slice(0,10),pick:'survey',source:evidence.source,
      captured:evidence.captured,rights:evidence.rights,note:evidence.view+'. '+evidence.uncertainty,items}
    assert.deepEqual(problems(batch),[])
    edit('qa/seen/'+name+'.json',json(batch,null,2)+'\n')
  }
  edit(note,`# ${title}

Будівля \`${way}\`. Джерело — ${evidence.source}. Знято ${evidence.captured}. Права — ${evidence.rights}.

Ракурс — ${evidence.view}. Невизначеність — ${evidence.uncertainty}.

## Параметри моделі

\`\`\`json
${json(spec,null,2)}
\`\`\`

## Перевірка

Додайте відтворювані пози, порівняння з двох боків, результат перевірки проходу та переходів деталізації.
`)
  edit('docs/places/README.md',s=>{
    const lines=s.split('\n'),notes=lines.flatMap((line,i)=>{
      const file=line.match(/^- \[.*\]\(([\w.-]+\.md)\)/)?.[1]
      return file?[{file,i}]:[]
    })
    assert(notes.length&&!notes.some(n=>n.file===name+'.md'),'invalid note index')
    lines.splice(notes.find(n=>n.file>name+'.md')?.i??notes.at(-1).i+1,0,`- [${title}](${name}.md)`)
    return lines.join('\n')
  })
  edit('qa/'+id+'.spec.ts',`import assert from 'node:assert/strict'
import {test} from 'node:test'
import {packedWorld} from './packedWorld.ts'
${levels||wall?"import {buildingStyle} from '../src/buildingStyle.ts'\n":''}${wall?"import {wallOf} from './cityFacts.mjs'\n":''}${fronts.length?"import {shopfronts} from '../src/storefronts.ts'\n":''}${hasGeometry?"import {importSource} from './mount.mjs'\n":''}
test('${name} in the packed world',()=>{
  const b=packedWorld.world.city.buildings.find(b=>b.id===${way})!
  assert.ok(b)
${[
    levels&&`  assert.equal(buildingStyle(b).levels,${levels})`,
    wall&&`  assert.equal(wallOf(buildingStyle(b)),'${wall}')`,
    entrances&&`  assert.deepEqual(b.entrances,${json(patch.entrances)})`,
    ...fronts.map(s=>`  assert.ok(shopfronts.get(b)?.get(b.p[${s.from}])?.some(s=>s.name===${json(s.name)}&&Math.abs(s.center-${s.at})<.25))`)
  ].filter(Boolean).join('\n')}
})
${hasGeometry?geometryTest(way,model):''}`)
  return edits
}

// Preflight every file before the first write. A failed application rolls back
// only its own output, never an intervening edit from another writer.
export function applyPlan(edits,base=root){
  const added=[]
  const check=(file,before)=>{
    assert.equal(realpathSync(dirname(file)),dirname(file),'unexpected symlink in '+file)
    if(before===undefined)assert(!existsSync(file),'already exists '+file)
    else assert(lstatSync(file).isFile()&&readFileSync(file,'utf8')===before,'stale file '+file)
  }
  for(const [path,{before}] of edits)check(join(base,path),before)
  try{
    for(const [path,{before,after}] of edits){
      const file=join(base,path)
      check(file,before)
      writeFileSync(file,after,{flag:before===undefined?'wx':'w'})
      added.push({file,before,after})
    }
  }catch(error){
    for(const {file,before,after} of added.reverse())if(existsSync(file)&&readFileSync(file,'utf8')===after){
      if(before===undefined)unlinkSync(file)
      else writeFileSync(file,before)
    }
    throw error
  }
}

if(import.meta.main){
  const {positionals,values}=parseArgs({allowPositionals:true,options:{apply:{type:'boolean'}}})
  assert(positionals.length===1,'pnpm place generate <json> [--apply]')
  const spec=JSON.parse(readFileSync(positionals[0],'utf8'))
  const {packedWorld}=await import('./packedWorld.ts')
  const {buildingHooks}=await importSource("export {buildingHooks} from './src/places/registry.ts'")
  const {photographedWall}=await import('../src/buildingStyle.ts')
  const {countedFloors}=await import('../src/countedFloors.ts')
  const {photographed}=await import('../src/eraShops.ts')
  const edits=planPlace(spec,{building:packedWorld.world.city.buildings.find(b=>b.id===spec.way),
    owned:buildingHooks.has(spec.way),wallKnown:photographedWall.has(spec.way),counted:countedFloors.has(spec.way),shops:photographed})
  if(values.apply)applyPlan(edits)
  console.log(json({applied:!!values.apply,files:[...edits.keys()]}))
}
