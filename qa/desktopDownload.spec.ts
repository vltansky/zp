import {equal,match} from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {test} from 'node:test'
import {desktopFile,desktopSystem,desktopVersion,installer} from '../src/desktopDownload.ts'

function on(userAgent:string,{touch=0,standalone=false}={}){
  Object.defineProperty(globalThis,'navigator',{configurable:true,value:{userAgent,maxTouchPoints:touch}})
  Object.assign(globalThis,{matchMedia:()=>({matches:standalone})})
  return desktopSystem()
}
const windows='Mozilla/5.0 (Windows NT 10.0; Win64; x64) Chrome/156',mac='Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) Chrome/156'

test('only computers the app is made for are offered it',()=>{
  equal(on(windows),'windows')
  equal(on(windows,{touch:10}),'windows','a laptop with a touch screen')
  equal(on(mac),'mac')
  equal(on(mac,{touch:5}),undefined,'an iPad')
  for(const other of ['Mozilla/5.0 (X11; Linux x86_64) Chrome/156','Mozilla/5.0 (Linux; Android 14) Chrome/156 Mobile','Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X)'])
    equal(on(other),undefined,other)
})

test('the app itself and an installed page offer nothing',()=>{
  for(const own of [windows,mac])equal(on(own+' ZaporizhzhiaDesktop/1.3.0'),undefined)
  equal(on(windows,{standalone:true}),undefined)
})

test('the links follow the file names of the build',()=>{
  const {version,build}=JSON.parse(readFileSync('desktop/package.json','utf8'))
  equal(build.artifactName,'MistoUA-${version}-${os}.${ext}')
  equal(desktopFile,Number(desktopVersion.split('.')[1])<4?'Zaporizhzhia':'MistoUA')
  for(const [id,file] of [['windows','win.exe'],['mac','mac.dmg']] as const)
    equal(installer(id),`https://github.com/vltansky/zp/releases/download/apps-${desktopVersion}/${desktopFile}-${desktopVersion}-${file}`)
  // The app may be built ahead of its release, never behind it.
  match([desktopVersion,version].sort((a,b)=>a.localeCompare(b,'en',{numeric:true}))[1],new RegExp('^'+version.replaceAll('.','\\.')+'$'))
})
