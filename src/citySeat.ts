// The key that gives a returning player the same guest name. While the page is
// open the key lives only here: a duplicated tab copies sessionStorage, and two
// tabs with one key would take the seat from each other forever.
const slot='zp-city-seat'
type Store=Pick<Storage,'getItem'|'setItem'|'removeItem'>
export function citySeat(page:Pick<Window,'addEventListener'>=window,store:()=>Store=()=>sessionStorage){
  let key:string|undefined
  function take(){
    try{
      key=store().getItem(slot)??key
      store().removeItem(slot)
    }catch{/* Storage may be unavailable: a reload then starts as a new guest. */}
  }
  take()
  page.addEventListener('pagehide',()=>{
    if(key)try{store().setItem(slot,key)}catch{/* Same as above. */}
  })
  page.addEventListener('pageshow',take)
  return {
    get key(){return key},
    keep(next?:string){key=next}
  }
}

/** The server that the kept seat belongs to, for the lobby. Keys of the first one carry no number. */
export function keptCity(store:()=>Store=()=>sessionStorage){
  try{
    const key=store().getItem(slot)
    return key?Number(/^(\d{1,2})-/.exec(key)?.[1]??1):undefined
  }catch{/* Storage may be unavailable. */}
}
