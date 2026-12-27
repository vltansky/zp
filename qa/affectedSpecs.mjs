import {execFileSync} from 'node:child_process'
import {existsSync,globSync,readFileSync} from 'node:fs'
import {basename} from 'node:path'

export function changedFiles(base){
  const git=(...args)=>execFileSync('git',args,{encoding:'utf8'}).trimEnd()
  const fork=git('merge-base',base,'HEAD')
  // Keep both sides of renames. A removed import is invisible in today's graph.
  return [...new Set([...git('diff','--no-renames','--name-only','-z',fork).split('\0'),
    ...git('ls-files','--others','--exclude-standard','-z').split('\0')].filter(Boolean))]
}

async function imports(specs){
  const {build}=await import('esbuild')
  // Include modules reached only from embedded source snippets. No bundles
  // are executed or written. The worker entry is also scanned on its own.
  const sources=globSync('src/**/*.ts').filter(f=>!f.endsWith('.d.ts'))
  const {metafile}=await build({entryPoints:[...specs,...sources,'qa/gapAudit.bench.ts','qa/coverageRuntime.ts'],
    bundle:true,splitting:true,write:false,metafile:true,treeShaking:false,outdir:'dist/spec-graph',
    platform:'node',format:'esm',packages:'external',external:['*?worker','*?worker&inline'],
    loader:Object.fromEntries(['png','jpg','webp','svg','glb','hdr','mp3','woff2','css'].map(ext=>['.'+ext,'empty'])),
    logLevel:'silent'})
  return metafile.inputs
}

export async function selectSpecs(specs,changed,graph=imports){
  const full=reason=>({files:specs,bench:true,reason})
  const selected=new Set()
  const source=[]
  for(const path of changed){
    if(specs.includes(path))selected.add(path)
    else if(/^(docs\/|skills\/|adr\/|\.vs\/verify-map\/|(?:AGENTS|CLAUDE|README)\.md$)/.test(path)){
      selected.add('qa/agentDocs.spec.ts')
    }else if(path.startsWith('changes/')){
      for(const name of ['changelog','changelogPolicy','noRussianContent'])selected.add('qa/'+name+'.spec.ts')
    }else if(/^src\/.*\.ts$/.test(path)&&!path.endsWith('.d.ts')&&existsSync(path))source.push(path)
    else return full(path)
  }
  if(source.length){
    let inputs
    try{inputs=await graph(specs)}catch(error){return full('dependency scan failed: '+error.message)}
    const parents=new Map()
    function edge(child,parent){
      if(!parents.has(child))parents.set(child,new Set())
      parents.get(child).add(parent)
    }
    for(const [file,input] of Object.entries(inputs)){
      for(const dep of input.imports)if(!dep.external)edge(dep.path,file)
      if(!/^qa\/.*\.(?:ts|mjs|js)$/.test(file))continue
      const text=readFileSync(file,'utf8')
      // Tests also inspect source text, build inline modules and scan directories.
      for(const [path] of text.matchAll(/(?:src|qa)\/[\w./-]+\.ts\b/g))edge(path,file)
      if(/\b(?:globSync|readdirSync|readdir)\b/.test(text)&&specs.includes(file))selected.add(file)
    }
    for(const path of source){
      const affected=new Set([path])
      for(const file of affected)for(const parent of parents.get(file)??[])affected.add(parent)
      const matches=specs.filter(f=>affected.has(f)||basename(f)===basename(path,'.ts')+'.spec.ts')
      if(!matches.length)return full('unmapped source: '+path)
      for(const file of matches)selected.add(file)
    }
  }
  const files=specs.filter(file=>selected.has(file))
  if(changed.length&&!files.length)return full('no mapped checks')
  return {files,bench:source.length>0}
}
