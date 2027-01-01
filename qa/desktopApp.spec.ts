import {deepEqual,equal,match,ok} from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {stripTypeScriptTypes} from 'node:module'
import {test} from 'node:test'
import {runInNewContext} from 'node:vm'

const code=(name:string)=>stripTypeScriptTypes(readFileSync(`src/${name}.ts`,'utf8')).replace(/^import .*$/gm,'').replaceAll('export ','')
const main=readFileSync('desktop/main.mjs','utf8')
const chrome='Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/156.0.0.0 Safari/537.36'
const read=(userAgent:string)=>runInNewContext(code('appShell')+code('playerSave')+'\n;[insideDesktopApp(),insideIosApp(),accountsEnabled].join()',
  {navigator:{userAgent},location:new URL('https://www.vltansky.com/zp/'),URLSearchParams,__ZP_WIX_ACCOUNT__:true,__ZP_WIX_HOSTED__:true})

test('the app signs in since 1.1, the first release stays a guest and the browser is unchanged',()=>{
  const name=main.match(/' (Zaporizhzhia\w+\/)'\+app\.getVersion/)![1]
  equal(read(chrome+' '+name+'1.0.0'),'true,false,false')
  for(const version of ['1.1.0','1.10.0','2.0.0'])equal(read(chrome+' '+name+version),'true,false,true')
  equal(read(chrome+' ZaporizhzhiaApp/1.1.0'),'false,true,false')
  equal(read(chrome),'false,false,true')
})

test('the window keeps the game apart from the computer',()=>{
  match(main,/contextIsolation:true,sandbox:true,nodeIntegration:false/)
  // Only the address tests of the app itself: a look-alike host or another page of the site is outside.
  const lines=main.match(/^const (?:site|ours|inGame)=.*$/gm)!.join('\n')
  const inGame=(url:string)=>runInNewContext(lines+`\n;inGame(${JSON.stringify(url)})`,{URL})
  deepEqual(['https://www.vltansky.com/zp/','https://www.vltansky.com/zp/changelog/','https://www.vltansky.com/','http://www.vltansky.com/zp/','https://www.vltansky.com.example.com/zp/','https://t.me/gta_zp','file:///etc/passwd','x'].map(inGame),
    [true,true,false,false,false,false,false,false])
})

test('the desktop app shares the name of the phone apps and packs every file it opens',()=>{
  const {build}=JSON.parse(readFileSync('desktop/package.json','utf8'))
  equal(build.appId,'com.vltansky.zp')
  for(const [,file] of main.matchAll(/loadFile\('([^']+)'/g))ok(build.files.includes(file),file)
  ok(build.files.includes('main.mjs'))
  for(const [,file] of main.matchAll(/from '\.\/([^']+)'/g))ok(build.files.includes(file),file)
})
