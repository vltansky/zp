import {test} from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {build} from 'esbuild'
import city from '../data/city.json' with {type:'json'}
import {buildingStyle} from '../src/buildingStyle.ts'
import {universityQuarter,halls} from '../src/edu/universityQuarter.ts'
import {eduLabels,eduProfiles,workstreams} from '../src/edu/index.ts'
import {schoolFinishes,schools} from '../src/schoolSites.ts'
import type {Building} from '../src/types.ts'

const buildings=city.buildings as Building[]
const building=(id:number)=>buildings.find(b=>b.id===id)!
// The quarter between Гоголя, Жуковського and Фортечна in world metres.
const quarter=[4400,2400,5900,3900]
const centre=(b:Building)=>[b.p.reduce((s,q)=>s+q[0],0)/b.p.length,b.p.reduce((s,q)=>s+q[1],0)/b.p.length]
// ЗНТУ became «Запорізька політехніка» (НУЗП) on 26.06.2019.
const later=/політехнік|НУЗП/iu

test('WS1 claims only mapped buildings inside the university quarter',()=>{
  const w=universityQuarter
  const ids=new Set([...w.bespoke,...w.schoolNumbers.keys(),...w.wings,...w.finishes.keys(),...w.labels.keys(),
    ...w.stairs.keys(),...w.profiles.keys(),...w.facades.keys(),...w.excluded])
  assert.ok(ids.size>=9)
  for(const id of ids){
    const b=building(id)
    assert.ok(b,String(id))
    const [x,z]=centre(b)
    assert.ok(x>quarter[0]&&x<quarter[2]&&z>quarter[1]&&z<quarter[3],`${id} at ${x},${z}`)
  }
  assert.ok(workstreams.includes(universityQuarter))
})

test('map labels and signs use the 2015–2016 names',()=>{
  assert.deepEqual([...universityQuarter.labels.values()].sort(),['ДК ім. Дробязка','ЗНТУ','ЗНУ','КПУ','Технічний ліцей'])
  for(const [id,label] of universityQuarter.labels)assert.equal(eduLabels.get(id),label)
  for(const [,,,,hall] of halls)assert.ok(!later.test(hall.sign??''),hall.sign)
  assert.equal(schools.get(353802200),15)
  const source=readFileSync(new URL('../src/polytechnic.ts',import.meta.url),'utf8')
  assert.ok(source.includes("'ТЕХНІЧНИЙ УНІВЕРСИТЕТ'"))
  // Only the explanatory comment may name the later university.
  for(const line of source.split('\n'))if(later.test(line))assert.match(line.trim(),/^\/\//)
})

test('the ЗНТУ teaching blocks keep their storeys, tints and a long front',()=>{
  assert.deepEqual(halls.map(h=>h[0]).sort(),[60905859,60905871,60905921,968774570])
  for(const [id,levels,rise,tint,hall] of halls){
    const b=building(id),style=buildingStyle(b)
    assert.deepEqual([style.levels,style.rise,style.tint],[levels,rise,tint])
    assert.deepEqual(eduProfiles.get(id),[levels,rise,tint])
    assert.ok(levels>=2&&levels<=5&&rise>=3.4&&rise<=3.8,String(id))
    if(b.levels)assert.equal(levels,b.levels,'OSM storeys win')
    const a=b.p[hall.front],c=b.p[(hall.front+1)%b.p.length]
    assert.ok(Math.hypot(c[0]-a[0],c[1]-a[1])>20,`${id} front edge ${hall.front}`)
  }
})

test('the lyceum and №15 keep the school archetype with their finishes',()=>{
  for(const id of [300805624,300805625,353802200]){
    assert.deepEqual(schoolFinishes.get(id),universityQuarter.finishes.get(id))
    assert.equal(buildingStyle(building(id)).profile,undefined)
  }
  assert.equal(buildingStyle(building(300805624)).brick,true)
  assert.equal(buildingStyle(building(353802200)).brick,false)
})

// Build the real meshes at every distance and record the lettering per footprint.
test('WS1 meshes stay on their footprints and carry no post-2019 lettering',async()=>{
  const source=`
    import {World} from './src/geography.ts'
    import {Face} from './src/masonry.ts'
    import {institutions,plaque,fascia} from './src/institutionPlan.ts'
    import {buildBuildings} from './src/buildings.ts'
    export function sample(city,ids){
      const world=new World(city),rows=[]
      const names=world.city.buildings.filter(b=>institutions.has(b)&&institutions.get(b).front)
        .flatMap(b=>[...plaque(institutions.get(b)),fascia(institutions.get(b))].map(t=>[b.id,t]))
      for(const id of ids){
        const b=world.city.buildings.find(b=>b.id===id)
        for(const lod of [0,1,2]){
          const text=[],original=Face.prototype.text
          try{
            Face.prototype.text=function(s,...rest){text.push(s);return original.call(this,s,...rest)}
            const group=buildBuildings([b],world.height,lod,world.doors,[],(x,z,r)=>world.wall(x,z,r))
            let count=0,bad=0,min=[Infinity,Infinity,Infinity],max=[-Infinity,-Infinity,-Infinity]
            group.traverse(o=>{
              const p=o.geometry?.attributes?.position
              if(p)for(let i=0;i<p.count;i++){
                const v=[p.getX(i),p.getY(i),p.getZ(i)]
                count++
                if(!v.every(Number.isFinite)){bad++;continue}
                for(let k=0;k<3;k++){min[k]=Math.min(min[k],v[k]);max[k]=Math.max(max[k],v[k])}
              }
              o.geometry?.dispose()
            })
            const ground=b.p.map(([x,z])=>world.height(x,z))
            rows.push({id,lod,text,count,bad,min,max,ground:[Math.min(...ground),Math.max(...ground)]})
          }finally{Face.prototype.text=original}
        }
      }
      return {rows,names}
    }`
  const bundle=await build({stdin:{contents:source,resolveDir:process.cwd()},bundle:true,write:false,
    format:'esm',platform:'node',loader:{'.webp':'empty','.jpg':'empty','.png':'empty'}})
  const {sample}=await import('data:text/javascript;base64,'+Buffer.from(bundle.outputFiles[0].contents).toString('base64'))
  const ids=[242350182,...halls.map(h=>h[0]),60905957,60905952]
  const {rows,names}=sample(JSON.parse(readFileSync('data/city.json','utf8')),ids)
  for(const r of rows){
    const b=building(r.id),xs=b.p.map(q=>q[0]),zs=b.p.map(q=>q[1])
    const style=buildingStyle(b),height=style.levels*style.rise
    assert.ok(r.count>100&&r.bad===0,`${r.id} lod ${r.lod}: ${r.count} vertices, ${r.bad} invalid`)
    // Canopies, steps and the portico project a few metres; nothing floats away.
    assert.ok(r.min[0]>Math.min(...xs)-16&&r.max[0]<Math.max(...xs)+16,`${r.id} x`)
    assert.ok(r.min[2]>Math.min(...zs)-16&&r.max[2]<Math.max(...zs)+16,`${r.id} z`)
    assert.ok(r.min[1]<r.ground[0]+.5,`${r.id} lod ${r.lod} reaches the ground`)
    assert.ok(r.max[1]<r.ground[1]+height+7,`${r.id} lod ${r.lod} height`)
    for(const t of r.text)assert.ok(!later.test(t),`${r.id}: ${t}`)
  }
  const near=(id:number)=>rows.find(r=>r.id===id&&r.lod===0)!.text
  assert.ok(near(242350182).includes('ТЕХНІЧНИЙ УНІВЕРСИТЕТ'))
  assert.ok(near(60905921).includes('ЗНТУ корпус №3'))
  assert.ok(near(60905957).includes('ГУРТОЖИТОК №2')&&near(60905952).includes('ГУРТОЖИТОК №4'))
  // No archetype plaque or fascia anywhere in the quarter names the later university.
  const inQuarter=new Set(buildings.filter(b=>{const [x,z]=centre(b);return x>quarter[0]&&x<quarter[2]&&z>quarter[1]&&z<quarter[3]}).map(b=>b.id))
  const plates=names.filter(([id]:[number,string])=>inQuarter.has(id))
  assert.ok(plates.length>=3)
  for(const [id,t] of plates)assert.ok(!later.test(t),`${id}: ${t}`)
})
