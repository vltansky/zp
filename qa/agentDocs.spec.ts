import assert from 'node:assert/strict'
import {existsSync,globSync,readdirSync,readFileSync,realpathSync} from 'node:fs'
import {dirname,resolve} from 'node:path'
import {test} from 'node:test'

// Agents act on these files without a human reading along, so a dead link or a
// renamed command sends them guessing.
const root=resolve(import.meta.dirname,'..')
const read=(file:string)=>readFileSync(resolve(root,file),'utf8')
const skills=readdirSync(resolve(root,'skills'))
const guides=['AGENTS.md','CLAUDE.md','docs/changelog.md','docs/realism.md','docs/guard.md',
  ...globSync('skills/**/*.md',{cwd:root}),...globSync('.vs/verify-map/**/*.md',{cwd:root})]
const prose=(text:string)=>text.replace(/^```[\s\S]*?^```/gm,'').replace(/`[^`\n]*`/g,'')
const links=(text:string)=>[...prose(text).matchAll(/\]\(([^)\s]+)\)/g)].map(m=>m[1])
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

test('links in agent guides and the place index resolve',()=>{
  assert.deepEqual(deadLinks([...guides,'docs/places/README.md']),[])
})

test('commands named in agent guides exist',()=>{
  const scripts=new Set(Object.keys(JSON.parse(read('package.json')).scripts))
  // preview runs in the site repository, not here.
  const builtin=new Set(['exec','install','preview'])
  const missing=[...guides,'README.md'].flatMap(file=>{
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
  assert.deepEqual(listed.filter((file,i)=>listed.indexOf(file)!==i),[],'listed twice')
})
