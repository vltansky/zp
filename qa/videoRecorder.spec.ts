import {test} from 'node:test'
import {deepEqual,equal,match} from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {runInNewContext} from 'node:vm'
import {stripTypeScriptTypes} from 'node:module'
import {filmName,filmSize} from '../src/videoRecorder.ts'

test('a film is at most full HD, keeps the shape of the window and has even sides',()=>{
  deepEqual(filmSize(1920,1080),{width:1920,height:1080})
  deepEqual(filmSize(3840,2160),{width:1920,height:1080})
  deepEqual(filmSize(3440,1440),{width:1920,height:804})
  deepEqual(filmSize(1281,721),{width:1282,height:722})
})

test('the app puts exactly the films of the game into the Videos folder',()=>{
  const rule=/!(\/\^Misto UA .*?\$\/)\.test\(name\)/.exec(readFileSync('desktop/main.mjs','utf8'))![1]
  const ok=(name:string)=>runInNewContext(rule+'.test('+JSON.stringify(name)+')') as boolean
  equal(ok(filmName(new Date(2027,0,2,9,5,7),'mp4')),true)
  equal(filmName(new Date(2027,0,2,9,5,7),'mp4'),'Misto UA 2027-01-02 09-05-07.mp4')
  for(const name of ['Zaporizhzhia-1.png','Misto UA ../x.mp4','Misto UA 1.exe','Misto UA 1.mp4.exe'])equal(ok(name),false)
})

test('only an app that can hand over the sound offers to record',()=>{
  const code=stripTypeScriptTypes(readFileSync('src/appShell.ts','utf8')).replaceAll('export ','')
  const can=(agent:string)=>runInNewContext(code+';recordsVideo()',{navigator:{userAgent:agent}}) as boolean
  deepEqual(['Chrome/156','ZaporizhzhiaDesktop/1.3.0','ZaporizhzhiaDesktop/1.4.0','ZaporizhzhiaDesktop/1.12.0','ZaporizhzhiaDesktop/2.0.0','ZaporizhzhiaApp/1.4.0'].map(can),[false,false,true,true,true,false])
})

test('the page gets itself to record, never the screen',()=>{
  const main=readFileSync('desktop/main.mjs','utf8')
  match(main,/request\.frame!==page\|\|!ours\(request\.securityOrigin\)\|\|!request\.userGesture\)return answer\(null\)/)
  equal(/desktopCapturer/.test(main),false)
})
