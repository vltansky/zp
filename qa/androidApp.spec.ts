import {deepEqual,equal,match} from 'node:assert/strict'
import {readdirSync,readFileSync} from 'node:fs'
import {test} from 'node:test'
import {androidApk,androidVersion,androidDownload} from '../src/androidApp.ts'
import {supported} from '../src/siteBridge.ts'

test('Android keeps its verified origin while regular tabs migrate',()=>{
  const tab=new Map<string,string>()
  Object.assign(globalThis,{location:{origin:'https://www.vltansky.com'},window:{top:null}})
  Object.assign(window,{top:window})
  visit(phone)
  equal(supported(),true)
  visit(phone,'android-app://com.vltansky.zp/',false,tab)
  equal(supported(),false)
  visit(phone,'',false,tab)
  equal(supported(),false)
  visit(phone,'',true)
  equal(supported(),false)
})

function visit(userAgent:string,referrer='',standalone=false,storage=new Map<string,string>()){
  Object.defineProperty(globalThis,'navigator',{configurable:true,value:{userAgent}})
  Object.assign(globalThis,{document:{referrer},matchMedia:()=>({matches:standalone}),
    sessionStorage:{getItem:(key:string)=>storage.get(key)??null,setItem:(key:string,value:string)=>storage.set(key,value)}})
  return androidDownload()
}
const phone='Mozilla/5.0 (Linux; Android 14) Chrome/130 Mobile'

test('only an Android browser is offered the APK',()=>{
  match(visit(phone),new RegExp('href="'+androidApk.replaceAll('.','\\.')+'"'))
  for(const other of ['Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X)','Mozilla/5.0 (Windows NT 10.0) Chrome/130','Mozilla/5.0 (X11; Linux x86_64)'])
    equal(visit(other),'',other)
})

test('the app itself offers nothing, also after sign-in returns from another page',()=>{
  const tab=new Map<string,string>()
  equal(visit(phone,'android-app://com.vltansky.zp/',false,tab),'')
  equal(visit(phone,'https://accounts.google.com/',false,tab),'')
  equal(visit(phone,'',true),'')
})

test('the link, the published file and android/ agree on the version',()=>{
  deepEqual(readdirSync('public').filter(name=>name.endsWith('.apk')),[androidApk.split('/').at(-1)])
  match(readFileSync('android/app/build.gradle','utf8'),new RegExp("versionName\\s*=?\\s*['\"]"+androidVersion.replaceAll('.','\\.')+"['\"]"))
})
