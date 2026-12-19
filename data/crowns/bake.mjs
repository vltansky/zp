// Bakes the local species crowns into assets/. Run from the game root:
//   node data/crowns/bake.mjs [outDir=assets]
// Writes <id>_diffuse.png and <id>_normal.png (512 × 512) and the four-band
// crown outline for src/crownGeometry.ts to data/crowns/bands.json.
import {build} from 'esbuild'
import {execFileSync} from 'node:child_process'
import {mkdtemp,writeFile,rm} from 'node:fs/promises'
import {tmpdir} from 'node:os'
import {join,resolve,dirname} from 'node:path'
import {fileURLToPath} from 'node:url'
import {launch} from '../../qa/harness.mjs'

// Bands at the crown base, 30%, 62% and the tip. Each half width covers
// alpha > 71 in both neighbouring strips, so the linear trapezoids between
// bands enclose every opaque texel, plus .012 for filtering.
export function bands(id,rows){
  const lit=rows.filter(r=>r[1]+r[2]>0)
  const top=Math.max(...lit.map(r=>r[0]))
  const bottom=Math.min(...rows.filter(r=>r[1]+r[2]>(id==='poplar'?.035:.09)).map(r=>r[0]))
  const at=[0,.3,.62,1].map(t=>bottom+(top-bottom)*t)
  const extent=(a,b)=>{
    const strip=rows.filter(r=>r[0]>=a-1e-9&&r[0]<=b+1e-9)
    return [Math.max(...strip.map(r=>r[1])),Math.max(...strip.map(r=>r[2]))]
  }
  const round=v=>Math.round(v*100)/100
  return at.map((v,k)=>{
    if(k===3){const e=Math.min(.5,Math.max(...extent(at[2]+(top-at[2])*.8,top))+.012);return [Math.round(v*1000)/1000,round(e),round(e)]}
    const parts=[k>0&&extent(at[k-1],v),extent(v,at[k+1])].filter(Boolean)
    return [Math.round(v*1000)/1000,...[0,1].map(side=>round(Math.min(.5,Math.max(...parts.map(p=>p[side]))+.012)))]
  })
}

const here=dirname(fileURLToPath(import.meta.url))
const out=resolve(process.argv[2]??join(here,'../../assets'))
const bundle=await build({entryPoints:[join(here,'page.mjs')],bundle:true,write:false,format:'iife',target:'es2022',logLevel:'error'})
const browser=await launch({args:['--use-angle=swiftshader']})
const temp=await mkdtemp(join(tmpdir(),'crowns-'))
try{
  const page=await browser.newPage({viewport:{width:600,height:600}})
  const errors=[]
  page.on('pageerror',e=>errors.push(e.message))
  page.on('console',m=>{if(m.type()==='error')errors.push(m.text())})
  await page.setContent('<!doctype html><body style="margin:0;background:#888"></body>')
  await page.addScriptTag({content:bundle.outputFiles[0].text})
  const results=await page.evaluate(()=>window.bake(),undefined,{timeout:600_000})
  if(errors.length)throw Error(errors.join('\n'))
  const outlines={}
  for(const r of results){
    for(const kind of ['diffuse','normal']){
      const raw=join(temp,`${r.id}_${kind}.rgba`)
      await writeFile(raw,Buffer.from(r[kind],'base64'))
      execFileSync('python3',['-I','-c',
        'import sys;from PIL import Image;Image.frombytes("RGBA",(512,512),open(sys.argv[1],"rb").read()).save(sys.argv[2],optimize=True)',
        raw,join(out,`${r.id}_${kind}.png`)])
    }
    outlines[r.id]=bands(r.id,r.hull)
    console.log(r.id,'frame',r.frame.toFixed(1),'box',JSON.stringify(r.box.map(p=>p.map(v=>Math.round(v)))))
  }
  await writeFile(join(here,'bands.json'),JSON.stringify(outlines,null,1)+'\n')
}finally{
  await browser.close()
  await rm(temp,{recursive:true,force:true})
}
