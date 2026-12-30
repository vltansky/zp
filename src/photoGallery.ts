import {tr} from './i18n.ts'
import {forecasts,winterNames} from './pauseMenu.ts'

interface Photograph{
  id:string
  date:number
  time:string
  weather:string
  winter:boolean
  blob:Blob
}

async function photos<T>(mode:IDBTransactionMode,run:(store:IDBObjectStore)=>IDBRequest<T>):Promise<T>{
  const db=await new Promise<IDBDatabase>((resolve,reject)=>{
    const request=indexedDB.open('zp-photographs',1)
    request.onupgradeneeded=()=>request.result.createObjectStore('photos',{keyPath:'id'})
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

function downloadPhoto(blob:Blob,name:string){
  const link=document.createElement('a')
  const url=URL.createObjectURL(blob)
  link.href=url;link.download=name;link.click()
  window.setTimeout(()=>URL.revokeObjectURL(url),30000)
}

async function storyImage(photo:Photograph){
  const source=await createImageBitmap(photo.blob)
  const canvas=document.createElement('canvas')
  canvas.width=1080;canvas.height=1920
  try{
    const ink=canvas.getContext('2d')
    if(!ink)throw new Error('Story canvas is unavailable')
    const scale=Math.min(936/source.width,1380/source.height)
    const w=source.width*scale,h=source.height*scale,x=(1080-w)/2,y=(1920-h-74)/2
    ink.fillStyle='#1e211d'
    ink.fillRect(0,0,1080,1920)
    ink.fillStyle='#eee6ce'
    ink.fillRect(x-12,y-12,w+24,h+86)
    ink.drawImage(source,x,y,w,h)
    ink.fillStyle='#38372b'
    ink.font='28px monospace'
    ink.fillText('Запоріжжя · '+photo.time,x+9,y+h+49,Math.max(w-18,1))
  }finally{source.close()}
  return new Promise<File>((resolve,reject)=>canvas.toBlob(blob=>{
    if(blob)resolve(new File([blob],'Zaporizhzhia-'+photo.date+'-story.jpg',{type:blob.type}))
    else reject(new Error('Story export returned no pixels'))
  },'image/jpeg',.92))
}

export class PhotoGallery{
  private readonly dialog=document.createElement('dialog')
  private list:Photograph[]=[]
  private index=0
  private imageUrl=''
  private story?:File
  private revision=0
  constructor(){
    const dlg=this.dialog
    dlg.id='photoGallery'
    dlg.setAttribute('aria-labelledby','photoGalleryTitle')
    dlg.innerHTML=`
      <header><h2 id="photoGalleryTitle">${tr('Мої фото')}</h2><button data-close>${tr('Закрити')}</button></header>
      <p data-status role="status"></p>
      <figure hidden><img alt=""><figcaption></figcaption></figure>
      <nav hidden aria-label="${tr('Мої фото')}">
        <button data-previous aria-label="${tr('Попереднє фото')}">←</button><output></output>
        <button data-next aria-label="${tr('Наступне фото')}">→</button>
      </nav>
      <footer hidden>
        <button data-original>${tr('Зберегти PNG')}</button>
        <button data-story aria-pressed="false">${tr('Кадр для Stories')}</button>
        <button data-share hidden>${tr('Поділитися')}</button>
        <button data-download hidden>${tr('Завантажити Stories')}</button>
        <button data-delete>${tr('Видалити фото')}</button>
      </footer>`
    document.getElementById('ui')!.append(dlg)
    this.get<HTMLButtonElement>('[data-close]').onclick=()=>this.close()
    this.get<HTMLButtonElement>('[data-previous]').onclick=()=>{this.index--;this.show()}
    this.get<HTMLButtonElement>('[data-next]').onclick=()=>{this.index++;this.show()}
    this.get<HTMLButtonElement>('[data-original]').onclick=()=>{
      const photo=this.list[this.index]
      downloadPhoto(photo.blob,'Zaporizhzhia-'+photo.date+'.png')
    }
    this.get<HTMLButtonElement>('[data-story]').onclick=()=>void this.toggleStory()
    this.get<HTMLButtonElement>('[data-download]').onclick=()=>{
      if(this.story)downloadPhoto(this.story,this.story.name)
    }
    this.get<HTMLButtonElement>('[data-share]').onclick=()=>{
      if(!this.story)return
      void navigator.share({files:[this.story]}).catch(error=>{
        if(error.name!=='AbortError')this.status(tr('Завантажте кадр і додайте його в Instagram'))
      })
    }
    const remove=this.get<HTMLButtonElement>('[data-delete]')
    remove.onclick=async()=>{
      if(!window.confirm(tr('Видалити це фото з альбому?')))return
      const photo=this.list[this.index]
      remove.disabled=true
      try{
        await photos('readwrite',store=>store.delete(photo.id))
        this.list=this.list.filter(item=>item.id!==photo.id)
        this.index=Math.max(0,Math.min(this.index,this.list.length-1))
        if(dlg.open)this.show()
      }catch{if(dlg.open)this.status(tr('Не вдалося видалити фото'))}
      finally{remove.disabled=false}
    }
    dlg.addEventListener('close',()=>{
      if(dlg.open)return
      this.revision++
      this.setImage()
      this.story=undefined
      this.list=[]
    })
  }

  private get<T extends HTMLElement=HTMLElement>(selector:string){return this.dialog.querySelector<T>(selector)!}
  private status(message:string){this.get('[data-status]').textContent=message}

  async open(){
    if(this.dialog.open)return
    this.list=(await photos('readonly',store=>store.getAll() as IDBRequest<Photograph[]>)).sort((a,b)=>b.date-a.date)
    // The camera may have been closed while the album was loading.
    if(!document.body.classList.contains('photograph')||this.dialog.open)return
    this.index=0
    this.dialog.showModal()
    this.show()
  }

  close(){this.dialog.close()}

  private setImage(blob?:Blob){
    const image=this.get<HTMLImageElement>('img')
    image.removeAttribute('src')
    if(this.imageUrl)URL.revokeObjectURL(this.imageUrl)
    this.imageUrl=blob?URL.createObjectURL(blob):''
    if(this.imageUrl)image.src=this.imageUrl
  }

  private show(){
    this.revision++
    this.story=undefined
    const photo=this.list[this.index]
    for(const selector of ['figure','nav','footer'])this.get(selector).hidden=!photo
    this.storyControls(false)
    this.setImage(photo?.blob)
    this.status(photo?'':tr('Тут з’являться ваші знімки міста.'))
    if(!photo)return
    const weather=(photo.winter?winterNames[photo.weather]?.[1]:undefined)??forecasts.find(([value])=>value===photo.weather)?.[2]
    const caption=[new Date(photo.date).toLocaleDateString(document.documentElement.lang||undefined),photo.time,weather].filter(Boolean).join(' · ')
    this.get('figcaption').textContent=caption
    this.get<HTMLImageElement>('img').alt=caption
    this.get('output').textContent=(this.index+1)+' / '+this.list.length
    this.get<HTMLButtonElement>('[data-previous]').disabled=this.index===0
    this.get<HTMLButtonElement>('[data-next]').disabled=this.index===this.list.length-1
  }

  private storyControls(active:boolean){
    this.get<HTMLButtonElement>('[data-story]').setAttribute('aria-pressed',String(active))
    this.get('[data-download]').hidden=!active
    this.get('[data-share]').hidden=!active||!this.story||!navigator.canShare?.({files:[this.story]})
  }

  private async toggleStory(){
    const revision=++this.revision
    const photo=this.list[this.index]
    if(this.story){this.show();return}
    try{
      const story=await storyImage(photo)
      if(revision!==this.revision||!this.dialog.open)return
      this.story=story
      this.setImage(story)
      this.storyControls(true)
    }catch{if(revision===this.revision&&this.dialog.open)this.status(tr('Не вдалося підготувати кадр для Stories'))}
  }
}
