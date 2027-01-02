import {test} from 'node:test'
import {deepEqual,equal,throws} from 'node:assert/strict'
import {approved,artifactPair,parseArgs,trustedRun} from '../tools/desktopRelease.mjs'
import {requireGatekeeper} from '../tools/desktopMac.mjs'
import {button,feed} from '../tools/desktopFeed.mjs'
import {readFileSync} from 'node:fs'

test('versions produce exact filenames and cannot inject arguments or paths',()=>{
  deepEqual(parseArgs(['1.4.0']).files,['MistoUA-1.4.0-mac.dmg','MistoUA-1.4.0-win.exe','MistoUA-1.4.0-mac.zip'])
  for(const args of [[],['../1.3.0'],['1.3.0','--yes'],['1.3.0','--publish','--check']])throws(()=>parseArgs(args))
})

test('only trusted Desktop app runs from main may be signed',()=>{
  const run={head_repository:{full_name:'vltansky/zp'},head_branch:'main',head_sha:'a'.repeat(40),
    event:'workflow_dispatch',path:'.github/workflows/desktop.yml',conclusion:'success'}
  equal(trustedRun(run),true)
  for(const change of [{event:'push'},{event:'pull_request'},{head_branch:'feature'},{conclusion:'failure'},{path:'other.yml'},{head_repository:null}]){
    equal(trustedRun({...run,...change}),false)
  }
})

test('reject missing, ambiguous, expired or undigested CI artifacts',()=>{
  const mac={name:'mac',id:9,expired:false,digest:'sha256:'+'a'.repeat(64)}
  const win={...mac,name:'windows',id:10}
  deepEqual(artifactPair([win,mac]),[mac,win])
  for(const pair of [[mac],[mac,mac,win],[mac,{...win,expired:true}],[win,{...mac,digest:''}]])throws(()=>artifactPair(pair))
})

test('Gatekeeper must accept with a notarized Developer ID',()=>{
  requireGatekeeper('file: accepted\nsource=Notarized Developer ID')
  throws(()=>requireGatekeeper('file: accepted\nsource=Developer ID'))
  throws(()=>requireGatekeeper('file: rejected\nsource=Notarized Developer ID'))
})

test('no default, piped or generic confirmation can authorize publication',async()=>{
  const tag='apps-1.3.0'
  equal(await approved(tag,false,()=>{throw Error('must not read piped input')}),false)
  for(const input of ['','yes','apps-1.2.0','apps-1.3.0 '])equal(await approved(tag,true,async()=>input),false)
  equal(await approved(tag,true,async()=>tag),true)
})

test('a fresh build waits for its own dispatch and never selects a previous run',async()=>{
  const {buildDesktop}=await import('../tools/desktopRelease.mjs')
  const sha='a'.repeat(40)
  const finished={head_repository:{full_name:'vltansky/zp'},head_branch:'main',head_sha:sha,
    event:'workflow_dispatch',id:123,path:'.github/workflows/desktop.yml',conclusion:'success'}
  const calls:string[][]=[]
  const invoke=(cmd:string,args:string[])=>{
    calls.push([cmd,...args])
    if(args.includes('POST'))return '{"workflow_run_id":123}'
    if(args.includes('watch'))return ''
    return JSON.stringify(finished)
  }
  equal(buildDesktop(sha,invoke),123)
  equal(calls.length,3)
  equal(calls[0].includes('ref=main'),true)
  equal(calls[0].includes('repos/vltansky/zp/actions/workflows/desktop.yml/dispatches'),true)
  equal(calls[1].includes('--exit-status'),true)
  equal(calls[1].includes('123'),true)
  equal(calls[2].includes('repos/vltansky/zp/actions/runs/123'),true)
  throws(()=>buildDesktop('b'.repeat(40),invoke))
  throws(()=>buildDesktop(sha,()=> '{}'))
  finished.id=456
  throws(()=>buildDesktop(sha,invoke))
})

test('installed apps and the button offer the same release',()=>{
  const page=readFileSync('src/desktopDownload.ts','utf8')
  const version=/desktopVersion='([^']+)'/.exec(page)![1],file=/desktopFile='([^']+)'/.exec(page)![1]
  for(const [list,end] of [['latest.yml','win.exe'],['latest-mac.yml',file==='MistoUA'?'mac.zip':'mac.dmg']]){
    const {version:offered,files,sha512}=JSON.parse(readFileSync('public/app/'+list,'utf8'))
    equal(offered,version)
    equal(files[0].url,`https://github.com/vltansky/zp/releases/download/apps-${version}/${file}-${version}-${end}`)
    equal(files[0].sha512,sha512)
    equal(Buffer.from(sha512,'base64').length,64)
  }
  // The address is baked into every installed app.
  deepEqual(JSON.parse(readFileSync('desktop/package.json','utf8')).build.publish,{provider:'generic',url:'https://www.vltansky.com/zp/app/'})
})

test('after a release the button gets its version, name and sizes',()=>{
  const next=button(readFileSync('src/desktopDownload.ts','utf8'),'1.4.0',{windows:114,mac:241})
  for(const part of ["desktopVersion='1.4.0'","desktopFile='MistoUA'","name:'Windows',size:114,file:'win.exe'","name:'Mac',size:241,file:'mac.dmg'"])equal(next.includes(part),true,part)
  throws(()=>button('','1.4.0',{windows:1,mac:1}))
  equal(JSON.parse(feed('1.4.0',{name:'MistoUA-1.4.0-win.exe',sha512:'x',size:1},'')).files[0].url,'https://github.com/vltansky/zp/releases/download/apps-1.4.0/MistoUA-1.4.0-win.exe')
})
