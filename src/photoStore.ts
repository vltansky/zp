export interface Photograph{
  id:string
  date:number
  time:string
  weather:string
  winter:boolean
  view?:import('./photoView.ts').PhotoView
  blob:Blob
}

export async function photos<T>(mode:IDBTransactionMode,run:(store:IDBObjectStore)=>IDBRequest<T>):Promise<T>{
  const db=await new Promise<IDBDatabase>((resolve,reject)=>{
    const request=indexedDB.open('zp-photographs',2)
    request.onupgradeneeded=event=>{
      const store=event.oldVersion?request.transaction!.objectStore('photos'):request.result.createObjectStore('photos',{keyPath:'id'})
      store.createIndex('date','date')
    }
    request.onsuccess=()=>resolve(request.result)
    request.onerror=()=>reject(request.error)
  })
  try{
    return await new Promise<T>((resolve,reject)=>{
      const transaction=db.transaction('photos',mode)
      const request=run(transaction.objectStore('photos'))
      transaction.oncomplete=()=>resolve(request.result)
      transaction.onabort=()=>reject(transaction.error??request.error)
    })
  }finally{db.close()}
}

export const savePhoto=(photo:Photograph)=>photos('readwrite',store=>store.add(photo))

export const countPhotos=()=>photos('readonly',store=>store.count())

export const listPhotos=()=>photos('readonly',store=>store.getAll() as IDBRequest<Photograph[]>)

export const latestPhoto=async()=>(
  await photos('readonly',store=>store.index('date').openCursor(null,'prev'))
)?.value as Photograph|undefined
