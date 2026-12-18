import {test} from 'node:test'
import assert from 'node:assert/strict'
import {mkdtemp,readFile,rm} from 'node:fs/promises'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
import {audioPath,decodeDataUrl,describe,extensionFor,flatten,listRequests,parseArgs,queryBody,removeRequest,saveAudio,saveScreenshot,setStatus,statusPatch,wixSite}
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
