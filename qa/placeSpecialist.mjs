// Regroup the same accepted geographic packets by problem, without editing them.
import assert from 'node:assert/strict'
import {mkdirSync,readFileSync,realpathSync,writeFileSync} from 'node:fs'
import {dirname,join,sep} from 'node:path'
import {parseArgs} from 'node:util'
import sharp from 'sharp'
import {checkEvidenceFile} from './placeStreet.mjs'
import {fileHash} from './placeBuild.mjs'

const read=file=>JSON.parse(readFileSync(file,'utf8'))
export function groupRows(items){
  const seen=new Set(),groups={equipment:[],wings:[],finish:[]}
  for(const item of items){
    assert(Number.isSafeInteger(item.way)&&!seen.has(item.way),'Overlapping or invalid way '+item.way)
    seen.add(item.way)
    const topic=item.parts?.length||item.sides.length>4?'wings':item.segments?.length?'equipment':'finish'
    groups[topic].push(item)
  }
  return groups
}

export async function specialist(args){
  const {values:{out},positionals}=parseArgs({args,allowPositionals:true,options:{out:{type:'string'}}})
  assert(out&&positionals.length>=2,'place specialist <task> <task> ... --out <new external directory>')
  const items=[]
  for(const dir of positionals){
    const hand=read(join(dir,'handoff.json')),task=read(join(dir,'task.json'))
    assert(hand.result==='verified'&&!hand.dirty&&hand.dir===realpathSync(dir),'Need verified, committed tasks')
    checkEvidenceFile(task.evidence,task.evidenceHash)
    const index=read(task.evidence),results=read(join(hand.after,'results.json'))
    assert.equal(index.kind,'wayback-roofs')
    assert.deepEqual(index.items.map(item=>item.way),hand.ways)
    for(const item of index.items){
      const images=results.rows.filter(r=>r.id.startsWith('h'+item.way+'-')).map(r=>{
        assert.match(r.id,/^[a-z0-9_-]+$/i)
        const file=join(hand.after,r.id+'.png')
        assert.equal(fileHash(file),r.sha256)
        return file
      })
      assert(images.length>=2,'Need two views for '+item.way)
      items.push({...item,images,ref:join(dirname(task.evidence),item.way+'.png'),head:hand.head})
    }
  }
  const groups=groupRows(items)
  mkdirSync(out)
  assert(!realpathSync(out).startsWith(realpathSync('.')+sep),'Keep reference sheets external')
  for(const [topic,rows] of Object.entries(groups)){
    if(!rows.length)continue
    const lines=[]
    for(let i=0;i<rows.length;i+=8){
      const page=rows.slice(i,i+8),layers=[],sheet=topic+'-'+(1+i/8)+'.jpg'
      for(const [n,{way,images,ref,head}] of page.entries()){
        const top=n*180
        for(const [j,file] of [ref,...images.slice(0,2)].entries()){
          const input=await sharp(file).resize(310,156,{fit:'contain'}).png().toBuffer()
          layers.push({left:j*310,top:top+23,input})
        }
        const key=topic+'-'+(i+n+1)
        layers.push({left:0,top,input:Buffer.from('<svg width="310" height="22"><text x="4" y="16" fill="white">'+key+'</text></svg>')})
        lines.push(JSON.stringify({key,sheet,way,head,images,ref}))
      }
      await sharp({create:{width:930,height:page.length*180,channels:3,background:'#152930'}})
        .composite(layers).jpeg({quality:90}).toFile(join(out,sheet))
    }
    writeFileSync(join(out,topic+'.jsonl'),lines.join('\n')+'\n')
    console.log(topic,rows.length)
  }
}
