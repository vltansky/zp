import {test} from 'node:test'
import assert from 'node:assert/strict'
import {mkdtemp,readFile,rm,writeFile} from 'node:fs/promises'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
import {createBoardServer,fileBackend,parseBoardArgs,validatePatch,wixBackend} from '../skills/zp-change-requests/board.mjs'

const audioBytes=Uint8Array.from([0x1a,0x45,0xdf,0xa3,0x01,0x02,0x03,0x04])
const shotBytes=Uint8Array.from([0xff,0xd8,0xff,0xe0,0x00,0x10,0x4a,0x46])
const audioUrl='data:audio/webm;codecs=opus;base64,'+Buffer.from(audioBytes).toString('base64')
const shotUrl='data:image/jpeg;base64,'+Buffer.from(shotBytes).toString('base64')

async function listen(backend,opts?:{by?:string}){
  const server=createBoardServer(backend,opts)
  await new Promise<void>((ok,fail)=>{server.once('error',fail);server.listen(0,'127.0.0.1',ok)})
  const {port}=server.address() as {port:number}
  return {
    base:`http://127.0.0.1:${port}`,
    close:()=>new Promise<void>(ok=>server.close(()=>ok()))
  }
}

test('board CLI arguments validate port, limit, by and file',()=>{
  assert.deepEqual(parseBoardArgs([]),{port:4399,limit:100,by:process.env.ZP_AGENT||process.env.USER||'agent',file:undefined,help:false})
  assert.equal(parseBoardArgs(['--port','0','--limit','25','--by','vlad']).port,0)
  assert.equal(parseBoardArgs(['--limit','25']).limit,25)
  assert.equal(parseBoardArgs(['--by','vlad']).by,'vlad')
  assert.equal(parseBoardArgs(['--help']).help,true)
  for(const bad of [['--port','-1'],['--port','70000'],['--limit','0'],['--by',''],['--wat'],['--file']])
    assert.throws(()=>parseBoardArgs(bad),bad.join(' '))
})

test('validatePatch accepts valid status/note/by and rejects invalid inputs',()=>{
  assert.deepEqual(validatePatch({status:'done',note:'  53ade9f  ',by:'vlad'}),{patch:{status:'done',note:'53ade9f',by:'vlad'}})
  assert.deepEqual(validatePatch({status:'new',note:null}),{patch:{status:'new',note:'',by:undefined}})
  assert.ok(validatePatch({status:'unknown'}).error)
  assert.ok(validatePatch({status:'done',note:123}).error)
  assert.ok(validatePatch({status:'done',note:'x'.repeat(1001)}).error)
  assert.ok(validatePatch(null).error)
})

test('board serves HTML, strips base64 from list, serves media and patches Wix CMS',async()=>{
  const wixCalls:{method:string,url:string,body?:unknown}[]=[]
  let storedStatus='new'
  let storedResolution=''
  const send=(async(u:string,init:RequestInit)=>{
    const body=init.body?JSON.parse(init.body as string):undefined
    wixCalls.push({method:init.method!,url:u,body})
    if(u.endsWith('/items/query')){
      return new Response(JSON.stringify({dataItems:[{
        id:'req-1',
        data:{_id:'req-1',_createdDate:{$date:'2026-12-18T21:43:07.331Z'},status:storedStatus,text:'Флаг на Хортице',
          placeLabel:'Хортиця',lat:47.86,lng:35.07,mode:'foot',inputMethod:'voice',audioDurationSec:11.6,
          audioMime:'audio/webm',audioDataUrl:audioUrl,screenshotMime:'image/jpeg',screenshotDataUrl:shotUrl,
          resolution:storedResolution}
      }]}))
    }
    if(init.method==='PATCH'){
      for(const m of body.patch.fieldModifications){
        if(m.fieldPath==='status')storedStatus=m.setFieldOptions.value
        if(m.fieldPath==='resolution')storedResolution=m.setFieldOptions.value
      }
      return new Response(JSON.stringify({dataItem:{id:'req-1',data:{status:storedStatus,claimedBy:'vlad',resolution:storedResolution}}}))
    }
    return new Response('{}',{status:404})
  }) as typeof fetch

  const srv=await listen(wixBackend({limit:20,key:'SECRET_KEY',send}),{by:'vlad'})
  try{
    const html=await (await fetch(srv.base+'/')).text()
    assert.match(html,/Заметки игроков/)
    assert.equal(html.includes('SECRET_KEY'),false,'never expose ZP_NOTES_TOKEN to the browser')

    const list=await (await fetch(srv.base+'/api/requests')).json()
    assert.equal(list.ok,true)
    assert.equal(list.source,'wix')
    assert.equal(list.items.length,1)
    assert.equal(list.items[0].hasAudio,true)
    assert.equal(list.items[0].hasScreenshot,true)
    assert.equal('audioDataUrl' in list.items[0],false)
    assert.equal('screenshotDataUrl' in list.items[0],false)

    const audioRes=await fetch(srv.base+'/api/media/req-1/audio')
    assert.equal(audioRes.status,200)
    assert.equal(audioRes.headers.get('content-type'),'audio/webm')
    assert.deepEqual(new Uint8Array(await audioRes.arrayBuffer()),audioBytes)

    const shotRes=await fetch(srv.base+'/api/media/req-1/screenshot')
    assert.equal(shotRes.status,200)
    assert.equal(shotRes.headers.get('content-type'),'image/jpeg')
    assert.deepEqual(new Uint8Array(await shotRes.arrayBuffer()),shotBytes)

    // Cross-origin PATCH must be blocked.
    const csrf=await fetch(srv.base+'/api/requests/req-1',{
      method:'PATCH',headers:{'content-type':'application/json',origin:'https://evil.example'},
      body:JSON.stringify({status:'done'})
    })
    assert.equal(csrf.status,403)

    // Mark done with a resolution note.
    const patchRes=await fetch(srv.base+'/api/requests/req-1',{
      method:'PATCH',headers:{'content-type':'application/json',origin:srv.base},
      body:JSON.stringify({status:'done',note:'53ade9f'})
    })
    assert.equal(patchRes.status,200)
    const patched=await patchRes.json()
    assert.deepEqual(patched.item,{id:'req-1',status:'done',claimedBy:'vlad',resolution:'53ade9f'})
    assert.equal(wixCalls.filter(c=>c.method==='PATCH').length,1)
  }finally{await srv.close()}
})

test('fileBackend persists checked-off statuses and notes across reloads',async()=>{
  const dir=await mkdtemp(join(tmpdir(),'zp-board-'))
  const file=join(dir,'notes.json')
  await writeFile(file,JSON.stringify([
    {id:'tab-01',status:'new',text:'Тест',placeLabel:'Соборний'},
    {id:'tab-02',status:'new',text:'Нитро',placeLabel:'Дамба'}
  ]),'utf8')
  const srv=await listen(fileBackend(file),{by:'vlad'})
  try{
    const initial=await (await fetch(srv.base+'/api/requests')).json()
    assert.equal(initial.source,'file')
    assert.equal(initial.items.length,2)

    const res=await fetch(srv.base+'/api/requests/tab-01',{
      method:'PATCH',headers:{'content-type':'application/json'},
      body:JSON.stringify({status:'done',note:'проверено'})
    })
    assert.equal(res.status,200)

    const saved=JSON.parse(await readFile(file,'utf8'))
    assert.equal(saved[0].status,'done')
    assert.equal(saved[0].resolution,'проверено')
    assert.equal(saved[0].claimedBy,'vlad')
    assert.equal(saved[1].status,'new')

    const missing=await fetch(srv.base+'/api/requests/nope',{
      method:'PATCH',headers:{'content-type':'application/json'},
      body:JSON.stringify({status:'done'})
    })
    assert.equal(missing.status,404)
  }finally{
    await srv.close()
    await rm(dir,{recursive:true,force:true})
  }
})
