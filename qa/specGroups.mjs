import {readFileSync} from 'node:fs'

// Prefix of the tests the shared process adds around each file. The bare one
// holds the file's tests until it has loaded, the one with a name ends it.
export const done='zp-file-done '

// A spec says so itself when it cannot share a process, with the reason.
export const alone=/^\/\/ Own process: \S/m

// Which prepared world a spec reads. Specs with the same one run together.
export function fixture(source){
  const layers=/\bsurveyWith\(([^)]*)\)/.exec(source)
  if(/ from '\.\/passageGeometry\.mjs'/.test(source))return 'passages'
  if(/ from '\.\/packedWorld\.ts'/.test(source))return 'packed'
  if(layers)return 'survey '+layers[1].replace(/[^\w,]/g,'').split(',').sort()
  if(/ from '\.\/surveyWorld\.ts'/.test(source))return 'survey'
  return 'plain'
}

export function partition(files,ms={}){
  const groups=new Map(),isolated=[]
  // An unknown spec is taken for an average one.
  const cost=file=>ms[file]??300
  for(const file of files){
    const source=readFileSync(file,'utf8')
    if(alone.test(source)){isolated.push(file);continue}
    const name=fixture(source)
    if(!groups.has(name))groups.set(name,[])
    groups.get(name).push(file)
  }
  const slow=(a,b)=>cost(b)-cost(a)||(a<b?-1:1)
  const total=q=>q.files.reduce((n,f)=>n+cost(f),0)
  const queues=[...groups].map(([name,list])=>({name,files:list.sort(slow)})).sort((a,b)=>total(b)-total(a))
  return {queues,isolated:isolated.sort(slow)}
}
