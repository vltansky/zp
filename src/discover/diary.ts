// What this player has found, kept in this browser: place id to the time of the
// first visit. An id the game no longer has stays, so a place can come back.
type Entry={at:number;read?:true}
type Book=Record<string,Entry>
export const storageKey='zp-finds'
export function parse(text:string|null):Book{
  try{
    const data:unknown=JSON.parse(text??'{}')
    if(!data||typeof data!=='object'||Array.isArray(data))return {}
    return Object.fromEntries(Object.entries(data).flatMap(([id,e])=>
      e&&typeof e==='object'&&Number.isFinite(e.at)?[[id,{at:e.at,...e.read===true?{read:true}:{}}]]:[]))
  }catch{return {}}
}
export function diary(storage:()=>Pick<Storage,'getItem'|'setItem'>){
  let book:Book={},saved=true
  // Another tab may have found something since, so every change starts from the disk.
  const load=()=>{try{book={...book,...parse(storage().getItem(storageKey))}}catch{saved=false}}
  const save=()=>{try{storage().setItem(storageKey,JSON.stringify(book));saved=true}catch{saved=false}}
  load()
  return {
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
