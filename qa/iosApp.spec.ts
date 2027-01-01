import {equal,match,ok} from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {stripTypeScriptTypes} from 'node:module'
import {test} from 'node:test'
import {runInNewContext} from 'node:vm'

const code=(name:string)=>stripTypeScriptTypes(readFileSync(`src/${name}.ts`,'utf8')).replace(/^import .*$/gm,'').replaceAll('export ','')
const safari='Mozilla/5.0 (iPhone; CPU iPhone OS 26_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) '
const read=(userAgent:string)=>runInNewContext(code('appShell')+code('playerSave')+'\n;[insideIosApp(),accountsEnabled,hostedAccounts].join()',
  {navigator:{userAgent},location:new URL('https://www.vltansky.com/zp/'),URLSearchParams,__ZP_WIX_ACCOUNT__:true,__ZP_WIX_HOSTED__:true})

test('the iPhone app plays as a guest, while the same site in Safari keeps sign-in',()=>{
  const app=readFileSync('ios/Zaporizhzhia/GameViewController.swift','utf8').match(/applicationNameForUserAgent = "(\w+\/)/)![1]
  equal(read(safari+'Mobile/15E148 '+app+'1.0.0'),'true,false,false')
  equal(read(safari+'Version/26.1 Mobile/15E148 Safari/604.1'),'false,true,true')
})

test('the app asks for what the game uses, in both languages',()=>{
  const info=readFileSync('ios/Info.plist','utf8'),swift=readFileSync('ios/Zaporizhzhia/GameViewController.swift','utf8')
  for(const language of ['uk','en']){
    const names=readFileSync(`ios/Zaporizhzhia/${language}.lproj/InfoPlist.strings`,'utf8'),texts=readFileSync(`ios/Zaporizhzhia/${language}.lproj/Localizable.strings`,'utf8')
    for(const key of info.match(/NS\w+UsageDescription/g)!)match(names,new RegExp(`"${key}" = ".{20,}";`),language)
    for(const [,key] of swift.matchAll(/NSLocalizedString\("(\w+)"/g))ok(texts.includes(`"${key}" = `),language+' '+key)
  }
})

test('the iOS and Android apps share one name',()=>{
  match(readFileSync('ios/Zaporizhzhia.xcodeproj/project.pbxproj','utf8'),/PRODUCT_BUNDLE_IDENTIFIER = com\.vltansky\.zp;/)
  match(readFileSync('android/app/build.gradle','utf8'),/applicationId = 'com\.vltansky\.zp'/)
})
