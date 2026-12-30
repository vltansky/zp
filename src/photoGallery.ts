import {tr} from './i18n.ts'
import {forecasts,winterNames} from './pauseMenu.ts'
import {gameUrl} from './gameUrl.ts'
import {recordReel,reelType} from './photoReel.ts'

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

const address=new URL(gameUrl)
const postcardAddress=address.hostname.replace(/^www\./,'')+address.pathname

function drawPostcardBackground(ink:CanvasRenderingContext2D,source:ImageBitmap){
  const {width,height}=ink.canvas
  ink.fillStyle='#1e211d'
  ink.fillRect(0,0,width,height)
  // Upscale a tiny copy for a soft backdrop, including on browsers without Canvas filters.
  const wash=document.createElement('canvas')
  wash.width=18;wash.height=32
  const soft=wash.getContext('2d')
  if(!soft)return
  const aspect=wash.width/wash.height
  const cropWidth=Math.min(source.width,source.height*aspect)
  const cropHeight=Math.min(source.height,source.width/aspect)
  soft.imageSmoothingQuality='high'
  soft.drawImage(source,(source.width-cropWidth)/2,(source.height-cropHeight)/2,cropWidth,cropHeight,
    0,0,wash.width,wash.height)
  ink.drawImage(wash,0,0,width,height)
  ink.fillStyle='rgba(10,15,12,.38)'
  ink.fillRect(0,0,width,height)
}

async function postcard(photo:Photograph){
  const source=await createImageBitmap(photo.blob)
  const canvas=document.createElement('canvas')
  canvas.width=1080;canvas.height=1920
  try{
    const ink=canvas.getContext('2d')
    if(!ink)throw new Error('Story canvas is unavailable')
    const scale=Math.min(936/source.width,1380/source.height)
    const w=source.width*scale,h=source.height*scale,x=(1080-w)/2,y=(1920-h-74)/2
    drawPostcardBackground(ink,source)
    ink.fillStyle='#eee6ce'
    ink.fillRect(x-12,y-12,w+24,h+108)
    ink.drawImage(source,x,y,w,h)
    ink.fillStyle='#38372b'
    ink.font='28px monospace'
    ink.fillText('Запоріжжя · '+photo.time,x+9,y+h+39,Math.max(w-18,1))
    ink.fillText(postcardAddress,x+9,y+h+76,Math.max(w-18,1))
  }finally{source.close()}
  return canvas
}

function storyImage(canvas:HTMLCanvasElement,date:number){
  return new Promise<File>((resolve,reject)=>canvas.toBlob(blob=>{
    if(blob)resolve(new File([blob],'Zaporizhzhia-'+date+'-story.jpg',{type:blob.type}))
    else reject(new Error('Story export returned no pixels'))
  },'image/jpeg',.92))
}

export class PhotoGallery{
  private readonly dialog=document.createElement('dialog')
  private list:Photograph[]=[]
  private index=0
  private imageUrl=''
  private media?:File
  private exporting?:AbortController
  private readonly reelMime=reelType()
  constructor(){
    const dlg=this.dialog
    dlg.id='photoGallery'
    dlg.setAttribute('aria-labelledby','photoGalleryTitle')
    dlg.innerHTML=`
      <header><h2 id="photoGalleryTitle">${tr('Мої фото')}</h2><button data-close>${tr('Закрити')}</button></header>
      <p data-status role="status"></p>
      <figure hidden><img alt=""><video controls muted playsinline hidden></video><figcaption></figcaption></figure>
      <nav hidden aria-label="${tr('Мої фото')}">
        <button data-previous aria-label="${tr('Попереднє фото')}">←</button><output></output>
        <button data-next aria-label="${tr('Наступне фото')}">→</button>
      </nav>
      <footer hidden>
        <button data-original>${tr('Зберегти PNG')}</button>
        <button data-story aria-pressed="false">${tr('Кадр для Stories')}</button>
        <button data-reel aria-pressed="false" ${this.reelMime?'':'hidden'}>${tr('Відео для Reels')}</button>
        <button data-share hidden>${tr('Поділитися')}</button>
        <button data-download hidden>${tr('Завантажити Stories')}</button>
        <button data-delete>${tr('Видалити фото')}</button>
      </footer>
      <section data-link-box hidden>
        <label><span>${tr('Посилання на гру')}</span><input type="url" readonly value="${gameUrl}"></label>
        <button data-copy-link>${tr('Копіювати посилання')}</button>
        <p data-link-help></p>
      </section>`
    document.getElementById('ui')!.append(dlg)
    this.get<HTMLButtonElement>('[data-close]').onclick=()=>this.close()
    this.get<HTMLButtonElement>('[data-previous]').onclick=()=>{this.index--;this.show()}
    this.get<HTMLButtonElement>('[data-next]').onclick=()=>{this.index++;this.show()}
    this.get<HTMLButtonElement>('[data-original]').onclick=()=>{
      const photo=this.list[this.index]
      downloadPhoto(photo.blob,'Zaporizhzhia-'+photo.date+'.png')
    }
    this.get<HTMLButtonElement>('[data-story]').onclick=()=>void this.toggleExport('story')
    this.get<HTMLButtonElement>('[data-reel]').onclick=()=>void this.toggleExport('reel')
    this.get<HTMLButtonElement>('[data-download]').onclick=()=>{
      if(this.media)downloadPhoto(this.media,this.media.name)
    }
    this.get<HTMLButtonElement>('[data-share]').onclick=()=>{
      if(!this.media)return
      void navigator.share({files:[this.media]}).catch(error=>{
        if(error.name!=='AbortError')this.status(tr('Завантажте кадр і додайте його в Instagram'))
      })
    }
    this.get<HTMLButtonElement>('[data-copy-link]').onclick=async()=>{
      try{
        await navigator.clipboard.writeText(gameUrl)
        this.status(tr('Посилання на гру скопійовано'))
      }catch{
        const input=this.get<HTMLInputElement>('[data-link-box] input')
        input.focus();input.select()
      }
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
      this.exporting?.abort()
      this.exporting=undefined
      this.setPreview()
      this.media=undefined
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

  private setPreview(blob?:Blob){
    const image=this.get<HTMLImageElement>('img')
    const video=this.get<HTMLVideoElement>('video')
    image.removeAttribute('src')
    if(!video.hidden){video.pause();video.removeAttribute('src');video.load()}
    if(this.imageUrl)URL.revokeObjectURL(this.imageUrl)
    this.imageUrl=blob?URL.createObjectURL(blob):''
    const moving=blob?.type==='video/mp4'
    image.hidden=moving
    video.hidden=!moving
    if(this.imageUrl)(moving?video:image).src=this.imageUrl
  }

  private show(){
    this.exporting?.abort()
    this.exporting=undefined
    this.media=undefined
    const photo=this.list[this.index]
    for(const selector of ['figure','nav','footer'])this.get(selector).hidden=!photo
    this.exportControls()
    this.setPreview(photo?.blob)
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

  private exportControls(){
    const media=this.media
    const reel=media?.type==='video/mp4'
    this.get('[data-story]').setAttribute('aria-pressed',String(!!media&&!reel))
    this.get('[data-reel]').setAttribute('aria-pressed',String(reel))
    const download=this.get('[data-download]')
    download.hidden=!media
    download.textContent=reel?tr('Завантажити відео'):tr('Завантажити Stories')
    this.get('[data-share]').hidden=!media||!navigator.canShare?.({files:[media]})
    this.get('[data-link-box]').hidden=!media
    this.get('[data-link-help]').textContent=reel
      ?tr('У Reels вставте URL через «Додати посилання», якщо ця функція доступна.')
      :tr('В Instagram Stories додайте стікер «Посилання» та вставте URL.')
  }

  private async toggleExport(kind:'story'|'reel'){
    const photo=this.list[this.index]
    const mime=this.reelMime
    const reel=kind==='reel'
    if(!photo||reel&&!mime)return
    if(this.media&&(this.media.type==='video/mp4')===reel){this.show();return}
    this.exporting?.abort()
    const job=this.exporting=new AbortController()
    this.status(reel?tr('Готуємо відео…'):'')
    try{
      const frame=await postcard(photo)
      job.signal.throwIfAborted()
      const media=reel&&mime?await recordReel(frame,mime,job.signal,photo.date):await storyImage(frame,photo.date)
      if(job.signal.aborted||!this.dialog.open)return
      this.media=media
      this.setPreview(media)
      this.exportControls()
      this.status('')
    }catch{
      if(!job.signal.aborted&&this.dialog.open)this.status(reel
        ?tr('Не вдалося підготувати відео для Reels')
        :tr('Не вдалося підготувати кадр для Stories'))
    }finally{if(this.exporting===job)this.exporting=undefined}
  }
}
