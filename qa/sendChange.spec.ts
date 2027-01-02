import {test} from 'node:test'
import assert from 'node:assert/strict'
import {execFile,execFileSync} from 'node:child_process'
import {cpSync,mkdirSync,mkdtempSync,rmSync,writeFileSync} from 'node:fs'
import {createServer} from 'node:http'
import {tmpdir} from 'node:os'
import {join} from 'node:path'

// On 1 January 2027 a finished change stayed in ChatGPT: git clone had failed, and the ZIP from GitHub has no history.
test('a change made in an unpacked GitHub ZIP is sent without git history',async()=>{
  const root=mkdtempSync(join(tmpdir(),'zp-send-')),source=join(root,'source'),work=join(root,'work','zp-main'),got:{path:string,body:any}[]=[]
  const git=(cwd:string,...args:string[])=>execFileSync('git',['-c','user.name=zp','-c','user.email=zp@localhost','-c','commit.gpgsign=false',...args],{cwd,encoding:'utf8',stdio:['ignore','pipe','ignore']}).trim()
  const server=createServer((request,reply)=>{
    let text='';request.on('data',d=>{text+=d}).on('end',()=>{got.push({path:request.url!,body:JSON.parse(text)});reply.setHeader('content-type','application/json');reply.end('{"ok":true,"message":"Received."}')})
  })
  await new Promise<void>(done=>{server.listen(0,'127.0.0.1',done)})
  const to=`http://127.0.0.1:${(server.address() as {port:number}).port}`
  const run=(...args:string[])=>new Promise<string>(done=>{execFile('node',['tools/sendChange.mjs','--to',to,'--code','0'.repeat(32),...args],{cwd:work,encoding:'utf8'},(_,out,error)=>{done(out+error)})})
  try{
    for(const path of ['tools/sendChange.mjs','relay/playerChangeRules.js'])cpSync(path,join(source,path))
    mkdirSync(join(source,'src/places'),{recursive:true})
    writeFileSync(join(source,'src/places/old.ts'),'export const a=1\n')
    writeFileSync(join(source,'package.json'),'{"type":"module"}\n')
    // Like the real archive, exclude the test runner's inherited Node cache.
    writeFileSync(join(source,'.gitignore'),'dist\nnode_modules/\n')
    git(source,'init','-q');git(source,'add','-A');git(source,'commit','-qm','main')
    const commit=git(source,'rev-parse','HEAD')
    git(source,'archive','--format=zip','--prefix=zp-main/','-o',join(root,'main.zip'),'HEAD')
    mkdirSync(join(root,'work'));git(source,'archive','--format=tar','--prefix=zp-main/','-o',join(root,'main.tar'),'HEAD')
    execFileSync('tar',['-xf',join(root,'main.tar'),'-C',join(root,'work')])
    const entry='changes/2027-01-01-2af74f10-241b-4e78-ba5b-96e99eb6d6c2.md'
    for(const dir of ['changes','dist'])mkdirSync(join(work,dir))
    writeFileSync(join(work,'src/places/old.ts'),'export const a=2\n');writeFileSync(join(work,entry),'- Лавка.\n');writeFileSync(join(work,'dist/x.js'),'x')
    writeFileSync(join(root,'about.txt'),'A bench.')
    const send=()=>run('--title','Bench','--about','../../about.txt')
    assert.match(await send(),/Received/)
    assert.equal(got[0].body.base,commit)
    assert.deepEqual(got[0].body.files.map((f:{path:string})=>f.path).sort(),[entry,'src/places/old.ts'])
    // The local commit that the checks need does not stand for the real one, also when it was made too late.
    git(work,'init','-q');git(work,'add','-A');git(work,'commit','-qm','base');git(work,'update-ref','refs/remotes/origin/main','HEAD')
    assert.match(await send(),/Received/)
    assert.deepEqual(got[1].body,got[0].body)
    assert.match(await run('--step','stuck','--note','x'),/unfinished code is kept/)
    assert.equal(got[3].body.base,commit)
    rmSync(join(root,'main.zip'))
    assert.match(await send(),/Not sent.*--zip/)
  }finally{server.close();rmSync(root,{recursive:true,force:true})}
})
