// Local preview PNGs are disposable. Only the fresh verification path can
// supply evidence for publication. A changed reference needs a new sheet,
// not another rendering of a matching game frame.
import assert from 'node:assert/strict'
import {constants,copyFileSync,existsSync,readFileSync,renameSync,writeFileSync} from 'node:fs'
import {basename,join} from 'node:path'
import {fileHash} from './placeBuild.mjs'

export function previewSelection(views,viewIds){
  if(viewIds===undefined)return views
  assert.ok(Array.isArray(viewIds)&&viewIds.length,'Specify preview --view <id>')
  const ids=new Set(viewIds),selected=views.filter(v=>ids.has(v.id))
  assert.equal(selected.length,ids.size,'Unknown preview view. Check poses.json')
  return selected
}

export function previewCache(dir,folder,base,build,views){
  const index=join(dir,'preview-cache.json')
  const signature=JSON.stringify([build.key,build.sha256,base.sha256,base.views,
    ...['placeCapture','live','harness'].map(name=>fileHash(join(import.meta.dirname,name+'.mjs')))])
  const entries=new Map(),reused=new Map()
  if(existsSync(index)){
    try{
      const data=JSON.parse(readFileSync(index,'utf8'))
      if(data.signature===signature)for(const item of data.frames)entries.set(item.row.id,item)
    }catch(e){
      if(!(e instanceof SyntaxError||e instanceof TypeError||e.code==='ENOENT'))throw e
    }
  }
  for(const {id} of views){
    const item=entries.get(id)
    if(!item||!/^preview-[A-Za-z0-9]+$/.test(item.folder))continue
    const path=join(folder,id+'.png')
    try{
      copyFileSync(join(dir,item.folder,id+'.png'),path,constants.COPYFILE_FICLONE)
      if(fileHash(path)===item.row.sha256)reused.set(id,item.row)
    }catch(e){if(e.code!=='ENOENT')throw e}
  }
  return {
    reused,
    pending:views.filter(v=>!reused.has(v.id)),
    save(rows){
      for(const row of rows)entries.set(row.id,{folder:basename(folder),row})
      const temp=join(folder,'cache.tmp')
      writeFileSync(temp,JSON.stringify({signature,frames:[...entries.values()]}))
      renameSync(temp,index)
    }
  }
}
