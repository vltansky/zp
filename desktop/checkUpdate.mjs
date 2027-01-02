// The check in .github/workflows/desktop.yml: an installed app finds a newer version on a local list,
// fetches it while the game is open and replaces itself after the game is closed. Not in the app.
//   node checkUpdate.mjs <installed app> <file with the newer version>
import {spawn} from 'node:child_process'
import {createHash} from 'node:crypto'
import {createServer} from 'node:http'
import {createReadStream,readFileSync,statSync} from 'node:fs'
import {basename,join} from 'node:path'

const [installed,file]=process.argv.slice(2),mac=process.platform==='darwin',name=encodeURIComponent(basename(file))
const program=mac?join(installed,'Contents/MacOS/Misto UA'):join(installed,'Misto UA.exe')
const size=statSync(file).size,sha512=createHash('sha512').update(readFileSync(file)).digest('base64')
// Whatever installs the newer version writes every file anew.
const stamp=()=>{try{const s=statSync(program);return s.ino+' '+s.ctimeMs}catch{return ''}}
const wait=ms=>new Promise(r=>setTimeout(r,ms))
const until=async(what,test,ms)=>{
  for(const end=Date.now()+ms;Date.now()<end;await wait(1000))if(test()){console.log('ok:',what);return}
  throw Error('Did not happen: '+what)
}

let fetched=false
const server=createServer((ask,answer)=>{
  console.log(ask.method,ask.url)
  if(ask.url.startsWith('/latest')){
    answer.end(JSON.stringify({version:'99.0.0',files:[{url:name,sha512,size}],path:name,sha512,releaseDate:new Date().toISOString()}))
  }else{
    answer.setHeader('content-length',size)
    answer.on('finish',()=>{fetched=true})
    createReadStream(file).pipe(answer)
  }
}).listen(8799,'127.0.0.1')

const before=stamp(),app=spawn(program,{stdio:'inherit'})
let closed=false
app.on('exit',code=>{closed=true;console.log('closed',code)})
await until('the app fetched the newer version',()=>fetched,180_000)
// The checksum, and on the Mac the signature, are compared now.
await wait(mac?60_000:15_000)
if(stamp()!==before||closed)throw Error('The app must not change or close while the player is in the game')
// As a player does: ⌘Q on the Mac, the cross of the window on Windows.
if(mac)spawn('osascript',['-e','tell application id "com.vltansky.zp" to quit'],{stdio:'inherit'})
else spawn('taskkill',['/PID',String(app.pid)],{stdio:'inherit'})
const asked=Date.now()
// The test Mac draws a frame for seconds, and the window leaves full screen first.
await until('the app closed',()=>closed,150_000)
console.log('closing took',Date.now()-asked,'ms')
await until('the newer version is in its place',()=>stamp()&&stamp()!==before,120_000)
server.close()
process.exit()
