import {test} from 'node:test'
import assert from 'node:assert/strict'
import {readdirSync,readFileSync} from 'node:fs'
import {DatabaseSync} from 'node:sqlite'
import worker,{Changes,quota} from '../relay/playerChanges.js'
import {checkChange,checkReport,checkUnfinished,limits} from '../relay/playerChangeRules.js'
import {ownHome,comment,publish} from '../relay/playerWorkComment.mjs'
import {assemble} from '../relay/playerWork.mjs'
import {receiptOf} from '../src/myChanges.ts'
import {credited,describe as body,landed,open} from '../relay/openPlayerChanges.mjs'

const base='a'.repeat(40),id='2af74f10-241b-4e78-ba5b-96e99eb6d6c2',entry='changes/2027-01-01-'+id
const files=[{path:'src/places/bench.ts',content:'export const place={}\n'},{path:entry+'.md',content:'- Нова лавка.\n'}]
const change={title:'Лавка біля входу',about:'Added a bench. Source: a photo.',base,files}
const workflow='vltansky/zp/.github/workflows/player-changes.yml@refs/heads/main'

function setup(vars={}){
  const points:{indexes:string[],blobs:string[]}[]=[]
  const kept:{indexes:string[],blobs:string[],doubles:number[]}[]=[]
  const db=new DatabaseSync(':memory:')
  const store=new Changes({storage:{sql:{exec(query:string,...args:unknown[]){const rows=db.prepare(query).all(...(args as never[])).map(r=>({...r}));return {toArray:()=>rows}}}}},{EVENTS:{writeDataPoint:(p:never)=>{points.push(p)}},UNFINISHED:{writeDataPoint:(p:never)=>{kept.push(p)}}})
  const env={OPEN:'on',ORIGINS:'https://www.vltansky.com',AUDIENCE:'zp-player-changes',REPOSITORY_ID:'1500256953',WORKFLOW:workflow,...vars,
    CHANGES:{idFromName:(n:string)=>n,get:()=>({fetch:(url:string,init?:RequestInit)=>store.fetch(new Request(url,init))})}}
  const call=async(method:string,path:string,data?:unknown,headers:Record<string,string>={})=>{
    const reply=await worker.fetch(new Request('https://changes.example'+path,{method,headers,body:data===undefined?undefined:JSON.stringify(data)}),env as never)
    return {status:reply.status,json:await reply.json().catch(()=>null)}
  }
  const code=async(ip='1.1.1.1',data:unknown={request:id,nick:'Козак @1'})=>call('POST','/code',data,{Origin:'https://www.vltansky.com','CF-Connecting-IP':ip})
  const send=(key:string,data:unknown=change)=>call('POST','/change',data,{Authorization:'Bearer '+key})
  return {db,env,call,code,send,points,kept}
}

test('only places, words, notes and changelog files are accepted, and nothing can hide in them',()=>{
  assert.deepEqual(checkChange(change).change,change)
  const refuses=(path:string,content='x')=>assert.ok(checkChange({...change,files:[...files,{path,content}]}).error,path)
  for(const path of ['package.json','.github/workflows/site.yml','src/main.ts','src/places/../main.ts','src/places/a.mjs','/src/places/a.ts','relay/public.js','qa/a.spec.ts','changes/locations.json','changes/x.md','AGENTS.md','src/places/a/b/c/d.ts','src/places/a.ts\n'])refuses(path)
  refuses('src/places/a.ts','if(x\u202e)y()')
  refuses('src/places/a.ts','')
  refuses('src/places/bench.ts')
  refuses('src/places/a.ts','x'.repeat(limits.text+1))
  refuses(entry+'.jpg',btoa('<svg>'))
  assert.ok(checkChange({...change,files:[...files,{path:entry+'.jpg',content:btoa('\xff\xd8\xff\xe0')}]}).change)
  assert.match(checkChange({...change,files:[files[0]]}).error!,/pnpm change/)
  assert.ok(checkChange({...change,base:'main'}).error)
  assert.equal(checkChange({...change,title:'Fixes #1 @vltansky\nx'}).change!.title,'Fixes 1 vltansky x')
})

test('a house file may change, but not the files that start the game or reach the page, the network or storage',()=>{
  const one=(path:string,content:string)=>checkChange({...change,files:[...files,{path,content}]})
  for(const path of ['src/mayak.ts','src/street.ts','src/khortytsia/banks.ts','src/shopBoards.ts'])assert.ok(one(path,readFileSync(path,'utf8')).change,path)
  for(const path of ['src/main.ts','src/control.ts','src/telemetry.ts','src/stream.ts','src/groundWorker.ts','src/playerAccount.ts','src/mayak.js','src/styles/ai.css'])assert.match(one(path,'x').error!,/cannot be changed this way/,path)
  for(const code of ['fetch("/x")','window.open(a)','document.cookie','el.innerHTML=a','localStorage.x','import("https://x")','const a="https://evil.example/a.js"','eval(a)'])assert.match(one('src/mayak.ts',code).error!,/only the maintainers/,code)
  assert.ok(one('src/mayak.ts','// https://www.openstreetmap.org/way/1 and a window in the wall\nexport const windows=3').change)
})

test('routes and stops may change as valid JSON, but no other data',()=>{
  const one=(path:string,content:string)=>checkChange({...change,files:[...files,{path,content}]})
  for(const name of ['tramLines','tramShelters','trolleyLines','trolleybusLines','busLines'])assert.ok(one(`data/${name}.json`,readFileSync(`data/${name}.json`,'utf8')).change,name)
  // Places and translations get the same check, and a comment cannot hide code from it.
  for(const path of ['src/places/bench.ts','src/places/scenery/bench.ts','src/en/bench.ts'])assert.match(one(path.replace('bench','bench2'),"fetch('/x')").error!,/only the maintainers/,path)
  for(const code of ["/*\n// */ fetch('/x')","const a='\\\n// ';fetch('/x')",'const a=`\n// ${fetch(b)}\n`','window.\nopen(a)','// a\u2028fetch(b)'])assert.match(one('src/places/bench2.ts',code).error!,/only the maintainers/,code)
  assert.ok(one('src/en/bench2.ts',"// A worker has its own location. Here\nexport const en={'а':'The starting location.'}\n").change)
  const closed=['src/places','src/en'].flatMap(dir=>readdirSync(dir,{recursive:true}).map(f=>dir+'/'+f).filter(f=>f.endsWith('.ts')))
    .filter(path=>/only the maintainers/.test(one(path,readFileSync(path,'utf8')).error??''))
  assert.deepEqual(closed,['src/places/scenery/facadeVersion.ts'],'ordinary places and translations stay open to players')
  assert.ok(one('src/places/traffic/unwired.ts',readFileSync('src/places/traffic/unwired.ts','utf8')).change)
  assert.match(one('data/tramLines.json','{"lines":[').error!,/not valid JSON/)
  for(const path of ['data/city.json','data/trees.json','data/tram_lines.py','data/makeTram.mjs','data/x/tramLines.json'])assert.match(one(path,'{}').error!,/cannot be changed this way/,path)
})

test('reports are counted for the change, carry no contacts and stop at the limit',async()=>{
  const {call,code,send,points}=setup(),key=(await code()).json.code
  const tell=(data:unknown,who=key)=>call('POST','/progress',data,{Authorization:'Bearer '+who})
  assert.equal((await tell({step:'researched',note:'Two photos.\nAsk me@example.com or +380 50 123 45 67, https://x.example/a'})).status,200)
  assert.equal((await send(key)).status,202)
  assert.equal((await tell({step:'feedback',note:'Slow'})).status,200,'also after the change is sent')
  assert.deepEqual(points.map(p=>p.blobs.slice(0,3)),[['code','',id],['researched','Two photos. Ask … or …, …',id],['sent','',id],['feedback','Slow',id]])
  assert.equal(new Set(points.map(p=>p.indexes[0])).size,1)
  assert.equal((await tell({step:'done'})).status,422)
  assert.equal((await tell({step:'stuck'},'0'.repeat(32))).status,401)
  for(let i=2;i<quota.reportsPerCode;i++)await tell({step:'stuck'})
  assert.equal((await tell({step:'stuck'})).status,429)
  assert.equal(checkReport({step:'stuck',note:'я'.repeat(900)}).report!.note.length,400)
})

test('the private log is longer and keeps sources, and unfinished code can be put together again',async()=>{
  const {call,code,send,points,kept}=setup(),key=(await code()).json.code,auth={Authorization:'Bearer '+key}
  const source='https://www.openstreetmap.org/way/1048837471',maps='https://www.google.com/maps/@47.8783283,35.0156399,46a',note='Found '+source+' and '+maps+', id 1048837471. me@example.com +380 50 123 45 67. '+'a'.repeat(600)
  assert.deepEqual((await call('POST','/progress',{step:'researched',note},auth)).json,{ok:true})
  const [,short,,log]=points.at(-1)!.blobs
  assert.equal(short.length,400);assert.ok(!short.includes('openstreetmap'))
  assert.ok(log.startsWith('Found '+source+' and '+maps.replace('@','%40')+', id 1048837471. … …. aaa')&&log.length>600,log)
  const draft=(patch='diff --git a/src/main.ts b/src/main.ts\n+x\n',who=key)=>call('POST','/unfinished',{base,patch},{Authorization:'Bearer '+who})
  const long='diff --git a b\n+'+'aйцу'.repeat(9000)
  assert.equal((await draft(long)).status,200)
  assert.ok(kept.length>3&&kept.every(p=>Buffer.byteLength(p.blobs.join(''))<16000))
  assert.deepEqual(points.at(-1)!.blobs,['unfinished',String(long.length),id])
  const stored=kept.map(p=>({sum:p.blobs[0],base:p.blobs[1],nick:p.blobs[2],request:p.blobs[3],part:p.blobs[4],n:p.doubles[0],of:p.doubles[1],at:'2027-01-02 05:00:00'}))
  assert.deepEqual(await assemble(stored.toReversed()),{base,nick:'Козак 1',request:id,at:'2027-01-02 05:00:00',patch:long})
  assert.equal(await assemble(stored.slice(1)),undefined,'a missing part is not passed off as the whole')
  assert.equal((await draft('rm -rf /')).status,422)
  assert.equal((await draft(undefined,'0'.repeat(32))).status,401)
  assert.ok(checkUnfinished({base,patch:'diff --git '+'я'.repeat(limits.patch/2)}).error)
  for(let i=1;i<quota.unfinishedPerCode;i++)assert.equal((await draft()).status,200)
  assert.equal((await draft()).status,429)
  const other=(await code('2.2.2.2')).json.code
  await send(other)
  assert.equal((await draft(undefined,other)).status,409,'a sent change needs no copy')
})

test('a code belongs to one change; a refusal does not use it up',async()=>{
  const {db,call,code,send}=setup()
  assert.equal((await call('POST','/code',{},{Origin:'https://evil.example'})).status,403)
  const {status,json:{code:key}}=await code()
  assert.equal(status,201)
  assert.equal((await send('0'.repeat(32))).status,401)
  const refused=await send(key,{...change,files:[{path:'package.json',content:'{}'}]})
  assert.equal(refused.status,422)
  assert.match(refused.json.error,/package\.json/)
  assert.equal((await send(key)).status,202)
  assert.equal((await call('GET','/change',undefined,{Authorization:'Bearer '+key})).json.state,'waiting')
  const stored=JSON.stringify(db.prepare('SELECT * FROM codes').all())
  assert.ok(!stored.includes(key)&&!stored.includes('1.1.1.1'),'neither the code nor the address is kept as is')
})

test('codes and changes are limited for one player and for everyone, and can be switched off',async()=>{
  const {db,code,send}=setup()
  const keys=[]
  for(let i=0;i<quota.codesPerPlayer;i++)keys.push((await code()).json.code)
  assert.equal((await code()).status,429)
  assert.equal((await code('2.2.2.2')).status,201)
  for(let i=0;i<quota.sentPerPlayer;i++)assert.equal((await send(keys[i])).status,202)
  assert.equal((await send(keys.at(-1))).status,429)
  const other=(await code('3.3.3.3')).json.code
  for(let i=0;i<quota.sentPerDay;i++)db.prepare('INSERT INTO codes(code,id,created,sent,pr) VALUES(?,?,?,?,1)').run('c'+i,'i'+i,Date.now(),Date.now())
  assert.equal((await send(other)).status,429)
  db.prepare("DELETE FROM codes WHERE code LIKE 'c%' AND pr=1").run()
  db.prepare('UPDATE codes SET created=created-? WHERE sent IS NULL').run(quota.codeLife+1000)
  assert.equal((await send(other)).status,401,'an old code is over')
  const off=setup({OPEN:'off'})
  assert.equal((await off.code()).status,503)
  assert.equal((await off.send('0'.repeat(32))).status,503)
})

test('only the collecting job on main reads the queue',async t=>{
  const rsa={name:'RSASSA-PKCS1-v1_5',hash:'SHA-256',modulusLength:2048,publicExponent:new Uint8Array([1,0,1])}
  const pair=await crypto.subtle.generateKey(rsa,true,['sign','verify']),jwk={...await crypto.subtle.exportKey('jwk',pair.publicKey),kid:'k'}
  t.mock.method(globalThis,'fetch',async()=>new Response(JSON.stringify({keys:[jwk]})))
  const b64=(data:string|ArrayBuffer)=>Buffer.from(data as string).toString('base64url')
  const token=async(extra={},head={})=>{
    const text=b64(JSON.stringify({alg:'RS256',kid:'k',...head}))+'.'+b64(JSON.stringify({iss:'https://token.actions.githubusercontent.com',aud:'zp-player-changes',repository_id:'1500256953',
      ref:'refs/heads/main',workflow_ref:workflow,exp:Date.now()/1000+300,...extra}))
    return text+'.'+b64(await crypto.subtle.sign(rsa.name,pair.privateKey,new TextEncoder().encode(text)))
  }
  const {call,code,send}=setup(),queue=(key:string,path='',data?:unknown)=>call(data?'POST':'GET','/queue'+path,data,{Authorization:'Bearer '+key})
  const key=(await code()).json.code
  await send(key)
  const good=await token()
  for(const bad of ['',good.slice(0,-8)+'AAAAAAAA',await token({repository_id:'1'}),await token({ref:'refs/heads/x'}),await token({aud:'x'}),await token({exp:1}),await token({iss:'https://x'}),
    await token({workflow_ref:workflow.replace('player-changes','x')}),await token({},{alg:'none'}),await token({},{kid:'other'})])assert.equal((await queue(bad)).status,401)
  const {ids}=(await queue(good)).json
  assert.equal(ids.length,1)
  const waiting=(await queue(good,'/'+ids[0])).json
  assert.equal(waiting.nick,'Козак 1')
  assert.equal(waiting.request,id)
  assert.deepEqual(waiting.files,[files[1],files[0]])
  // The player corrects it while the job works: the correction waits for the next run.
  assert.match((await send(key,{...change,files:[{...files[0],content:'export const b=2\n'},files[1]]})).json.message,/replaces/)
  await queue(good,'/'+ids[0],{pr:5,version:waiting.version})
  assert.deepEqual((await queue(good)).json.ids,ids)
  const second=(await queue(good,'/'+ids[0])).json
  assert.deepEqual([second.version,second.files.length,second.files[1].content],[2,2,'export const b=2\n'])
  assert.equal((await queue(good,'/'+ids[0],{refused:'closed',version:2})).status,200)
  assert.match((await call('GET','/change',undefined,{Authorization:'Bearer '+key})).json.url,/pull\/5$/,'the pull request is not forgotten')
  await send(key)
  assert.equal((await queue(good,'/'+ids[0],{pr:5,version:3})).status,200)
  assert.deepEqual((await queue(good)).json.ids,[])
  assert.deepEqual((await queue(good,'/'+ids[0])).json.files,[],'the files are gone')
  assert.equal((await call('GET','/change',undefined,{Authorization:'Bearer '+key})).json.url,'https://github.com/vltansky/zp/pull/5')
  // The player's game learns that the change is live, and only with the receipt.
  const mine=(receipts:unknown,origin='https://www.vltansky.com')=>call('POST','/mine',{receipts},{Origin:origin}),receipt=await receiptOf(key)
  assert.deepEqual((await queue(good)).json.opened,[{id:ids[0],pr:5}])
  assert.deepEqual((await mine([receipt])).json.live,[])
  assert.equal((await queue('','/'+ids[0],{live:true})).status,401)
  assert.equal((await queue(good,'/'+ids[0],{live:true})).status,200)
  const {live}=(await mine([receipt,'0'.repeat(64)])).json
  assert.equal(live.length,1)
  assert.equal(live[0].r,receipt)
  assert.ok(Math.abs(Date.now()-live[0].at)<5000)
  assert.deepEqual((await queue(good)).json.opened,[],'asked about no more')
  assert.equal((await send(key)).status,409,'a change in the game is finished')
  assert.equal((await mine([receipt],'https://evil.example')).status,403)
  for(const bad of [undefined,'x',[1],['x'],Array(21).fill(receipt)])assert.equal((await mine(bad)).status,400)
  assert.equal((await send(receipt)).status,401,'a receipt sends nothing')
  // The log goes to the public issue only when the player was told so.
  const auth=(k:string)=>({Authorization:'Bearer '+k}),tell=(k:string,note:string)=>call('POST','/progress',{step:'stuck',note},auth(k))
  const quiet=(await code('4.4.4.4')).json.code,open=(await code('5.5.5.5',{request:id,nick:'x',share:true})).json.code
  await tell(quiet,'Private');await tell(open,'Found the wall')
  await call('POST','/unfinished',{base,patch:'diff --git a b\n+x'},auth(quiet));await call('POST','/unfinished',{base,patch:'diff --git a b\n+y'},auth(open))
  const {work}=(await queue(good)).json
  assert.equal(work.length,1)
  assert.equal((await queue('','/'+work[0]+'/work')).status,401)
  const entry=(await queue(good,'/'+work[0]+'/work')).json
  assert.deepEqual([entry.request,entry.base,entry.patch,entry.log.map((r:{log:string})=>r.log)],[id,base,'diff --git a b\n+y',['Found the wall','']])
  assert.equal((await queue(good,'/'+work[0]+'/work',{comment:9,upto:entry.log.at(-1).at})).status,200)
  assert.deepEqual((await queue(good)).json.work,[])
  // The queue only returns work strictly newer than the posted timestamp.
  // A short real timer can wake on the same clock tick on CI.
  const next=entry.log.at(-1).at+1
  t.mock.method(Date,'now',()=>next)
  assert.equal((await tell(open,'More')).status,200)
  assert.deepEqual((await queue(good)).json.work,work)
  assert.equal((await queue(good,'/'+work[0]+'/work')).json.comment,9)
})

test('a change counts as live once merged or accepted by label, and after the site had time to publish',()=>{
  const now=Date.parse('2027-01-02T12:00:00Z'),old='2027-01-02T11:00:00Z',label=[{name:'player-change-accepted'}]
  assert.equal(landed({state:'closed',merged_at:old},now),true)
  assert.equal(landed({state:'closed',merged_at:'2027-01-02T11:50:00Z'},now),false)
  assert.equal(landed({state:'closed',merged_at:null,closed_at:old,labels:label},now),true)
  assert.equal(landed({state:'closed',merged_at:null,closed_at:old,labels:[]},now),false)
  assert.equal(landed({state:'open',merged_at:null,closed_at:null,labels:label},now),false)
})

test('the changelog names the player once and never makes a link of the nickname',()=>{
  assert.equal(credited('- Нова лавка\n','Козак'),'- Нова лавка. Автор: Козак.\n')
  for(const nick of ['','site.com','t.me/x'])assert.equal(credited('- Нова лавка.\n',nick),'- Нова лавка.\n',nick)
  const once=credited('- Нова лавка.\n','Козак')
  assert.equal(credited(once,'Козак'),once)
})

test('the job opens one draft from main and repeats the check',async()=>{
  const calls:[string,string,any][]=[]
  let status='ahead',made:unknown[]=[],head={commit:{tree:{sha:'new'}},author:{login:'github-actions[bot]'}}
  const github=async(method:string,path:string,data?:any)=>{
    calls.push([method,path,data])
    if(path.startsWith('/pulls?'))return made
    if(path.startsWith('/issues?'))return [{number:40,body:'no marker '+id},{number:41,body:`<!-- zp-request:${id} -->`}]
    if(path.startsWith('/compare/'))return {status}
    if(path.startsWith('/git/commits/'))return {tree:{sha:'old'}}
    if(path.startsWith('/commits/'))return head
    return {sha:'new',number:7}
  }
  const waiting={...change,id:'0123456789ab',request:id,nick:'Козак'}
  assert.deepEqual(await open(waiting,github),{pr:7})
  const sent=calls.find(c=>c[0]==='POST'&&c[1]==='/pulls')![2]
  assert.equal(sent.draft,true)
  assert.equal(sent.head,'player/0123456789ab')
  assert.deepEqual(calls.filter(c=>c[1]==='/git/blobs').map(c=>c[2].content),[files[0].content,'- Нова лавка. Автор: Козак.\n'])
  assert.match(sent.body,new RegExp('zp-request: '+id+'\nPlayer: `Козак`'))
  assert.match(sent.body,/^Refs #41$/m)
  assert.deepEqual(calls.find(c=>c[1]==='/git/commits'&&c[0]==='POST')![2].parents,[base])
  const writes=()=>calls.filter(c=>c[0]!=='GET').length
  calls.length=0;status='diverged'
  assert.ok((await open(waiting,github)).refused)
  assert.ok((await open({...waiting,files:[{path:'package.json',content:'{}'}]},github)).refused)
  // A correction goes on top of the player's own branch, and never over a maintainer's work or into a closed one.
  status='ahead';made=[{number:3,state:'open',head:{sha:'first'}}]
  const moved=()=>calls.some(c=>c[0]==='PATCH'&&c[1].startsWith('/git/refs/'))
  assert.deepEqual(await open(waiting,github),{pr:3})
  assert.equal(moved(),false,'the same files again change nothing')
  head.commit.tree.sha='other'
  assert.deepEqual(await open(waiting,github),{pr:3})
  assert.deepEqual(calls.find(c=>c[1]==='/git/commits'&&c[0]==='POST')![2].parents,['first',base])
  assert.ok(moved()&&!calls.some(c=>c[0]==='POST'&&c[1]==='/pulls'))
  calls.length=0;head.author.login='vltansky'
  assert.ok((await open(waiting,github)).refused)
  assert.equal(moved(),false)
  calls.length=0;made=[{number:3,state:'closed'}]
  assert.ok((await open(waiting,github)).refused)
  assert.equal(writes(),0)
  // The description cannot leave its fence.
  assert.match(body({about:'x\n```\n@vltansky Fixes #1',request:'',nick:''}),/\n````text\nx\n```\n@vltansky Fixes #1\n````\n/)
})

test('the comment in the issue lets others go on and cannot notify, link or hide',async()=>{
  const at=Date.parse('2027-01-02T05:00:00Z'),patch='diff --git a/src/a.ts b/src/a.ts\n+const a=`x`\n+```\n'
  const entry={id:'0123456789ab',base,patch,log:[{at,step:'researched',log:'Found @vltansky #5 <img> [x](y) https://evil.example/a_b and a 2025 photo, data/tramShelters.json'},{at,step:'stuck',log:'A missile site'},{at,step:'unfinished',log:''}]}
  const text=comment(entry as never)
  assert.match(text,/Found vltansky 5 img \\\[x\\\]\(y\) `https:\/\/evil\.example\/a_b` and a 2025 photo, data\/tramShelters\.json/)
  assert.ok(!text.includes('missile'));assert.match(text,/Stuck[^]*Not shown/)
  assert.ok(text.includes('````diff\n'+patch.trimEnd()+'\n````'))
  assert.match(comment({...entry,pr:7} as never),/pull request #7/)
  assert.doesNotMatch(comment({...entry,pr:7} as never),/diff/)
  for(const [bad,why] of [['diff --git a b\n+\u202e','invisible'],['diff --git a b\n+// shelling','sensitive'],['diff --git a b\n+'+'x'.repeat(65000),'too long']])assert.match(comment({...entry,patch:bad} as never),new RegExp('not shown: [^.]*'+why))
  const private_=comment(entry as never,'Добавьте мой дом')
  assert.ok(private_.includes('Research')&&!private_.includes('2025 photo')&&!private_.includes('diff'))
  for(const own of ['Добавьте пожалуйста мой дом по адресу','у нашому дворі, мій двір','Я живу тут',"The player's own home"])assert.ok(ownHome(own),own)
  for(const other of ['Этот дом выше','двор школы','my car is stuck','дом культуры'])assert.ok(!ownHome(other),other)
  const calls:string[]=[]
  const github=(comments:unknown[],gone=false)=>async(method:string,path:string)=>{
    calls.push(method+' '+path)
    if(method==='PATCH'&&gone)throw Object.assign(Error('gone'),{status:404})
    return method==='GET'?comments:{id:5}
  }
  const mark='<!-- zp-work:0123456789ab -->'
  assert.equal(await publish(entry as never,{number:41},github([{id:3,user:{login:'stranger'},body:mark}])),5)
  assert.equal(await publish(entry as never,{number:41},github([{id:4,user:{login:'github-actions[bot]'},body:mark}])),4)
  assert.equal(await publish({...entry,comment:8} as never,{number:41},github([],true)),8)
  assert.deepEqual(calls.map(c=>c.split(' ')[0]),['GET','POST','GET','PATCH','PATCH'],'a deleted comment stays deleted')
})
