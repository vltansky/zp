import assert from 'node:assert/strict'
import {globSync,readFileSync} from 'node:fs'
import {matchesGlob} from 'node:path'
import test from 'node:test'
import {build} from 'esbuild'

const workflow=readFileSync('.github/workflows/site.yml','utf8')
const push=workflow.split('\n  push:')[1].split('\n  pull_request:')[0]
const paths=[...push.matchAll(/^      - '([^']+)'$/gm)].map(m=>m[1])

// GitHub applies paths in order. The last matching pattern wins for each file.
function publishes(file:string){
  const rule=paths.findLast(pattern=>pattern==='**'||matchesGlob(file,pattern.replace(/^!/,'')))
  return !!rule&&!rule.startsWith('!')
}

test('development-only pushes skip the site, mixed pushes publish',()=>{
  const internal=['AGENTS.md','docs/deploy.md','qa/siteDeploy.spec.ts','qa/seen/example.json',
    'skills/zp-reel/reel.mjs','tools/photo-index/build.py','scripts/check.mjs','data/prepare.py',
    'data/crowns/bake.mjs','data/yardTrees.ts']
  for(const file of internal)assert.equal(publishes(file),false,file)
  for(const file of ['src/main.ts','build.mjs','changes/update.md','src/meshopt/LICENSE.md',
    'data/city.json','qa/cameras.json','qa/readCss.mjs','.github/workflows/site.yml']){
    assert.ok([...internal,file].some(publishes),file)
  }
})

test('the site filter includes modules imported by the game and build',async()=>{
  const {metafile}=await build({
    entryPoints:[...globSync('src/**/*.ts').filter(f=>!f.endsWith('.d.ts')),...globSync('*.mjs')],
    platform:'node',format:'esm',packages:'external',bundle:true,splitting:true,write:false,
    metafile:true,outdir:'dist/site-graph',external:['*?worker','*?worker&inline'],
    loader:Object.fromEntries(['png','jpg','webp','svg','glb','hdr','mp3','woff2','css'].map(ext=>['.'+ext,'empty'])),
  })
  const files=Object.keys(metafile.inputs).map(file=>file.split(' with {')[0])
  assert.ok(files.includes('qa/cameras.json')&&files.includes('qa/readCss.mjs'))
  assert.deepEqual(files.filter(file=>!publishes(file)),[])
})
