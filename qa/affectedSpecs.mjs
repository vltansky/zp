import {execFileSync,spawnSync} from 'node:child_process'
import {createHash} from 'node:crypto'
import {existsSync,globSync,mkdirSync,readFileSync,renameSync} from 'node:fs'
import {basename,join,resolve} from 'node:path'

const graphRoot=resolve(import.meta.dirname,'..')
const graphSrc=join(graphRoot,'qa/graph/main.go')
const graphCache=join(graphRoot,'node_modules/.cache')
let graphBinCache
function ensureGraphBinary(){
  if(process.env.ZP_GRAPH_ESBUILD==='1'||!existsSync(graphSrc))return null
  if(graphBinCache!==undefined)return graphBinCache
  const hash=createHash('sha256').update(readFileSync(graphSrc)).digest('hex').slice(0,16)
  const bin=join(graphCache,`zp-graph-${hash}${process.platform==='win32'?'.exe':''}`)
  if(existsSync(bin))return graphBinCache=bin
  mkdirSync(graphCache,{recursive:true})
  const tmp=bin+'.'+process.pid+'.tmp'
  const built=spawnSync('go',['build','-o',tmp,graphSrc],{stdio:'ignore'})
  if(built.status===0&&existsSync(tmp)){
    try{renameSync(tmp,bin)}catch{}
    if(existsSync(bin))return graphBinCache=bin
  }
  return graphBinCache=null
}

export function changedFiles(base){
  const git=(...args)=>execFileSync('git',args,{encoding:'utf8'}).trimEnd()
  const fork=git('merge-base',base,'HEAD')
  // Keep both sides of renames. A removed import is invisible in today's graph.
  return [...new Set([...git('diff','--no-renames','--name-only','-z',fork).split('\0'),
    ...git('ls-files','--others','--exclude-standard','-z').split('\0')].filter(Boolean))]
}

async function imports(specs){
  const bin=ensureGraphBinary()
  if(bin){
    try{
      const raw=execFileSync(bin,['qa/gapAudit.bench.ts','qa/coverageRuntime.ts'],{cwd:graphRoot,encoding:'utf8',maxBuffer:1<<26})
      return JSON.parse(raw)
    }catch{}
  }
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

// Changing how specs are chosen, grouped or run can hide a failure in any of them.
const runner=/^qa\/(?:specs|affectedSpecs|passes|quietReport|specGroups|sourceHooks|fastMath|\w+\.suite)\.mjs$/

// Direct readers of a qa file that the import graph cannot see: child
// processes, readFileSync paths, and JSON lists opened by a computed name.
function mentions(path,texts){
  const name=basename(path),stem=name.replace(/\.json$/,'')
  const quoted=name===stem?[]:[`'${stem}'`,`"${stem}"`,'`'+stem+'`']
  const word=new RegExp('(?<![\\w-])'+name.replaceAll('.','\\.')+'(?!\\w)')
  return [...texts].filter(([file,text])=>file!==path&&(word.test(text)||quoted.some(q=>text.includes(q)))).map(([file])=>file)
}

// One scan serves several selections in the same run.
export function importGraph(){
  let scan
  return specs=>scan??=imports(specs)
}

export async function scanImports(specs=[]){
  return imports(specs)
}

// Specs in order of import steps from the changed files, so a likely failure shows first.
export async function nearest(specs,changed,graph){
  const inputs=await graph(specs).catch(()=>({})),parents=new Map()
  for(const [file,input] of Object.entries(inputs))for(const dep of input.imports)if(!dep.external){
    if(!parents.has(dep.path))parents.set(dep.path,[])
    parents.get(dep.path).push(file)
  }
  const named=changed.map(path=>'qa/'+basename(path).replace(/\.\w+$/,'')+'.spec.ts')
  // A set is walked in insertion order, which makes this breadth first.
  const reached=new Set([...changed,...named])
  for(const file of reached)for(const parent of parents.get(file)??[])reached.add(parent)
  const known=new Set(specs)
  return [...reached].filter(file=>known.has(file))
}

export async function selectSpecs(specs,changed,graph=imports){
  const full=reason=>({files:specs,bench:true,reason})
  const selected=new Set()
  const source=[],helpers=[]
  for(const path of changed){
    if(specs.includes(path))selected.add(path)
    else if(/^(docs\/|skills\/|adr\/|\.vs\/verify-map\/|(?:AGENTS|CLAUDE|README)\.md$)/.test(path)){
      selected.add('qa/agentDocs.spec.ts')
    }else if(path.startsWith('changes/')){
      for(const name of ['changelog','changelogPolicy','noRussianContent'])selected.add('qa/'+name+'.spec.ts')
    }else if(/^src\/.*\.ts$/.test(path)&&!path.endsWith('.d.ts')&&existsSync(path))source.push(path)
    else if(/^qa\/[\w-]+\.(?:ts|mjs|json)$/.test(path)&&!runner.test(path)&&existsSync(path))helpers.push(path)
    else return full(path)
  }
  let bench=source.length>0
  if(source.length||helpers.length){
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
    const texts=helpers.length?new Map(globSync('qa/*.{ts,mjs}').map(f=>[f,readFileSync(f,'utf8')])):new Map()
    const {scripts={}}=helpers.length?JSON.parse(readFileSync('qa/scripts.json','utf8')):{}
    for(const path of helpers){
      const affected=new Set([path])
      for(const file of affected){
        for(const parent of parents.get(file)??[])affected.add(parent)
        // Only qa files are followed by name: a src name is often a plain word.
        if(file.startsWith('qa/'))for(const reader of mentions(file,texts))affected.add(reader)
      }
      // Chrome scripts and camera lists are used by hand or by pnpm qa, so no
      // spec needs to know them. Any other file without a reader is a surprise.
      const byHand=basename(path,'.mjs') in scripts||/Views\.json$/.test(path)
      if(affected.size===1&&!byHand)return full('unmapped qa file: '+path)
      for(const file of specs)if(affected.has(file))selected.add(file)
      bench||=affected.has('qa/gapAudit.bench.ts')
    }
  }
  const files=specs.filter(file=>selected.has(file))
  if(changed.length&&!files.length)return full('no mapped checks')
  return {files,bench}
}
