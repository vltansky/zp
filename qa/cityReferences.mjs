// Local catalogues are attached to the reference archive, never to a Git branch.
// A sidecar may describe several façades on the same photograph. Observations
// are only compared with the game after review and submission to qa/seen/.
import {execFileSync} from 'node:child_process'
import {existsSync,readdirSync,readFileSync,realpathSync,statSync} from 'node:fs'
import {join,resolve,sep} from 'node:path'
import {digest} from './fieldPack.ts'
import facades from './facadePhotos.json' with {type:'json'}
import photos from './periodPhotos.json' with {type:'json'}

export function archives(folder){
  const paths=execFileSync('git',['worktree','list','--porcelain','-z'],{encoding:'utf8',cwd:import.meta.dirname})
    .split('\0').filter(s=>s.startsWith('worktree ')).map(s=>join(s.slice(9),'references'))
  if(folder&&!existsSync(folder))throw Error('Missing --refs directory: '+folder)
  return [...new Set([folder,process.env.ZP_REFERENCES,resolve(import.meta.dirname,'../references'),...paths]
    .filter(p=>p&&existsSync(p)).map(p=>realpathSync(p)))]
}

function local(root,file,hash){
  const path=resolve(root,file)
  if(!path.startsWith(root+sep))throw Error('File outside reference archive: '+file)
  if(!existsSync(path))return
  const real=realpathSync(path)
  if(!real.startsWith(root+sep)||!statSync(real).isFile())throw Error('Invalid local reference: '+file)
  if(hash&&digest(readFileSync(real))!==hash)return
  return real
}

const text=s=>typeof s==='string'&&s.trim()
function captureDate(value){
  if(!text(value)||!/^\d{4}(-\d\d){0,2}$/.test(value))return false
  const date=new Date(value)
  return Number.isFinite(+date)&&date.toISOString().startsWith(value)
}
export function indexPhotos(roots,selected){
  const byWay=new Map()
  for(const root of roots)for(const name of readdirSync(root).sort()){
    if(!name.endsWith('.refs.json'))continue
    const file=local(root,name)
    const entries=JSON.parse(readFileSync(file,'utf8'))
    if(!Array.isArray(entries))throw Error('Expected an array of photographs in '+file)
    for(const item of entries){
      const {source,captured,rights,at,heading,visible,file:photo}=item
      if(!text(source)||!text(rights)||!captureDate(captured)||
        !Array.isArray(visible)||!visible.length||photo!==undefined&&!text(photo)||
        at!==undefined&&(!Array.isArray(at)||at.length!==2||!at.every(Number.isFinite))||
        heading!==undefined&&(!Number.isFinite(heading)||heading<0||heading>=360))
        throw Error('Invalid photograph in '+file)
      for(const {way,side,occluded,findings} of visible){
        if(!Number.isSafeInteger(way)||way===0||!text(side)||!text(occluded)&&!text(findings))
          throw Error('Expected way, side and findings or occluded in '+file)
        if(!selected.has(way))continue
        const record={source,captured,rights,at,heading,side,occluded,findings,manifest:file,
          file:photo,local:photo?local(root,photo):undefined}
        if(!byWay.has(way))byWay.set(way,[])
        byWay.get(way).push(record)
      }
    }
  }
  return byWay
}

// Match the reviewed shell key, including a footprint checksum. A photo for
// another part of a split relation must never be promoted by way ID alone.
export function periodPhotos(roots,key){
  return photos.filter(p=>p.key===key).map(p=>{
    for(const root of roots){
      const path=p.file&&local(root,p.file,p.sha256)
      if(path)return {...p,local:path}
    }
    return p
  })
}

// These matches can be later than 2016. Preserve the associated credit and
// never infer the capture date from the name or the date of publication.
export function facadePhotos(roots,way){
  return facades.extras.filter(p=>p.building===way).map(p=>{
    const candidates=p.collection?[join(p.collection,p.photo),p.photo]:[p.photo]
    for(const root of roots)for(const file of candidates){
      const path=local(root,file,p.sha256)
      if(path)return {...p,local:path}
    }
    return p
  })
}
