// Compare surveyed crown peaks to rendered collision centres at the same
// stops. Clusters and branches make these inspection leads, never a tree count.
import {readFileSync,writeFileSync} from 'node:fs'
import assert from 'node:assert/strict'
import {decodeCrowns} from '../src/treeSurvey.ts'
import {patches} from '../src/woodland.ts'

const [poses,file,out]=process.argv.slice(2)
assert.ok(out,'Pass route poses, canopyAudit report and destination JSON')
const read=path=>JSON.parse(readFileSync(path,'utf8'))
const audit=read(file)
assert.equal(audit.lost,false)
const pages=new Set(audit.keys)
const index=rows=>new Map(rows.map(([i,j,s])=>[i*65536+j,s]))
const tops=index(read('data/trees.json').pages)
const groups=index(read('data/woodland.json'))
const results=read(poses).map(({id,name,x,z})=>{
  const peaks=[],samples=[]
  // The 5 m halo includes supporting stems across the 32 m survey edge.
  const trunks=audit.trunks.filter(([u,v])=>Math.hypot(u-x,v-z)<=37)
  for(let i=Math.floor((x-37)/128);i<=Math.floor((x+37)/128);i++)
    for(let j=Math.floor((z-37)/128);j<=Math.floor((z+37)/128);j++){
      const key=i*65536+j
      assert.ok(pages.has(key),'Missing camera coverage at '+id)
      for(const [u,v,h] of decodeCrowns(i,j,tops.get(key)??'')){
        if(h>=7&&Math.hypot(u-x,v-z)<=32)peaks.push([u,v,h])
      }
      for(const [u,v,h] of patches(i,j,groups.get(key)??'')){
        if(h>=7&&Math.hypot(u-x,v-z)<=32)samples.push([u,v,h])
      }
    }
  const unmatched=([u,v])=>!trunks.some(([a,b])=>Math.hypot(a-u,b-v)<=5)
  return {id,name,x,z,rendered:trunks.filter(([u,v])=>Math.hypot(u-x,v-z)<=32).length,
    peaks:peaks.length,unmatched:peaks.filter(unmatched),cells:samples.length,unsupported:samples.filter(unmatched)}
})
// Stable camera order breaks ties so a repeated sweep yields the same list.
results.sort((a,b)=>b.unmatched.length-a.unmatched.length||b.unsupported.length-a.unsupported.length)
writeFileSync(out,JSON.stringify(results,null,2))
for(const r of results)console.log(r.name??r.id,r.rendered,r.unmatched.length+'/'+r.peaks,r.unsupported.length+'/'+r.cells)
