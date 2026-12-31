// What this player has found, keyed by place id with the time of the
// first visit. An id the game no longer has stays, so a place can come back.
type Entry={at:number;read?:true}
type Book=Record<string,Entry>
export const storageKey='zp-finds'
export function parse(text:string|null|undefined):Book{
  try{
    const data:unknown=JSON.parse(text??'{}')
    if(!data||typeof data!=='object'||Array.isArray(data))return {}
    return Object.fromEntries(Object.entries(data).flatMap(([id,e])=>
      /^[\w-]{1,24}$/.test(id)&&e&&typeof e==='object'&&Number.isFinite(e.at)?[[id,{at:e.at,...e.read===true?{read:true}:{}}]]:[]))
  }catch{return {}}
}
// Whichever device saw a place first supplies the date. Reading its story
// on either device should silence the prompt on both.
export function mergeDiary(a:Book,b:Book):Book{
  // Stable order keeps the import prompt's serialized comparison idempotent.
  return Object.fromEntries([...new Set([...Object.keys(a),...Object.keys(b)])].sort().map(id=>{
    const x=Object.hasOwn(a,id)?a[id]:undefined,y=Object.hasOwn(b,id)?b[id]:undefined
    if(!x||!y)return [id,(x??y)!]
    return [id,{at:Math.min(x.at,y.at),...((x.read||y.read)?{read:true as const}:{})}]
  }))
}
export function diary(storage:()=>Pick<Storage,'getItem'|'setItem'>){
  let book:Book={},saved=true
  // Another tab may have found something since, so every change starts from the disk.
  const load=()=>{try{book=mergeDiary(book,parse(storage().getItem(storageKey)))}catch{saved=false}}
  const save=()=>{try{storage().setItem(storageKey,JSON.stringify(book));saved=true}catch{saved=false}}
  load()
  return {
    refresh:load,
    has:(id:string)=>id in book,
    entry:(id:string):Readonly<Entry>|undefined=>book[id],
    get saved(){return saved},
    // Whether this is the first time.
    find(id:string,now=Date.now()){
      if(id in book)return false
      load()
      if(id in book)return false
      book[id]={at:now};save()
      return true
    },
    read(id:string){
      if(!(id in book)||book[id].read)return
      load();book[id]={...book[id],read:true};save()
    }
  }
}
