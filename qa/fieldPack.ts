import {createHash} from 'node:crypto'
import {existsSync,readFileSync} from 'node:fs'
import {resolve} from 'node:path'
import {pathToFileURL} from 'node:url'
import {size} from '../src/grid.ts'
import type {City,Point} from '../src/types.ts'
import type {RecordRow} from './reconstruction.ts'

export type PeriodPhoto={
  key:string,id:string,captured:string,dateBasis:string,source:string,credit:string,rights:string,view:string,
  file?:string,sha256?:string
}

function rejectLocal(p:PeriodPhoto){
  if(Object.hasOwn(p,'local'))throw Error('Remove local from photo metadata. Use file and sha256 for '+p.id)
}

function captureDate(s:string){
  if(!/^201[56](-\d\d(-\d\d)?)?$/.test(s))return false
  const iso=s.length===4?s+'-01-01':s.length===7?s+'-01':s
  return Number.isFinite(Date.parse(iso))&&new Date(iso).toISOString().startsWith(iso)
}

// Link to a single reviewed shell, never to an address, an adjacent wall,
// or an entire split OSM relation. A publication date alone is insufficient.
export function attachPhotos(rows:RecordRow[],photos:PeriodPhoto[]){
  const byKey=new Map(rows.map(r=>[r.key,r]))
  for(const p of photos){
    rejectLocal(p)
    const row=byKey.get(p.key)
    if(!row)throw Error('Photo needs a current shell key: '+p.key)
    if(![p.id,p.view,p.credit,p.rights,p.dateBasis,p.captured,p.source].every(s=>typeof s==='string'&&s.trim())||
      !captureDate(p.captured)||!URL.canParse(p.source)||!p.source.startsWith('https://')||
      (p.file!==undefined||p.sha256!==undefined)&&(!/^(?:[\w-]+\/)*[\w-]+\.(jpg|jpeg|png|webp)$/i.test(p.file??'')||
        !/^[0-9a-f]{64}$/.test(p.sha256??''))){
      throw Error('Expected a dated 2015–16 photo, source, credit, rights, view and paired file/hash: '+p.id)
    }
    if(row.photos.some(other=>other.id===p.id))throw Error('Duplicate photo '+p.id+' for '+p.key)
    row.photos.push(p)
    if(row.action==='source')row.action='match'
  }
}

export const digest=(content:string|Uint8Array)=>createHash('sha256').update(content).digest('hex')

// Local paths belong to this workstation, not the revision. The URL and
// checksum remain usable by a reviewer who has a different reference cache.
export function locatePhoto(p:PeriodPhoto,folder:string){
  rejectLocal(p)
  if(!p.file)return p
  for(const root of [resolve(folder,'references'),resolve('references')]){
    const path=resolve(root,p.file)
    if(!existsSync(path))continue
    if(digest(readFileSync(path))!==p.sha256)throw Error('Photo checksum mismatch: '+path)
    return {...p,local:pathToFileURL(path).href}
  }
  return p
}

export function tileSlice(city:City,row:RecordRow){
  const [i,j]=row.tile.split(',').map(Number)
  const bounds=[i*size,j*size,(i+1)*size,(j+1)*size] as const
  // Keep whole features, including ways crossing the tile with both endpoints
  // outside it. Large shells need their far walls and immediate context too.
  const xs=row.outline.map(p=>p[0]),zs=row.outline.map(p=>p[1])
  const left=Math.min(bounds[0],...xs)-8,top=Math.min(bounds[1],...zs)-8
  const right=Math.max(bounds[2],...xs)+8,bottom=Math.max(bounds[3],...zs)+8
  function nearby({p}:{p:Point[]}){
    return p.some(([x])=>x>=left)&&p.some(([x])=>x<=right)&&p.some(([,z])=>z>=top)&&p.some(([,z])=>z<=bottom)
  }
  return {attribution:'© OpenStreetMap contributors, ODbL. See data/SOURCES.md',
    projection:'metres east, south from 35.11 E, 47.85 N',bounds,
    buildings:city.buildings.filter(nearby),roads:city.roads.filter(nearby),areas:city.areas.filter(nearby),
    items:city.items.filter(({p:[x,z]})=>x>=left&&x<=right&&z>=top&&z<=bottom)}
}

type Opening=[edge:number,left:number,bottom:number,right:number,top:number]
export type Patch={key:string,revision:string,photo:string,observed:string,uncertainty:string,openings:Opening[]}

// Geometry is wall-local. Fractions keep the patch independent of estimated
// floor heights, while the revision pins the ordered ring and edge indices.
export function validatedPatch(row:RecordRow,revision:string,p:Patch){
  if(!p||p.key!==row.key||p.revision!==revision)throw Error('Patch needs the current key and revision')
  const fields=new Set(['key','revision','photo','observed','uncertainty','openings'])
  if(Object.keys(p).some(k=>!fields.has(k)))throw Error('Unexpected patch field')
  const photo=row.photos.find(ref=>ref.id===p.photo)
  if(!photo||![p.observed,p.uncertainty].every(s=>typeof s==='string'&&s.trim()))throw Error('Cite a dated photo, observation and uncertainty')
  if(!Array.isArray(p.openings)||!p.openings.length||p.openings.length>1024)throw Error('Expected 1–1024 openings')
  const openings:Opening[]=[]
  for(const box of p.openings){
    if(!Array.isArray(box)||box.length!==5||!box.every(Number.isFinite))throw Error('Expected five finite numbers per opening')
    const [edge,l,b,r,t]=box
    if(!Number.isInteger(edge)||edge<0||edge>=row.outline.length||l<0||b<0||r>1||t>1||r<=l||t<=b){
      throw Error('Opening outside wall')
    }
    const [x,z]=row.outline[edge],[u,v]=row.outline[(edge+1)%row.outline.length]
    if(x===u&&z===v)throw Error('Degenerate wall')
    if(openings.some(([e,a,c,d,f])=>e===edge&&l<d&&b<f&&r>a&&t>c))throw Error('Overlapping openings')
    openings.push(box)
  }
  return {key:row.key,id:row.id,sourceKey:row.sourceKey,revision,outline:row.outline,photo,observed:p.observed,uncertainty:p.uncertainty,openings}
}
