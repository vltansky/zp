// Patterns the owner wants filtered. Stored by CityMemory; these are only the first contents.
export const defaultWatch=[
  {id:1,kind:'nick',pattern:'1488'},
  {id:2,kind:'text',pattern:'remont_generatorov'}
]
const normal=s=>String(s).normalize('NFKC').toLowerCase().replace(/[\p{Cf}\p{M}]/gu,'')
const compact=s=>normal(s).replace(/[^\p{L}\p{N}]/gu,'')

export function watched(list,kind,value){
  if(typeof value!=='string'||!value)return false
  const plain=normal(value),tight=compact(value)
  return list.some(w=>{
    if(w.kind!==kind)return false
    if(plain.includes(normal(w.pattern)))return true
    // Nicks and single handles also match when spaces or punctuation split them: 14 88, 1 4 8 8.
    const key=compact(w.pattern)
    return !!key&&(kind==='nick'||/[_-]/.test(w.pattern))&&tight.includes(key)
  })
}

export async function watchStore(env,op={op:'list'}){
  const stub=env.MEMORY.get(env.MEMORY.idFromName('memory'))
  const reply=await stub.fetch('https://memory/',{method:'POST',body:JSON.stringify({watch:op})})
  if(!reply.ok)throw new Error('watch list status '+reply.status)
  return reply.json()
}
