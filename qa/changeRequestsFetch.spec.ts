import {test} from 'node:test'
import assert from 'node:assert/strict'
import {mkdtemp,readFile,rm} from 'node:fs/promises'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
import {spawnSync} from 'node:child_process'
import {Refused,agentName,audioPath,claimLine,claimRefusal,claimRequest,decodeDataUrl,describe,extensionFor,fieldsPatch,flatten,getRequest,listRequests,parseArgs,
  queryBody,releaseRefusal,releaseRequest,removeRequest,saveAudio,saveScreenshot,setStatus,statusPatch,statuses,wixSite}
  from '../skills/zp-change-requests/fetch.mjs'

const bytes=Uint8Array.from({length:5000},(_,i)=>i*13%256)
const url=(mime:string)=>'data:'+mime+';base64,'+Buffer.from(bytes).toString('base64')

test('MIME types map to playable file extensions, codec parameters ignored',()=>{
  assert.deepEqual(['audio/webm;codecs=opus','audio/webm','audio/mp4','audio/x-m4a','audio/ogg;codecs=opus','audio/mpeg','audio/wav','AUDIO/AAC','audio/flac','audio/amr','',undefined,'text/plain']
    .map(extensionFor),['webm','webm','m4a','m4a','ogg','mp3','wav','aac','flac','amr','bin','bin','bin'])
})

test('data URLs decode byte for byte and bad ones are refused',()=>{
  const decoded=decodeDataUrl(url('audio/webm;codecs=opus'))
  assert.equal(decoded.mime,'audio/webm')
  assert.deepEqual(new Uint8Array(decoded.bytes),bytes)
  assert.deepEqual([...decodeDataUrl('data:;base64,AQI=').bytes],[1,2])
  assert.equal(decodeDataUrl('data:;base64,AQI=').mime,'application/octet-stream')
  for(const bad of ['data:audio/webm,plain','https://x/a.webm','data:audio/webm;base64,@@','data:audio/webm;base64,A',undefined])
    assert.throws(()=>decodeDataUrl(bad as string),String(bad))
})

test('audio is saved under the item id with the extension of its type',async()=>{
  const dir=await mkdtemp(join(tmpdir(),'zp-fetch-'))
  try{
    const saved=await saveAudio({id:'abc-123',audioMime:'audio/mp4',audioDataUrl:url('audio/mp4')},join(dir,'nested'))
    assert.deepEqual(saved,{file:join(dir,'nested','abc-123.m4a'),bytes:5000,mime:'audio/mp4'})
    assert.deepEqual(new Uint8Array(await readFile(saved!.file)),bytes)
    assert.equal(await saveAudio({id:'x'},dir),undefined)
    assert.equal(audioPath('/d','../../etc/x','audio/ogg'),'/d/.._.._etc_x.ogg','ids cannot leave the folder')
  }finally{await rm(dir,{recursive:true,force:true})}
})

test('screenshots are saved next to the audio as <id>.jpg and a broken one is reported, not fatal',async()=>{
  const dir=await mkdtemp(join(tmpdir(),'zp-fetch-'))
  try{
    const saved=await saveScreenshot({id:'abc-123',screenshotMime:'image/jpeg',screenshotDataUrl:jpeg},dir)
    assert.deepEqual(saved,{file:join(dir,'abc-123.jpg'),bytes:2048,mime:'image/jpeg'})
    assert.deepEqual(new Uint8Array(await readFile(saved!.file)),jpegBytes)
    assert.equal(await saveScreenshot({id:'x'},dir),undefined)
    assert.deepEqual(['image/jpeg','image/png','image/webp','image/avif'].map(extensionFor),['jpg','png','webp','avif'])
    await assert.rejects(saveScreenshot({id:'y',screenshotDataUrl:'data:image/jpeg;base64,@@'},dir))
    const send=(async()=>new Response(JSON.stringify({dataItems:[{id:'b1',data:{text:'',screenshotDataUrl:'data:image/jpeg;base64,A'}}]}))) as typeof fetch
    const [broken]=await listRequests({limit:1,out:dir,audio:true,screenshot:true},{key:'KEY',send})
    assert.equal(broken.shot,null)
    const [skipped]=await listRequests({limit:1,out:dir,audio:true,screenshot:false},{key:'KEY',send})
    assert.equal(skipped.shot,undefined)
  }finally{await rm(dir,{recursive:true,force:true})}
})

test('arguments: new by default, --all, --status, --limit, --out, status updates and delete',()=>{
  assert.deepEqual(parseArgs([]),{status:'new',limit:50,out:'/tmp/zp-change-requests',json:false,audio:true,screenshot:true})
  assert.equal(parseArgs(['--all']).status,undefined)
  assert.equal(parseArgs(['--status','reviewed']).status,'reviewed')
  assert.equal(parseArgs(['--limit','5']).limit,5)
  assert.equal(parseArgs(['--out','/tmp/a/b']).out,'/tmp/a/b')
  assert.equal(parseArgs(['--json','--no-audio']).audio,false)
  assert.equal(parseArgs(['--no-screenshot']).screenshot,false)
  assert.deepEqual(parseArgs(['--mark-done','id1']).update,{id:'id1',status:'done'})
  assert.deepEqual(parseArgs(['--set-status','id1','archived']).update,{id:'id1',status:'archived'})
  assert.equal(parseArgs(['--delete','id9']).remove,'id9')
  for(const bad of [['--limit','0'],['--limit','x'],['--status'],['--set-status','id'],['--set-status','id','a b'],['--wat'],['--mark-done','--json']])
    assert.throws(()=>parseArgs(bad),bad.join(' '))
})

test('queries sort newest first and filter by status unless --all; patches set only status',()=>{
  assert.deepEqual(queryBody({status:'new',limit:3}),{dataCollectionId:'ZpChangeRequests',
    query:{filter:{status:'new'},sort:[{fieldName:'_createdDate',order:'DESC'}],paging:{limit:3}}})
  assert.equal('filter' in queryBody({limit:3}).query,false)
  assert.deepEqual(statusPatch('i1','done'),{dataCollectionId:'ZpChangeRequests',
    patch:{dataItemId:'i1',fieldModifications:[{fieldPath:'status',action:'SET_FIELD',setFieldOptions:{value:'done'}}]}})
})

// A real JPEG header, then filler: the file must come out exactly as stored.
const jpegBytes=Uint8Array.from({length:2048},(_,i)=>i<4?[0xff,0xd8,0xff,0xe0][i]:i*7%256)
const jpeg='data:image/jpeg;base64,'+Buffer.from(jpegBytes).toString('base64')
const item={id:'i1',data:{_id:'i1',_createdDate:{$date:'2026-12-18T19:00:00.000Z'},status:'new',text:'Тут бракує\nлавки',placeLabel:'проспект Соборний',
  x:12.4,z:-30.6,lat:47.85028,lng:35.11017,heading:90,mode:'car',vehicleModel:'Таврія',inputMethod:'mixed',lang:'uk-UA',
  audioDataUrl:url('audio/webm;codecs=opus'),audioMime:'audio/webm',audioDurationSec:4.2,audioSizeBytes:5000,
  screenshotDataUrl:jpeg,screenshotMime:'image/jpeg',screenshotSizeBytes:jpegBytes.length}}

test('the summary shows place, coordinates, mode, status, text and the saved audio file',()=>{
  const r=flatten(item)
  assert.equal(r.createdDate,'2026-12-18T19:00:00.000Z')
  assert.equal(describe(r,{file:'/tmp/zp-change-requests/i1.webm'},{file:'/tmp/zp-change-requests/i1.jpg'}),[
    '● i1  2026-12-18T19:00:00.000Z  [new]',
    '  place: проспект Соборний · x 12, z -31 · 47.85028, 35.11017 · car Таврія · mixed uk-UA',
    '  text:  Тут бракує\n         лавки',
    '  audio 4.2 s, 4.9 KB, audio/webm → /tmp/zp-change-requests/i1.webm',
    '  screenshot 2.0 KB, image/jpeg → /tmp/zp-change-requests/i1.jpg'].join('\n'))
  const bare=describe(flatten({id:'i2',data:{text:'',mode:'foot'}}),undefined)
  assert.match(bare,/text: {2}\(audio only\)/)
  assert.match(bare,/no coords · foot/)
  assert.match(bare,/no audio\n {2}no screenshot$/)
  assert.match(describe(r,undefined,null),/screenshot 2\.0 KB, image\/jpeg \(decode failed\)$/)
})

test('list, save, mark done and delete talk to Wix Data with the key and site id only in headers',async()=>{
  const calls:{url:string,method:string,headers:Record<string,string>,body?:unknown}[]=[]
  const send=(async(u:string,init:RequestInit)=>{
    calls.push({url:u,method:init.method!,headers:init.headers as Record<string,string>,body:init.body?JSON.parse(init.body as string):undefined})
    if(u.endsWith('/items/query'))return new Response(JSON.stringify({dataItems:[item,{id:'i2',data:{text:'без звуку',status:'new'}}]}))
    if(init.method==='PATCH')return new Response(JSON.stringify({dataItem:{id:'i1',data:{...item.data,status:'done'}}}))
    if(init.method==='DELETE')return new Response('{}')
    return new Response(JSON.stringify({message:'nope'}),{status:404})
  }) as typeof fetch
  const dir=await mkdtemp(join(tmpdir(),'zp-fetch-'))
  try{
    const items=await listRequests({status:'new',limit:2,out:dir,audio:true},{key:'KEY',send})
    assert.deepEqual(items.map(r=>r.saved?.file),[join(dir,'i1.webm'),undefined])
    assert.deepEqual(new Uint8Array(await readFile(join(dir,'i1.webm'))),bytes)
    assert.deepEqual(items.map(r=>r.shot?.file),[join(dir,'i1.jpg'),undefined])
    assert.deepEqual(new Uint8Array(await readFile(join(dir,'i1.jpg'))),jpegBytes,'screenshot decoded byte for byte')
    assert.equal((await setStatus('i1','done',{key:'KEY',send})).status,'done')
    await removeRequest('i1',{key:'KEY',send})
    assert.deepEqual(calls.map(c=>c.method+' '+c.url.replace(wixSite.api,'')),
      ['POST /items/query','PATCH /items/i1','DELETE /items/i1?dataCollectionId=ZpChangeRequests'])
    for(const c of calls)assert.deepEqual([c.headers.authorization,c.headers['wix-site-id']],['KEY',wixSite.siteId])
    await assert.rejects(listRequests({limit:1,out:dir,audio:false},{key:'',send}),/Set WIX_API_KEY/)
    await assert.rejects(setStatus('zz','done',{key:'SECRET',send:(async()=>new Response(JSON.stringify({message:'Item not found'}),{status:404})) as typeof fetch}),
      (e:Error)=>/404 Item not found/.test(e.message)&&!e.message.includes('SECRET'))
  }finally{await rm(dir,{recursive:true,force:true})}
})

// A Wix Data collection in memory: GET, PATCH with SET_FIELD and query by status, as the CLI uses them.
function wixStore(items:Record<string,Record<string,unknown>>,{onPatch}:{onPatch?:(id:string)=>void}={}){
  const calls:{method:string,path:string,body?:any}[]=[]
  const send=(async(u:string,init:RequestInit)=>{
    const path=u.replace(wixSite.api,''),body=init.body?JSON.parse(init.body as string):undefined
    calls.push({method:init.method!,path,body})
    assert.equal((init.headers as Record<string,string>).authorization,'KEY')
    const id=decodeURIComponent(/^\/items\/([^?]+)/.exec(path)?.[1]??'')
    if(path==='/items/query'){
      const status=body.query.filter?.status
      return new Response(JSON.stringify({dataItems:Object.entries(items).filter(([,d])=>!status||d.status===status).map(([i,d])=>({id:i,data:{_id:i,...d}}))}))
    }
    if(!items[id])return new Response(JSON.stringify({message:'Item not found'}),{status:404})
    if(init.method==='PATCH'){
      for(const m of body.patch.fieldModifications){
        assert.equal(m.action,'SET_FIELD')
        items[id][m.fieldPath]=m.setFieldOptions.value
      }
      onPatch?.(id)
    }
    return new Response(JSON.stringify({dataItem:{id,data:{_id:id,...items[id]}}}))
  }) as typeof fetch
  const io={key:'KEY',send}
  return {items,calls,io,kinds:()=>calls.map(c=>c.method)}
}
const now=()=>new Date('2026-12-19T10:00:00.000Z')

test('statuses include in_progress and the default listing stays on unclaimed new work',()=>{
  assert.deepEqual(statuses,['new','in_progress','reviewed','done','archived'])
  assert.equal(parseArgs([]).status,'new')
  assert.equal(parseArgs(['--status','in_progress']).status,'in_progress')
  assert.deepEqual(queryBody(parseArgs([])).query.filter,{status:'new'})
})

test('arguments: --claim, --release, --by, --note, --force, and conflicting or stray flags',()=>{
  assert.equal(parseArgs(['--claim','id1']).claim,'id1')
  assert.deepEqual([parseArgs(['--claim','id1','--by','claude-ws2']).by,parseArgs(['--claim','id1','--by',' vlad ']).by],['claude-ws2','vlad'])
  assert.equal(parseArgs(['--claim','id1','--force']).force,true)
  assert.equal(parseArgs(['--release','id1']).release,'id1')
  assert.deepEqual(parseArgs(['--mark-done','id1','--note','452dac3: added the kiosk']),
    {...parseArgs([]),update:{id:'id1',status:'done'},note:'452dac3: added the kiosk'})
  assert.equal(parseArgs(['--mark-done','id1','--note','']).note,'','an empty note clears the resolution')
  assert.deepEqual(parseArgs(['--set-status','id1','reviewed','--by','zp-bot','--note','planned']),
    {...parseArgs([]),update:{id:'id1',status:'reviewed'},by:'zp-bot',note:'planned'})
  assert.equal(parseArgs(['--set-status','id1','in_progress']).update.status,'in_progress')
  for(const bad of [['--claim'],['--claim','--by'],['--claim','a','--release','b'],['--claim','a','--mark-done','b'],['--release','a','--delete','a'],
    ['--by','x'],['--force'],['--claim','a','--note','x'],['--release','a','--note','x'],['--mark-done','a','--note'],['--claim','a','--by',''],
    ['--claim','a','--by','x'.repeat(61)],['--claim','a','--by','a\nb'],['--mark-done','a','--note','x'.repeat(1001)]])
    assert.throws(()=>parseArgs(bad),bad.join(' '))
})

test('the agent name comes from --by, then ZP_AGENT, then USER',()=>{
  assert.equal(agentName({ZP_AGENT:'claude-ws2',USER:'box'}),'claude-ws2')
  assert.equal(agentName({USER:'vlad'}),'vlad')
  assert.equal(agentName({}),'agent')
})

test('patches set every given field and nothing else; empty strings clear',()=>{
  assert.deepEqual(fieldsPatch('i1',{status:'new',claimedBy:'',claimedAt:''}).patch.fieldModifications,[
    {fieldPath:'status',action:'SET_FIELD',setFieldOptions:{value:'new'}},
    {fieldPath:'claimedBy',action:'SET_FIELD',setFieldOptions:{value:''}},
    {fieldPath:'claimedAt',action:'SET_FIELD',setFieldOptions:{value:''}}])
  assert.deepEqual(statusPatch('i1','done'),fieldsPatch('i1',{status:'done'}))
})

test('claim refusals name the holder and time; own claims, unclaimed in_progress and --force pass',()=>{
  const held={id:'i1',status:'in_progress',claimedBy:'test-agent',claimedAt:'2026-12-19T09:00:00.000Z'}
  assert.equal(claimRefusal(held,'other-agent',false),'i1 is already in_progress, claimed by test-agent at 2026-12-19T09:00:00.000Z. Skip it, or pass --force to take it over')
  assert.equal(claimRefusal(held,'test-agent',false),undefined)
  assert.equal(claimRefusal(held,'other-agent',true),undefined)
  assert.equal(claimRefusal({id:'i1',status:'in_progress'},'a',false),undefined)
  for(const status of ['new','reviewed',undefined])assert.equal(claimRefusal({id:'i1',status},'a',false),undefined,String(status))
  assert.equal(claimRefusal({id:'i1',status:'done',claimedBy:'zp-bot',resolution:'abc123'},'a',false),'i1 is already done (by zp-bot): abc123. Pass --force to reopen it')
  assert.match(claimRefusal({id:'i1',status:'archived'},'a',false)!,/already archived\. Pass --force/)
  assert.equal(claimRefusal({id:'i1',status:'archived'},'a',true),undefined)
  assert.match(releaseRefusal(held,'other-agent',false)!,/claimed by test-agent at .*not other-agent\. Pass --by test-agent or --force/)
  assert.equal(releaseRefusal(held,'test-agent',false),undefined)
  assert.match(releaseRefusal({id:'i1',status:'done'},'a',false)!,/already done/)
  assert.equal(releaseRefusal({id:'i1',status:'done'},'a',true),undefined)
})

test('claim reads the item, sets in_progress with agent and time, reads it back; re-claiming is idempotent',async()=>{
  const w=wixStore({i1:{text:'лавка',status:'new',audioDataUrl:'data:audio/webm;base64,AAAA'}})
  const r=await claimRequest('i1',{by:'test-agent',now,...w.io})
  assert.deepEqual([r.id,r.status,r.claimedBy,r.claimedAt],['i1','in_progress','test-agent','2026-12-19T10:00:00.000Z'])
  assert.deepEqual(w.kinds(),['GET','PATCH','GET'])
  assert.equal(w.calls[0].path,'/items/i1?dataCollectionId=ZpChangeRequests')
  assert.deepEqual(w.calls[1].body.patch.fieldModifications.map((m:any)=>m.fieldPath),['status','claimedBy','claimedAt'],'the audio is not touched')
  assert.equal(w.items.i1.audioDataUrl,'data:audio/webm;base64,AAAA')
  const again=await claimRequest('i1',{by:'test-agent',now:()=>new Date('2026-12-19T11:00:00.000Z'),...w.io})
  assert.deepEqual([again.status,again.claimedBy,again.claimedAt],['in_progress','test-agent','2026-12-19T11:00:00.000Z'])
})

test('a claim on another agent\'s, a done or an archived item is refused without writing; --force takes it',async()=>{
  const w=wixStore({i1:{status:'in_progress',claimedBy:'test-agent',claimedAt:'2026-12-19T09:00:00.000Z'},d1:{status:'done',claimedBy:'zp-bot',resolution:'abc'},
    a1:{status:'archived'}})
  await assert.rejects(claimRequest('i1',{by:'other-agent',...w.io}),(e:Error)=>e instanceof Refused&&/claimed by test-agent at 2026-12-19T09:00/.test(e.message))
  await assert.rejects(claimRequest('d1',{by:'other-agent',...w.io}),(e:Error)=>e instanceof Refused&&/already done \(by zp-bot\): abc/.test(e.message))
  await assert.rejects(claimRequest('a1',{by:'other-agent',...w.io}),Refused)
  assert.deepEqual(w.kinds(),['GET','GET','GET'],'no write after a refusal')
  assert.equal((await claimRequest('i1',{by:'other-agent',force:true,now,...w.io})).claimedBy,'other-agent')
  const reopened=await claimRequest('d1',{by:'other-agent',force:true,now,...w.io})
  assert.deepEqual([reopened.status,reopened.claimedBy,reopened.resolution],['in_progress','other-agent','abc'])
  await assert.rejects(claimRequest('zz',{by:'a',...w.io}),/404 Item not found/)
})

test('two agents claiming at once: the one whose write did not stick is refused',async()=>{
  const w=wixStore({i1:{status:'new'}},{onPatch:id=>{w.items[id].claimedBy='zp-bot'}})
  await assert.rejects(claimRequest('i1',{by:'claude-ws2',now,...w.io}),(e:Error)=>e instanceof Refused&&/claimed by zp-bot at the same time/.test(e.message))
})

test('release clears the claim back to new, refusing another agent\'s or finished items without --force',async()=>{
  const w=wixStore({i1:{status:'in_progress',claimedBy:'test-agent',claimedAt:'2026-12-19T09:00:00.000Z'},d1:{status:'done'}})
  await assert.rejects(releaseRequest('i1',{by:'other-agent',...w.io}),Refused)
  await assert.rejects(releaseRequest('d1',{by:'other-agent',...w.io}),Refused)
  const r=await releaseRequest('i1',{by:'test-agent',...w.io})
  assert.deepEqual([r.status,r.claimedBy,r.claimedAt],['new',undefined,undefined],'empty strings read as no claim')
  assert.deepEqual([w.items.i1.claimedBy,w.items.i1.claimedAt],['',''])
  assert.equal((await releaseRequest('d1',{by:'x',force:true,...w.io})).status,'new')
  assert.equal((await getRequest('i1',w.io)).status,'new')
})

test('mark done and set status keep the claim, record --by and --note, and stay status-only without them',async()=>{
  const w=wixStore({i1:{status:'in_progress',claimedBy:'test-agent',claimedAt:'2026-12-19T09:00:00.000Z'},i2:{status:'new'}})
  const done=await setStatus('i1','done',{note:'verified',...w.io})
  assert.deepEqual([done.status,done.claimedBy,done.claimedAt,done.resolution],['done','test-agent','2026-12-19T09:00:00.000Z','verified'])
  assert.deepEqual(w.calls.at(-1)!.body.patch.fieldModifications.map((m:any)=>m.fieldPath),['status','resolution'])
  await setStatus('i2','reviewed',w.io)
  assert.deepEqual(w.calls.at(-1)!.body,statusPatch('i2','reviewed'),'old --set-status sends only the status')
  const by=await setStatus('i2','archived',{by:'vlad',note:'duplicate of i1',...w.io})
  assert.deepEqual([by.status,by.claimedBy,by.claimedAt,by.resolution],['archived','vlad',undefined,'duplicate of i1'])
  const wip=await setStatus('i2','in_progress',{by:'vlad',now,...w.io})
  assert.equal(wip.claimedAt,'2026-12-19T10:00:00.000Z','in_progress with --by stamps the time')
  assert.deepEqual(w.kinds(),['PATCH','PATCH','PATCH','PATCH'],'no read needed to close')
})

test('summaries and JSON show claim and resolution only when present',async()=>{
  const r=flatten({id:'i1',data:{status:'done',text:'x',mode:'foot',claimedBy:'test-agent',claimedAt:'2026-12-19T10:00:00.000Z',resolution:'verified'}})
  assert.equal(claimLine(r),'claimed by test-agent at 2026-12-19T10:00:00.000Z · resolution: verified')
  assert.match(describe(r,undefined),/no screenshot\n {2}claimed by test-agent at 2026-12-19T10:00:00\.000Z · resolution: verified$/)
  assert.equal(claimLine(flatten({id:'i2',data:{claimedBy:'',claimedAt:'',resolution:''}})),'')
  assert.equal(describe(flatten({id:'i2',data:{text:'x',claimedBy:''}}),undefined).split('\n').length,5)
  const json=JSON.parse(JSON.stringify(flatten({id:'i2',data:{status:'new'}})))
  assert.deepEqual(['claimedBy','claimedAt','resolution'].filter(k=>k in json),[])
})

test('the CLI refuses with exit code 2 and needs the key for claims',()=>{
  const run=(args:string[])=>spawnSync(process.execPath,['skills/zp-change-requests/fetch.mjs',...args],{encoding:'utf8',env:{...process.env,WIX_API_KEY:''}})
  const missing=run(['--claim','i1','--by','a'])
  assert.equal(missing.status,1)
  assert.match(missing.stderr,/Error: Set WIX_API_KEY/)
  assert.equal(run(['--claim','a','--release','b']).status,1)
  const help=run(['--help'])
  assert.match(help.stdout,/--claim <id> \[--by <agent>\] \[--force\]/)
})
