// Keep signing on the release Mac. Only the app archive and disk image go to Apple.
import {spawnSync} from 'node:child_process'
import {existsSync,mkdtempSync,rmdirSync,readFileSync,rmSync,writeFileSync} from 'node:fs'
import {tmpdir} from 'node:os'
import {join} from 'node:path'

const profile=['--keychain-profile','zp-notary']
const bundle='Misto UA.app'
export function run(command,args,stdout='pipe'){
  const result=spawnSync(command,args,{stdio:['ignore',stdout,'pipe'],encoding:'utf8',maxBuffer:16*1024*1024})
  if(result.error)throw result.error
  // Never echo arguments or identity listings, even on failed keychain lookups.
  if(result.status!==0&&command==='security')throw Error('Could not list local signing identities.')
  if(result.status!==0)throw Error(command+' failed: '+(result.stderr?.trim()||result.signal||result.status))
  // codesign and spctl report successful assessments on stderr. Keep warnings out of JSON and git data.
  if(command==='codesign'||command==='spctl')return [result.stdout,result.stderr].filter(Boolean).join('\n').trim()
  return result.stdout?.trim()??''
}

export function signingIdentity(){
  if(process.platform!=='darwin'||process.env.CI)throw Error('Run signing locally on macOS.')
  const list=run('security',['find-identity','-v','-p','codesigning'])
  const ids=[...list.matchAll(/\b([\da-f]{40}) "Developer ID Application: .*? \(([A-Z0-9]{10})\)"/gi)]
  if(!ids.length)throw Error('Create a Developer ID Application certificate in Xcode > Settings > Accounts > Manage Certificates.')
  if(ids.length!==1)throw Error('Multiple Developer ID Application identities. Select a single signing identity in Keychain before continuing.')
  run('xcrun',['notarytool','history',...profile],'ignore')
  return {hash:ids[0][1],team:ids[0][2]}
}

function mounted(image,readonly,action){
  const mount=mkdtempSync(join(tmpdir(),'zp-mount-'))
  run('hdiutil',['attach',image,'-nobrowse','-mountpoint',mount,...(readonly?['-readonly']:[])])
  // A failed detach must never lead to recursive cleanup inside a mounted volume.
  try{return action(join(mount,bundle))}
  finally{
    run('hdiutil',['detach',mount])
    if(existsSync(mount))rmdirSync(mount)
  }
}

export function checkBundle(app,version){
  const info=join(app,'Contents/Info.plist')
  for(const [key,expected] of [['CFBundleIdentifier','com.vltansky.zp'],['CFBundleShortVersionString',version],['CFBundleExecutable','Misto UA']]){
    if(run('plutil',['-extract',key,'raw',info])!==expected)throw Error('Unexpected '+key)
  }
  run('lipo',[join(app,'Contents/MacOS/Misto UA'),'-verify_arch','arm64','x86_64'])
  run('codesign',['--verify','--deep','--strict',app])
}

function notarize(upload,target){
  console.log('Submitting to Apple:',upload)
  const result=JSON.parse(run('xcrun',['notarytool','submit',upload,...profile,'--wait','--no-progress','--output-format','json']))
  if(result.status!=='Accepted'){
    if(result.id)console.error(run('xcrun',['notarytool','log',result.id,...profile]))
    throw Error('Notarization failed: '+result.status)
  }
  console.log('notarization successful',result.id)
  run('xcrun',['stapler','staple',target])
  run('xcrun',['stapler','validate',target])
}

export function requireGatekeeper(result){
  if(!/: accepted$/m.test(result)||!/^source=Notarized Developer ID$/m.test(result))throw Error('Unexpected Gatekeeper assessment: '+result)
}

export function verifyMac(dmg,update,version,team){
  const dir=mkdtempSync(join(tmpdir(),'zp-verify-'))
  const app=join(dir,bundle),next=join(dir,'update',bundle)
  try{
    mounted(dmg,true,source=>run('ditto',[source,app]))
    run('ditto',['-x','-k',update,join(dir,'update')])
    for(const copy of [app,next])checkBundle(copy,version)
    for(const target of [dmg,app,next]){
      run('codesign',['--verify','--strict',target])
      const details=run('codesign',['-dv','--verbose=4',target])
      if(!details.split('\n').includes('TeamIdentifier='+team))throw Error('Unexpected signing team')
      run('xcrun',['stapler','validate',target])
      const mode=target===dmg?['open','--context','context:primary-signature']:['exec']
      requireGatekeeper(run('spctl',['-a','-vv','-t',...mode,target]))
      console.log(target,'accepted, source=Notarized Developer ID')
    }
  }finally{rmSync(dir,{recursive:true})}
}

/** The installed app takes its next version from `update`, a zip of the same signed app. */
export function signMac(input,output,update,version,identity,entitlements){
  const dir=mkdtempSync(join(tmpdir(),'zp-sign-'))
  const app=join(dir,bundle),working=join(dir,'working.dmg'),zip=join(dir,'app.zip')
  const plist=join(dir,'entitlements.plist')
  try{
    writeFileSync(plist,entitlements)
    run('hdiutil',['convert',input,'-format','UDRW','-o',working,'-quiet'])
    mounted(working,false,source=>{
      run('ditto',[source,app])
      checkBundle(app,version)
      const original=readFileSync(join(app,'Contents/Resources/app.asar'))
      const sign=(target,...options)=>run('codesign',['--force','--timestamp','--sign',identity.hash,...options,target])
      const fw=join(app,'Contents/Frameworks')
      const electron='Electron Framework.framework/Versions/A/'
      // Seal nested binaries first. An Electron upgrade adding unsigned code must fail strict verification.
      for(const path of ['Libraries/libffmpeg.dylib','Libraries/libvk_swiftshader.dylib','Helpers/app_shim_loader','Helpers/chrome_crashpad_handler']){
        sign(join(fw,electron,path),'--options','runtime')
      }
      for(const path of ['Squirrel.framework/Versions/A/Resources/ShipIt','Electron Framework.framework','Mantle.framework','ReactiveObjC.framework','Squirrel.framework']){
        sign(join(fw,path),'--options','runtime')
      }
      for(const suffix of ['',' (GPU)',' (Plugin)',' (Renderer)']){
        sign(join(fw,'Misto UA Helper'+suffix+'.app'),'--options','runtime','--entitlements',plist)
      }
      sign(app,'--options','runtime','--entitlements',plist)
      checkBundle(app,version)
      run('ditto',['-c','-k','--keepParent',app,zip])
      notarize(zip,app)
      run('ditto',['-c','-k','--sequesterRsrc','--keepParent',app,update])
      // Replace only the app in our converted copy, retaining the volume icon and Finder layout.
      rmSync(source,{recursive:true})
      run('ditto',[app,source])
      if(!original.equals(readFileSync(join(source,'Contents/Resources/app.asar'))))throw Error('Game payload changed')
      checkBundle(source,version)
      run('xcrun',['stapler','validate',source])
    })
    run('hdiutil',['convert',working,'-format','UDZO','-o',output,'-quiet'])
    run('codesign',['--force','--timestamp','--sign',identity.hash,output])
    notarize(output,output)
    verifyMac(output,update,version,identity.team)
  }finally{rmSync(dir,{recursive:true})}
}
