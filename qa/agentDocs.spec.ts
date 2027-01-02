import assert from 'node:assert/strict'
import {execFileSync} from 'node:child_process'
import {existsSync,globSync,readdirSync,readFileSync,realpathSync} from 'node:fs'
import {dirname,resolve} from 'node:path'
import {test} from 'node:test'

// Agents act on these files without a human reading along, so a dead link or a
// renamed command sends them guessing.
const root=resolve(import.meta.dirname,'..')
const read=(file:string)=>readFileSync(resolve(root,file),'utf8')
const skills=readdirSync(resolve(root,'skills'))
const guides=['README.md','CONTRIBUTING.md','AGENTS.md','CLAUDE.md','docs/README.md','docs/source-map.md','docs/checks.md','docs/deploy.md','docs/changelog.md','docs/realism.md','docs/guard.md',
  ...globSync('skills/**/*.md',{cwd:root}),...globSync('.vs/verify-map/**/*.md',{cwd:root})]
const prose=(text:string)=>text.replace(/^```[\s\S]*?^```/gm,'').replace(/`[^`\n]*`/g,'')
// Angle brackets hold a URL that itself contains parentheses.
const links=(text:string)=>[...prose(text).matchAll(/\]\((?:<([^>\n]+)>|([^)\s]+))\)/g)].map(m=>m[1]??m[2])
// GitHub heading anchors: lower case, punctuation dropped, spaces to hyphens.
const anchors=(text:string)=>new Set([...text.matchAll(/^#+ (.+)$/gm)]
  .map(m=>m[1].toLowerCase().replace(/[^\p{L}\p{N}\s_-]/gu,'').trim().replace(/\s/g,'-')))

const deadLinks=(files:string[])=>files.flatMap(file=>links(read(file)).filter(link=>!/^[a-z]+:|^\/zp\//.test(link)).flatMap(link=>{
  const [path,hash]=link.split('#')
  const target=path?resolve(root,dirname(file),decodeURI(path)):resolve(root,file)
  if(!existsSync(target))return [`${file} -> ${link}`]
  if(hash&&target.endsWith('.md')&&!anchors(readFileSync(target,'utf8')).has(decodeURI(hash)))return [`${file} -> ${link} (no heading)`]
  return []
}))

const duplicates=(list:string[])=>list.filter((item,i)=>list.indexOf(item)!==i)

test('links in agent guides and every document resolve',()=>{
  assert.deepEqual(deadLinks([...new Set([...guides,...globSync('docs/**/*.md',{cwd:root}),...globSync('adr/*.md',{cwd:root})])]),[])
})

test('every document is indexed once',()=>{
  const listed=[...read('docs/README.md').matchAll(/^- \[.*\]\(([\w.-]+\.md)\)$/gm)].map(m=>m[1])
  const files=readdirSync(resolve(root,'docs')).filter(file=>file.endsWith('.md')&&file!=='README.md')
  assert.deepEqual(files.filter(file=>!listed.includes(file)),[],'add one line to docs/README.md for each new document')
  assert.deepEqual(duplicates(listed),[],'listed twice')
})

test('the source map names real files and covers the root',()=>{
  const map=read('docs/source-map.md')
  // Build output and local photos are absent from a fresh checkout.
  const absent=new Set(['dist/','references/','.wix/','dist/Zaporizhzhia.html'])
  const names=[...map.matchAll(/`([^`\n]+)`/g)].map(m=>m[1])
  const paths=names.filter(name=>/^[\w.*/-]+$/.test(name)&&/[/.]/.test(name)&&!absent.has(name))
  // A bare `*Plan.ts` describes names inside src/.
  assert.deepEqual(paths.filter(path=>!globSync(path.startsWith('*')?`src/${path}`:path,{cwd:root}).length),[],'renamed or removed')
  const tracked=execFileSync('git',['ls-files'],{cwd:root,encoding:'utf8',maxBuffer:1<<26}).trim().split('\n')
  const folders=new Set(tracked.filter(file=>file.includes('/')).map(file=>`${file.split('/')[0]}/`))
  // Links to skills/, and the folders the map describes in their own sections.
  for(const folder of ['.claude/','.agents/','src/','data/','qa/'])folders.delete(folder)
  const scripts=tracked.filter(file=>/^[^/]+\.mjs$/.test(file))
  assert.deepEqual([...scripts,...folders].filter(name=>!names.includes(name)),[],'describe it in docs/source-map.md')
})

test('commands named in agent guides exist',()=>{
  const scripts=new Set(Object.keys(JSON.parse(read('package.json')).scripts))
  // preview runs in the site repository, not here.
  const builtin=new Set(['exec','install','preview'])
  const missing=guides.flatMap(file=>{
    const text=read(file)
    return [
      ...[...text.matchAll(/\bpnpm (?:run )?([a-zA-Z][\w:]*)/g)].map(m=>m[1]).filter(name=>!scripts.has(name)&&!builtin.has(name)).map(name=>`${file}: pnpm ${name}`),
      ...[...text.matchAll(/\bnode ((?:qa|skills|data)\/[\w./-]+\.(?:mjs|ts))/g)].map(m=>m[1]).filter(path=>!existsSync(resolve(root,path))).map(path=>`${file}: node ${path}`),
    ]
  })
  assert.deepEqual(missing,[])
})

test('Claude Code and Codex both discover every repository skill',()=>{
  for(const folder of ['.claude/skills','.agents/skills'])
    assert.equal(realpathSync(resolve(root,folder)),realpathSync(resolve(root,'skills')),`${folder} must link to skills/`)
  const agents=read('AGENTS.md')
  for(const name of skills){
    const head=read(`skills/${name}/SKILL.md`).match(/^---\n([\s\S]*?)\n---\n/)?.[1]??''
    assert.equal(head.match(/^name: (.+)$/m)?.[1],name)
    assert.match(head,/^description: \S/m,`${name} needs a description`)
    assert.ok(agents.includes(`skills/${name}/SKILL.md`),`AGENTS.md does not list ${name}`)
  }
})

test('every place note is indexed once',()=>{
  const index=read('docs/places/README.md')
  const listed=[...index.matchAll(/^- \[.*\]\(([\w.-]+\.md)\)/gm)].map(m=>m[1])
  const notes=readdirSync(resolve(root,'docs/places')).filter(file=>file.endsWith('.md')&&file!=='README.md')
  assert.deepEqual(notes.filter(file=>!listed.includes(file)),[],'add one line for each new note')
  assert.deepEqual(duplicates(listed),[],'listed twice')
})
