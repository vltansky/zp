import {chromium} from 'playwright'
import assert from 'node:assert/strict'
import {mkdir,readFile,writeFile} from 'node:fs/promises'

const out=process.argv[2]??'dist/plates'
const records=JSON.parse(await readFile('data/plates.json','utf8'))
const candidates=new Map(records.map(row=>[row[0],row]))
assert.equal(candidates.size,records.length)
const browser=await chromium.launch({channel:'chrome',args:['--enable-unsafe-swiftshader']})
try{
  const errors=[]
  const page=await browser.newPage({viewport:{width:840,height:560}})
  page.on('pageerror',e=>errors.push(e.message))
  page.on('console',m=>{if(m.type()==='error')errors.push(m.text().slice(0,240))})
  await page.goto(new URL('../dist/Zaporizhzhia.html?qa&reference',import.meta.url).href)
  await page.waitForFunction(()=>window.sim?.stats.frames>4)
  // Stream one near page at a time so checking every address does not
  // leave all of the city's meshes resident in GPU memory.
  const report=await page.evaluate(ids=>{
    const {district,world,renderer}=sim
    const wanted=new Set(ids),plates=[]
    let cells=0
    for(const [key,cell] of world.cells){
      if(!cell.buildings.some(b=>wanted.has(b.id)))continue
      const {i,j}=cell
      district.update((i+.5)*128,(j+.5)*128,0,0)
      district.queue=[{i,j,lod:0,priority:0}]
      district.load(Infinity)
      const tile=district.pages.get(key)
      cells++
      for(const p of tile.group.children[1].userData.plates){
        const {x,z,nx,nz}=p
        const first=world.wall(x+nx*.72,z+nz*.72,.19)
        plates.push({...p,grade:world.height(x,z),blocked:!!first})
      }
    }
    return {cells,plates,lost:renderer.getContext().isContextLost()}
  },[...candidates.keys()])
  await mkdir(out,{recursive:true})
  await writeFile(out+'/survey.json',JSON.stringify(report))
  const {plates}=report
  const modern=plates.filter(p=>p.style)
  console.log({cells:report.cells,plates:plates.length,modern:modern.length,obstructed:plates.filter(p=>p.blocked).length})
  assert(!plates.some(p=>p.blocked))
  assert(!report.lost)
  assert.equal(new Set(plates.map(p=>p.id)).size,plates.length)
  for(const p of plates){
    const row=candidates.get(p.id)
    assert.equal(p.n,row[1].toUpperCase())
    assert.equal(p.style,row[4])
    assert(p.y-p.grade-p.h/2>=1.499&&p.y-p.grade+p.h/2<3.951)
  }
  const six=plates.find(p=>p.id===138150860),post=plates.find(p=>p.id===112577435)
  assert(six&&six.n==='6'&&six.x>26.5&&six.x<26.8)
  assert(post&&post.n==='186'&&post.style==='voz-sob'&&post.x>1547&&post.x<1548)
  assert.deepEqual(errors,[])
}finally{await browser.close()}
