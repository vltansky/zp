import {createHash} from 'node:crypto'
import {mkdirSync,readFileSync,readdirSync,writeFileSync} from 'node:fs'
import {dirname,join} from 'node:path'

// A chunk names the chunks it imports. With content hashes in those names one changed line renamed
// 117 of 132 files, and every player downloaded 3.3 MB of the same code after each release. With
// `build.chunkImportMap` chunks ask for lasting names, and the map in the page leads to the files.
//
// That leaves two things to do here:
// - the page's entry has to change with any change of the game, because its name is the release:
//   newRelease.ts, replacedPage.ts, the relay and the statistics compare it;
// - browsers without import maps (Safari before 16.4) get a copy of the code with real names.
const root=import.meta.dirname
const quote=text=>text.replace(/[.*+?^${}()|[\]\\]/g,'\\$&')

/** One short hash of everything the game is built from. */
export function sourceHash(dirs=['account','assets','changes','data','public','src']){
  const hash=createHash('sha256')
  const listed=dirs.flatMap(dir=>readdirSync(join(root,dir),{recursive:true,withFileTypes:true})
    .filter(f=>f.isFile()).map(f=>join(f.parentPath,f.name).slice(root.length+1)))
  const files=readdirSync(root).filter(f=>/\.mjs$|^index\.html$|^pnpm-lock\.yaml$/.test(f))
  for(const file of [...listed,...files].sort())hash.update('\0'+file+'\0').update(readFileSync(join(root,file)))
  return hash.digest('hex').slice(0,12)
}

/** The folder of one release for browsers without import maps. Chunks import each other by `./name`. */
export const plainFolder=entry=>'old-'+/index-([\w-]{8})\.js$/.exec(entry)[1]

/** A chunk for that folder: lasting names become the names of the files. */
export function plainChunk(code,names,folder){
  return code.replace(new RegExp('(assets/|\\./)('+[...names.keys()].map(quote).join('|')+')','g'),(_all,from,name)=>{
    const file=names.get(name)
    return from==='./'||!file.endsWith('.js')?from+file:from+folder+'/'+file
  })
}

/** The page: the first `assets/index-*.js` in it must be the file, never its lasting name. */
export function stablePage(html,entry,folder){
  const map=/<script type="importmap">(.*?)<\/script>/s.exec(html)
  const tag=new RegExp('<script type="module"[^>]* src="[^"]*/assets/'+quote(entry)+'"></script>').exec(html)
  if(!map||!tag||map.index>tag.index)throw Error('The page needs its import map before the entry script')
  const {imports}=JSON.parse(map[1])
  const safe='{"imports":{'+Object.entries(imports).map(([name,file])=>
    JSON.stringify(name).replace('/index-','/\\u0069ndex-')+':'+JSON.stringify(file)).join(',')+'}}'
  const plain=tag[0].replace('/assets/','/assets/'+folder+'/').replace('</script>','<\\/script>')
  // An old browser opens a comment here, and it swallows the script meant for the others.
  const choose='<script>if(!(HTMLScriptElement.supports&&HTMLScriptElement.supports("importmap")))document.write('+
    "'"+plain+"<!--'"+')</script>'
  return html.replace(map[0],()=>'<script type="importmap">'+safe+'</script>').replace(tag[0],()=>choose+tag[0]+'<!---->')
}

export const stableChunks={
  name:'stable-chunks',
  apply:'build',
  config(){return {build:{chunkImportMap:true}}},
  // Keep a trace of every change in the entry, or a release of one lazy chunk would go unnoticed.
  transform(code,id){
    if(id.endsWith('/src/launch.ts'))return {code:code+'\ndocument.documentElement.dataset.sources='+JSON.stringify(sourceHash())+'\n',map:null}
  },
  writeBundle:{order:'post',sequential:true,handler({dir},bundle){
    const entry=Object.values(bundle).find(c=>c.type==='chunk'&&c.isEntry&&c.facadeModuleId?.endsWith('/index.html'))
    const name=entry.fileName.slice('assets/'.length),folder=plainFolder(name),page=join(dir,'index.html')
    const html=readFileSync(page,'utf8')
    const {imports}=JSON.parse(readFileSync(join(dir,'importmap.json'),'utf8'))
    const names=new Map(Object.entries(imports).map(pair=>pair.map(path=>path.split('/').pop())))
    writeFileSync(page,stablePage(html,name,folder))
    for(const file of names.values()){
      if(!file.endsWith('.js'))continue
      const to=join(dir,'assets',folder,file)
      mkdirSync(dirname(to),{recursive:true})
      writeFileSync(to,plainChunk(readFileSync(join(dir,'assets',file),'utf8'),names,folder))
    }
  }}
}
