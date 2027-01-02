import {test} from 'node:test'
import assert from 'node:assert/strict'
import {execFileSync} from 'node:child_process'
import {author,code,fenced,filedIds,issueBody,issueTitle,label,marker,needsRepair,parseArgs,repairOne,sync,syncOne,toMp3,uploadMedia}
  from '../skills/zp-change-requests/sync.mjs'
import {sensitive} from '../skills/zp-change-requests/sensitive.mjs'

const dataUrl=(mime:string)=>'data:'+mime+';base64,'+Buffer.from('abc').toString('base64')
const request={id:'a1b2',createdDate:'2026-12-19T10:00:00Z',status:'new',text:'Тут бракує кіоску\nбіля зупинки',placeLabel:'Соборний проспект · Олександрівський',
  x:120.4,z:-33.6,lat:47.8,lng:35.17,heading:91,mode:'foot',inputMethod:'mixed',lang:'uk-UA',playerName:'Petro',userAgent:'Mozilla/5.0 Secret',
  clientVersion:'abc123',audioMime:'audio/webm',audioDurationSec:12,audioDataUrl:dataUrl('audio/webm;codecs=opus'),
  screenshotMime:'image/jpeg',screenshotDataUrl:dataUrl('image/jpeg')}

const fakeMp3=async(bytes:Buffer,type:string)=>Buffer.from('mp3:'+type+':'+bytes)
type Call={url:string,method:string,body?:any,headers:Record<string,string>}
// A fake fetch: each handler gets the call and returns [status, json].
function server(handler:(c:Call)=>[number,any]|undefined){
  const calls:Call[]=[]
  const send=async(url:string,init:any)=>{
    const c={url,method:init.method,headers:init.headers,body:typeof init.body==='string'?JSON.parse(init.body):init.body}
    calls.push(c)
    const [status,json]=handler(c)??[404,{message:'unexpected '+init.method+' '+url}]
    return {ok:status<300,status,json:async()=>json} as Response
  }
  return {send,calls}
}

test('the issue title takes the first text line and the street, voice-only notes get a label',()=>{
  assert.equal(issueTitle(request),'Тут бракує кіоску · Соборний проспект')
  assert.equal(issueTitle({...request,text:''}),'Голосовий запит · Соборний проспект')
  assert.equal(issueTitle({text:'x'.repeat(100)}).length,70)
})

test('the issue body publishes place, media and the nickname but never the user agent',()=>{
  const body=issueBody(request,{audioUrl:'https://static.wixstatic.com/mp3/v.webm',screenshotUrl:'https://static.wixstatic.com/media/s.jpg'})
  assert.ok(body.includes('Тут бракує кіоску\nбіля зупинки'))
  assert.ok(body.includes('`Соборний проспект · Олександрівський` · x 120, z -34'))
  assert.ok(body.includes('openstreetmap.org/?mlat=47.8&mlon=35.17'))
  assert.ok(body.includes('[Voice note, 12 s](https://static.wixstatic.com/mp3/v.webm)'))
  assert.ok(body.includes('![View when the request was sent](https://static.wixstatic.com/media/s.jpg)'))
  assert.ok(body.endsWith(marker('a1b2')))
  assert.ok(body.includes('\n\n**Player:** `Petro`\n\n**Place:** '))
  assert.ok(!body.includes('Mozilla'))
  assert.ok(!issueBody({...request,playerName:undefined}).includes('Player:'))
  assert.ok(issueBody({...request,text:''},{audioError:'UNSUPPORTED_FILE_FORMAT'}).includes('Voice note not uploaded (UNSUPPORTED_FILE_FORMAT)'))
})

test('visitor-written fields cannot render markdown, mentions or images',()=>{
  const evil='@vltansky ![x](https://evil/p.png) ```\n#1'
  const body=issueBody({...request,text:evil,placeLabel:'`@vltansky` ![x](https://evil)',clientVersion:'@a\n![b](c)',lang:'`x`',playerName:'`@vltansky` ![x](https://evil)'},{})
  // The text sits in a fence longer than any backtick run inside it.
  assert.ok(body.startsWith('````text\n'+evil+'\n````'))
  assert.equal(fenced('a ````` b').split('\n')[0],'``````text')
  // Short fields lose backticks and newlines, so they stay inside one code span.
  assert.equal(code('`@a`\n![b](c)'),'`@a  ![b](c)`')
  for(const line of body.split('\n').slice(3))
    for(const m of line.matchAll(/@\w+|!\[/g))assert.ok((line.slice(0,m.index).match(/`/g)??[]).length%2===1,'outside a code span: '+line)
})

test('a nickname follows the game rules even when written past the game',()=>{
  assert.equal(author({playerName:'  Ґанна  О’Ніл_1 '}),'Ґанна О’Ніл_1')
  assert.equal(author({playerName:'`@vltansky`\n#1 <b>\u202e'}),'vltansky1 b')
  assert.equal(author({playerName:'я'.repeat(60)}).length,20)
  for(const playerName of [undefined,'','@#','Шахед'])assert.equal(author({playerName}),'')
})

test('media goes to the Wix Media Manager and the public URL comes back',async()=>{
  const {send,calls}=server(c=>{
    if(c.url==='https://www.wixapis.com/site-media/v1/files/generate-upload-url')return [200,{uploadUrl:'https://upload.wixmp.com/u?token=t'}]
    if(c.url.startsWith('https://upload.wixmp.com/u?token=t&filename='))return [200,{file:{media:{audio:{assets:[{url:'https://static.wixstatic.com/mp3/x.mp3'}]}}}}]
  })
  const transcode=fakeMp3
  assert.equal(await uploadMedia(request.audioDataUrl,'audio/webm','zp-a1b2-voice',{key:'k',send,transcode}),'https://static.wixstatic.com/mp3/x.mp3')
  // Wix refuses webm audio, so it goes up as mp3.
  assert.deepEqual(calls[0].body,{mimeType:'audio/mpeg',fileName:'zp-a1b2-voice.mp3',sizeInBytes:'18',filePath:'/zp-change-requests',private:false})
  assert.equal(calls[0].headers.authorization,'k')
  assert.equal(calls[0].headers['wix-site-id'],'ed87627d-f31f-4105-85d2-f001ac93cb0a')
  assert.equal(calls[1].method,'PUT')
  assert.equal(calls[1].headers['content-type'],'audio/mpeg')
  assert.equal(Buffer.from(calls[1].body).toString(),'mp3:audio/webm:abc')
  // Formats Wix accepts are uploaded untouched.
  await uploadMedia(dataUrl('audio/mp4'),'audio/mp4','v',{key:'k',send,transcode:async()=>assert.fail('no transcode')})
  assert.equal(calls[2].body.mimeType,'audio/mp4')
})

const hasFfmpeg=(()=>{try{execFileSync('ffmpeg',['-version'],{stdio:'ignore'});return true}catch{return false}})()
test('webm Opus from the browser becomes mp3',{skip:!hasFfmpeg&&'ffmpeg not installed'},async()=>{
  const webm=execFileSync('ffmpeg',['-hide_banner','-loglevel','error','-f','lavfi','-i','sine=f=440:d=0.5','-c:a','libopus','-f','webm','pipe:1'])
  const mp3=await toMp3(webm,'audio/webm')
  assert.ok(mp3.subarray(0,3).toString()==='ID3'||(mp3[0]===0xff&&(mp3[1]&0xe0)===0xe0),'mp3 header')
  await assert.rejects(toMp3(Buffer.from('not audio'),'audio/webm'),/ffmpeg: /)
  // A playlist that names another file is not opened, whatever type it claims.
  const list=Buffer.from('#EXTM3U\n#EXTINF:1,\nfile:///etc/hostname\n#EXT-X-ENDLIST\n')
  for(const type of ['audio/webm','audio/ogg'])await assert.rejects(toMp3(list,type),/ffmpeg: /)
  await assert.rejects(toMp3(list,'audio/x-mpegurl'),/not converted/)
})

function world({failCms=false,rejectAudio=true,existing=[] as any[]}={}){
  const issues:any[]=[...existing]
  return server(c=>{
    if(c.url.endsWith('/items/query'))return [200,{dataItems:[{id:'new2',data:{...request,_id:'new2',text:'second',audioDataUrl:undefined}},{id:'a1b2',data:request}]}]
    if(c.url.endsWith('/generate-upload-url'))return c.body.mimeType==='audio/mpeg'&&rejectAudio?[400,{details:{applicationError:{code:'UNSUPPORTED_FILE_FORMAT'}}}]:[200,{uploadUrl:'https://up/x?t='+c.body.mimeType}]
    if(c.url.startsWith('https://up/x?t=image/jpeg&filename='))return [200,{file:{url:'https://static.wixstatic.com/media/shot.jpg'}}]
    if(c.url.startsWith('https://up/x?t=audio/mpeg&filename='))return [200,{file:{url:'https://static.wixstatic.com/mp3/voice.mp3'}}]
    if(c.method==='GET'&&c.url.includes('/items/'))return [200,{dataItem:{id:'a1b2',data:request}}]
    if(c.method==='PATCH'&&/\/repos\/o\/r\/issues\/\d+$/.test(c.url)){
      const issue=issues[Number(c.url.split('/').pop())-1];issue.body=c.body.body;return [200,issue]
    }
    if(c.url.endsWith('/labels'))return [422,{message:'exists'}]
    if(c.method==='GET'&&c.url.includes('/issues?labels='+label))return [200,issues]
    if(c.method==='POST'&&c.url.endsWith('/repos/o/r/issues')){
      const issue={...c.body,number:issues.length+1,html_url:'https://github.com/o/r/issues/'+(issues.length+1)}
      issues.push(issue);return [201,issue]
    }
    if(c.method==='PATCH'&&c.url.includes('/items/'))return failCms?[500,{message:'down'}]:[200,{dataItem:{id:'x',data:{}}}]
  })
}

test('sync files oldest first, survives a failed audio upload and marks the CMS item reviewed',async()=>{
  const {send,calls}=world()
  const results=await sync({repo:'o/r',limit:20,dryRun:false},{key:'k',mediaKey:'m',token:'t',send,transcode:fakeMp3})
  assert.deepEqual(results.map(r=>[r.id,r.url]),[['a1b2','https://github.com/o/r/issues/1'],['new2','https://github.com/o/r/issues/2']])
  const first=calls.find(c=>c.method==='POST'&&c.url.endsWith('/issues'))!
  assert.deepEqual(first.body.labels,[label])
  assert.ok(first.body.body.includes('Voice note not uploaded (POST /files/generate-upload-url → 400 UNSUPPORTED_FILE_FORMAT)'))
  assert.ok(first.body.body.includes('![View when the request was sent](https://static.wixstatic.com/media/shot.jpg)'))
  assert.equal(first.headers.authorization,'Bearer t')
  const patch=calls.find(c=>c.method==='PATCH')!
  assert.deepEqual(patch.body.patch.fieldModifications,[
    {fieldPath:'status',action:'SET_FIELD',setFieldOptions:{value:'reviewed'}},
    {fieldPath:'resolution',action:'SET_FIELD',setFieldOptions:{value:'https://github.com/o/r/issues/1'}}])
})

test('a request already filed is not filed again, and its CMS status is finished instead',async()=>{
  const {send,calls}=world({existing:[{body:'x\n'+marker('a1b2'),html_url:'https://github.com/o/r/issues/7'}]})
  const results=await sync({repo:'o/r',limit:20,dryRun:false},{key:'k',mediaKey:'m',token:'t',send,transcode:fakeMp3})
  assert.deepEqual(results[0],{id:'a1b2',url:'https://github.com/o/r/issues/7',skipped:'already filed'})
  assert.equal(calls.filter(c=>c.method==='POST'&&c.url.endsWith('/issues')).length,1)
  assert.equal(calls.filter(c=>c.url.endsWith('/generate-upload-url')).length,1,'only the new request uploads media')
})

test('a failed CMS write keeps the issue and reports a warning',async()=>{
  const {send}=world({failCms:true})
  const [r]=await sync({repo:'o/r',limit:20,dryRun:false},{key:'k',mediaKey:'m',token:'t',send,transcode:fakeMp3})
  assert.equal(r.url,'https://github.com/o/r/issues/1')
  assert.match(r.warning,/CMS not updated: PATCH .* 500 down/)
})

test('a dry run uploads and writes nothing',async()=>{
  const {send,calls}=world()
  const results=await sync({repo:'o/r',limit:20,dryRun:true},{key:'k',send})
  assert.equal(results.length,2)
  assert.ok(results[0].issue.body.includes(marker('a1b2')))
  assert.deepEqual(calls.map(c=>c.method),['POST'])
})

test('issue markers are read across pages',async()=>{
  const page=(n:number,count:number)=>Array.from({length:count},(_,i)=>({body:marker('p'+n+'i'+i),html_url:'u'+n+i}))
  const {send}=server(c=>c.url.endsWith('&page=1')?[200,page(1,100)]:c.url.endsWith('&page=2')?[200,page(2,3)]:undefined)
  const ids=await filedIds('o/r',{token:'t',send})
  assert.equal(ids.size,103)
  assert.equal(ids.get('p2i2'),'u22')
})

test('arguments: repo from the environment, bad values refused',()=>{
  assert.equal(parseArgs([],{GITHUB_REPOSITORY:'vltansky/zp'}).repo,'vltansky/zp')
  assert.equal(parseArgs(['--repo','a/b','--dry-run','--limit','5'],{}).limit,5)
  assert.throws(()=>parseArgs([],{}),/--repo/)
  assert.throws(()=>parseArgs(['--repo','a/b','--limit','0'],{}),/--limit/)
  assert.throws(()=>parseArgs(['--nope'],{}),/Unknown/)
})

test('syncOne without a token never reaches GitHub in a dry run',async()=>{
  const r=await syncOne(request,{dryRun:true})
  assert.equal(r.issue.title,issueTitle(request))
})

test('an issue whose voice note failed gets it on the next run, without re-uploading the screenshot',async()=>{
  const first=world()
  await sync({repo:'o/r',limit:20,dryRun:false},{key:'k',mediaKey:'m',token:'t',send:first.send,transcode:fakeMp3})
  const filed=first.calls.find(c=>c.method==='POST'&&c.url.endsWith('/issues'))!.body
  assert.ok(needsRepair(filed))
  const {send,calls}=world({rejectAudio:false,existing:[{...filed,number:1,html_url:'https://github.com/o/r/issues/1'}]})
  const r=await repairOne({id:'a1b2',number:1,url:'https://github.com/o/r/issues/1',body:filed.body},{repo:'o/r',token:'t',key:'k',mediaKey:'m',send,transcode:fakeMp3})
  assert.deepEqual(r,{id:'a1b2',url:'https://github.com/o/r/issues/1',repaired:true})
  const update=calls.find(c=>c.method==='PATCH'&&c.url.endsWith('/repos/o/r/issues/1'))!
  assert.ok(update.body.body.includes('[Voice note, 12 s](https://static.wixstatic.com/mp3/voice.mp3)'))
  assert.ok(update.body.body.includes('![View when the request was sent](https://static.wixstatic.com/media/shot.jpg)'))
  assert.ok(!needsRepair(update.body))
  assert.deepEqual(calls.filter(c=>c.url.endsWith('/generate-upload-url')).map(c=>c.body.mimeType),['audio/mpeg'])
})

test('sync retries failed media on filed issues and reports what is still missing',async()=>{
  const body='x\nVoice note not uploaded (POST → 400 ); it is in the CMS item.\n'+marker('a1b2')
  const {send}=world({existing:[{body,number:1,html_url:'https://github.com/o/r/issues/1'}]})
  const results=await sync({repo:'o/r',limit:20,dryRun:false},{key:'k',mediaKey:'m',token:'t',send,transcode:fakeMp3})
  const retry=results.find(r=>'repaired' in r)!
  assert.equal(retry.repaired,false)
  assert.match(retry.warning,/UNSUPPORTED_FILE_FORMAT/)
  assert.ok(!results.some(r=>r.error))
})

test('a note about infrastructure, the city today or the war is not published',async()=>{
  for(const text of ['Тут не хватает подстанции','где тут укрытие?','здание разрушено после обстрела','у 2023 тут інакше','под\u00adстанция'])assert.ok(sensitive(text),text)
  for(const text of ['Тут бракує кіоску','сейчас скамейка смотрит на здание','тут был двор в 2015','космічна перед мостом'])assert.ok(!sensitive(text),text)
  const {send,calls}=server(c=>c.method==='PATCH'?[200,{}]:undefined)
  const io={repo:'o/r',token:'t',key:'k',mediaKey:'m',send,transcode:fakeMp3},secret={...request,text:'Тут стоїть підстанція'}
  assert.deepEqual(await syncOne(secret,io),{id:'a1b2',held:true})
  assert.equal(calls.length,1)
  assert.ok(calls[0].url.includes('zp-player-notes')&&!JSON.stringify(calls[0].body).includes('підстанція'))
  assert.deepEqual(await syncOne(secret,{...io,dryRun:true}),{id:'a1b2',held:true})
  assert.equal(calls.length,1)
})
