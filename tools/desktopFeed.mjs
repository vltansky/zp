// After a release is public: the two lists that installed apps read (desktop/main.mjs) and the button
// «Встановити гру». They change together, in the checkout where the release was made.
import {createHash} from 'node:crypto'
import {createReadStream,readFileSync,statSync,writeFileSync} from 'node:fs'
import {basename} from 'node:path'

const root=new URL('../',import.meta.url)
const page=new URL('src/desktopDownload.ts',root)

async function sha512(file){
  const hash=createHash('sha512')
  for await(const data of createReadStream(file))hash.update(data)
  return hash.digest('base64')
}

/** One list for electron-updater. JSON is YAML too, and quotes need no care this way. */
export const feed=(version,{name,sha512,size},releaseDate)=>JSON.stringify({version,
  files:[{url:'https://github.com/vltansky/zp/releases/download/apps-'+version+'/'+name,sha512,size}],path:name,sha512,releaseDate},null,2)+'\n'

/** src/desktopDownload.ts with the version and the sizes of the card. */
export function button(source,version,sizes){
  const put=(text,rule,value)=>{
    if(!rule.test(text))throw Error('src/desktopDownload.ts changed: '+rule)
    return text.replace(rule,(_all,before,after)=>before+value+after)
  }
  let text=put(source,/(desktopVersion=')[^']*(')/,version)
  text=put(text,/(desktopFile=')[^']*(')/,'MistoUA')
  for(const system of ['windows','mac'])text=put(text,new RegExp('('+system+":\\{[^}]*size:)\\d+()"),sizes[system])
  return text
}

export async function switchGame(version,{mac,windows,update},date=new Date().toISOString()){
  const mb=file=>Math.round(statSync(file).size/1e6)
  const next=button(readFileSync(page,'utf8'),version,{windows:mb(windows),mac:mb(mac)})
  for(const [list,file] of [['latest.yml',windows],['latest-mac.yml',update]]){
    writeFileSync(new URL('public/app/'+list,root),feed(version,{name:basename(file),sha512:await sha512(file),size:statSync(file).size},date))
  }
  writeFileSync(page,next)
}
