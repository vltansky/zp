import {basename,join} from 'node:path'
import {writeFileSync} from 'node:fs'

// Errors in the published game name a minified chunk and a position that moves
// with every build. This writes a small index, one per build, that turns such a
// position back into the source file and line. The page fetches it only after an
// error. Source maps themselves stay unpublished: they are hundreds of times larger.
const base64='ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/'
function vlq(text){
  const out=[]
  let shift=0,value=0
  for(const char of text){
    const digit=base64.indexOf(char),more=digit&32
    value+=(digit&31)<<shift
    if(more){shift+=5;continue}
    out.push(value&1?-(value>>1):value>>1)
    value=0;shift=0
  }
  return out
}
const b36=n=>n.toString(36)

// assets/main-CwHpO9yG.js -> main. The hash is eight base64url characters, which may include - and _.
// The whole file name, hash included: two chunks can share a name, as the two model-*.js do.
const chunkName=file=>basename(file).replace(/\.map$/,'').replace(/\.js$/,'')

export function sourceName(source){
  let name=source.replace(/^(\.\.\/)+/,'').replace(/\?.*$/,'')
  name=name.replace(/^.*?node_modules\/(?:\.pnpm\/[^/]+\/node_modules\/)?/,'npm/')
  name=name.replace(/^.*?\/(src|assets)\//,'$1/')
  return name
}

// Text: source names, one per line, a blank line, then one line per chunk:
//   chunk|segments of line 1;segments of line 2
// A segment is col,file in base 36. Columns count from the previous segment of the line.
export function faultIndex(maps){
  const chunks=new Map()
  for(const {file,map} of maps){
    const lines=[]
    let source=0,line=0
    for(const text of map.mappings.split(';')){
      let column=0
      const segments=[]
      let previous
      for(const part of text.split(',')){
        if(!part)continue
        const d=vlq(part)
        column+=d[0]
        if(d.length<4)continue
        source+=d[1];line+=d[2]
        const name=sourceName(map.sources[source]??'')
        if(previous&&previous[1]===name)continue
        previous=[column,name,line+1]
        segments.push(previous)
      }
      lines.push(segments)
    }
    chunks.set(chunkName(file),lines)
  }
  const names=[...new Set([...chunks.values()].flat(2).map(s=>s[1]))].sort()
  const id=new Map(names.map((name,i)=>[name,i]))
  let out=names.join('\n')+'\n\n'
  for(const [chunk,lines] of [...chunks].sort()){
    out+=chunk+'|'+lines.map(segments=>{
      let prevFile,prevLine=0,prevColumn=0
      return segments.map(([column,file,line])=>{
        const columnText=b36(column-prevColumn)
        prevColumn=column
        prevFile=file
        return columnText+','+b36(id.get(file))
      }).join(' ')
    }).join(';')+'\n'
  }
  return out
}

export function faultMap(){
  return {
    name:'fault-map',
    apply:'build',
    generateBundle:{order:'post',handler(_options,bundle){
      const maps=new Map()
      for(const item of Object.values(bundle)){
        if(item.type==='asset'&&item.fileName.endsWith('.js.map')){
          maps.set(chunkName(item.fileName),{file:item.fileName,map:JSON.parse(String(item.source))})
          delete bundle[item.fileName]
        }else if(item.type==='chunk'&&item.map&&item.map.mappings&&!maps.has(chunkName(item.fileName))){
          maps.set(chunkName(item.fileName),{file:item.fileName,map:item.map})
        }
      }
      if(!maps.size)return
      this.emitFile({type:'asset',name:'faults.txt',source:faultIndex([...maps.values()])})
    }},
    // The page is already in the bundle here. Its meta tag names the index of this build.
    writeBundle:{order:'post',handler(options,bundle){
      const found=Object.values(bundle).find(item=>item.type==='asset'&&/^assets\/faults-[\w-]+\.txt$/.test(item.fileName))
      if(!found)return
      for(const page of Object.values(bundle)){
        if(page.type!=='asset'||!page.fileName.endsWith('.html'))continue
        const html=String(page.source)
        if(!html.includes('<meta name="zp-requests"')||html.includes('zp-faults'))continue
        writeFileSync(join(options.dir,page.fileName),html.replace('<meta name="zp-requests"',
          '<meta name="zp-faults" content="/zp/'+found.fileName+'"><meta name="zp-requests"'))
      }
    }}
  }
}
