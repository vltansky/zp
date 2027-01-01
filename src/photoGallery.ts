import {listPhotos,photos,type Photograph} from './photoStore.ts'
import {copiesImages,copyImage,downloadPhoto,photoName,sharesFile} from './photoDelivery.ts'
import {icon} from './controlIcons.ts'
import {platform} from './fullscreen.ts'
import {viewPath} from './photoView.ts'
import {accountsEnabled,hostedAccounts,saveScope} from './playerSave.ts'
import {openPlayerAccount} from './accountEntry.ts'
import {telemetry} from './telemetry.ts'
import {withTerms} from './termsGate.ts'
import {tr} from './i18n.ts'
import {forecasts,winterNames} from './pauseMenu.ts'
import {gameUrl} from './gameUrl.ts'
import {recordReel,reelType} from './photoReel.ts'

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

function memory(photo:Photograph){
  return [tr('Запоріжжя'),photo.winter?tr('Зима'):tr('Літо'),photo.time].join(' · ')
}

// Keep the entire shot. Only the social copy has a printed margin.
async function socialPrint(photo:Photograph){
  const image=await createImageBitmap(photo.blob)
  try{
    const canvas=document.createElement('canvas')
    const size=Math.max(14,Math.round(image.width/42))
    canvas.width=image.width;canvas.height=image.height+size*3
    const ink=canvas.getContext('2d')!
    ink.fillStyle='#eee6ce'
    ink.fillRect(0,0,canvas.width,canvas.height)
    ink.drawImage(image,0,0)
    ink.fillStyle='#38372b'
    ink.font='600 '+size+'px system-ui'
    ink.fillText(memory(photo),size,image.height+size*1.85,canvas.width*.52)
    ink.textAlign='right'
    ink.font=size+'px system-ui'
    ink.fillText(postcardAddress,canvas.width-size,image.height+size*1.85,canvas.width*.36)
    return await new Promise<File>((resolve,reject)=>canvas.toBlob(blob=>{
      if(blob)resolve(new File([blob],photoName(photo.date),{type:blob.type}))
      else reject(new Error('Empty photo'))
    }))
  }finally{image.close()}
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
    ink.fillText(memory(photo),x+9,y+h+39,Math.max(w-18,1))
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

// The clipboard accepts PNG across browsers. The Story preview is a JPEG.
async function clipboardPng(file:File){
  if(file.type==='image/png')return file
  const image=await createImageBitmap(file)
  const canvas=document.createElement('canvas')
  try{
    canvas.width=image.width;canvas.height=image.height
    const ink=canvas.getContext('2d')
    if(!ink)throw new Error('Clipboard canvas is unavailable')
    ink.drawImage(image,0,0)
    return await new Promise<Blob>((resolve,reject)=>canvas.toBlob(blob=>{
      if(blob)resolve(blob)
      else reject(new Error('Could not encode PNG'))
    },'image/png'))
  }finally{image.close()}
}

export class PhotoGallery{
  private readonly dialog=document.createElement('dialog')
  private list:Photograph[]=[]
  private index=0
  private imageUrl=''
  private media?:File
  private original?:File
  private published=''
  private busy=false
  private exporting?:AbortController
  private readonly reelMime=reelType()
  constructor(){
    const dlg=this.dialog
    dlg.id='photoGallery'
    dlg.setAttribute('aria-labelledby','photoGalleryTitle')
    const glyph=(path:string)=>`<svg aria-hidden="true" viewBox="0 0 24 24"><path d="${path}"/></svg>`
    const download=glyph('M12 3v12m-5-5 5 5 5-5M4 15v5h16v-5')
    dlg.innerHTML=`
      <header>
        <h2 id="photoGalleryTitle" tabindex="-1" autofocus>${icon('camera')}${tr('Мої фото')}</h2><output></output>
        ${accountsEnabled?`<button data-backup aria-label="${tr('Копії фото')}" title="${tr('Копії фото')}">${icon('cloud')}</button>`:''}
        <button data-delete hidden aria-label="${tr('Видалити фото')}" title="${tr('Видалити фото')}">${glyph('M4 6h16M9 6V3h6v3M6 6l1 15h10l1-15M10 10v7m4-7v7')}</button>
        <button data-close aria-label="${tr('Закрити')}">${icon('close')}</button>
      </header>
      <figure hidden>
        <div data-frame><img alt=""><video controls muted playsinline hidden></video>
          <nav hidden aria-label="${tr('Мої фото')}">
            <button data-previous aria-label="${tr('Попереднє фото')}">${icon('back')}</button>
            <button data-next aria-label="${tr('Наступне фото')}">${icon('back')}</button>
          </nav>
        </div>
        <figcaption><span></span>
          <button data-original>${download}${tr('Завантажити PNG')}</button>
          <button data-download hidden>${download}<span></span></button>
        </figcaption>
      </figure>
      <section data-actions hidden>
        <small>${tr('Поділіться з друзями, щоб більше людей дізналися про гру.')}</small>
        <button data-share hidden>${icon('share')}${tr('Поділитися з друзями')}</button>
        <button data-copy-print hidden>${icon('share')}${tr('Копіювати фото з адресою гри')}</button>
        <button data-copy-link>${glyph('M10 14a5 5 0 0 0 7 0l3-3a5 5 0 0 0-7-7l-2 2M14 10a5 5 0 0 0-7 0l-3 3a5 5 0 0 0 7 7l2-2')}<span>${tr('Копіювати посилання')}</span></button>
      </section>
      <footer hidden>
        <button data-telegram><i>${glyph('M2.5 11.2 20.6 4c1-.4 1.6.1 1.3 1.5l-3.1 14c-.2 1-1 1.3-1.9.7l-6.2-4.6c-.7-.5-.6-.9-.1-1.4l7-6.6c.4-.4.1-.6-.4-.3L8.3 13c-.5.4-1.1.5-1.8.3l-4-1.2c-.9-.3-.8-.6 0-.9Z')}</i>Telegram</button>
        <button data-post><i>${glyph('M8 3h8q5 0 5 5v8q0 5-5 5H8q-5 0-5-5V8q0-5 5-5ZM16 12a4 4 0 1 1-8 0 4 4 0 1 1 8 0M17.3 6.8h.1')}</i><span>Instagram Post</span></button>
        <button data-story aria-pressed="false"><i>${glyph('M7 3.5A9.5 9.5 0 1 1 3.5 17M2.5 12v-.2M3.6 7.5l.1-.1M8 12h8m-4-4v8')}</i><span>Instagram Story</span></button>
        <button data-reel aria-pressed="false" ${this.reelMime?'':'hidden'}><i>${glyph('M8 3h8q5 0 5 5v8q0 5-5 5H8q-5 0-5-5V8q0-5 5-5ZM3 9h18M7 3l4 6m2-6 4 6M10 12l5 3-5 3z')}</i><span>Instagram Reel</span></button>
      </footer>
      <section data-telegram-help hidden role="status">
        <span></span>
        <a href="https://web.telegram.org/" target="_blank" rel="noopener noreferrer">${tr('Відкрити Telegram Web')} ↗</a>
      </section>
      <section data-instagram-help hidden>
        <p></p>
        <button data-caption>${tr('Копіювати підпис')}</button>
        <a href="https://www.instagram.com/" target="_blank" rel="noopener noreferrer">${tr('Відкрити Instagram')} ↗</a>
        <textarea hidden readonly aria-label="${tr('Копіювати підпис')}"></textarea>
      </section>
      <section data-link-box hidden>
        <div><strong data-label></strong><p data-link-help></p></div>
        <section data-qr hidden><div></div><small>${tr('Відскануйте, щоб відкрити оригінал на телефоні. Фото доступне всім за посиланням, доки ви його не вимкнете.')}</small></section>
        <button data-publish hidden></button>
        <input hidden type="url" readonly aria-label="${tr('Посилання на гру')}">
      </section>
      <p data-status role="status"></p>`
    document.getElementById('ui')!.append(dlg)
    this.get<HTMLButtonElement>('[data-close]').onclick=()=>this.close()
    if(accountsEnabled)this.get<HTMLButtonElement>('[data-backup]').onclick=()=>openPlayerAccount('album')
    this.get<HTMLButtonElement>('[data-previous]').onclick=()=>{this.index--;this.show()}
    this.get<HTMLButtonElement>('[data-next]').onclick=()=>{this.index++;this.show()}
    this.get<HTMLButtonElement>('[data-original]').onclick=()=>{
      const photo=this.list[this.index]
      downloadPhoto(photo.blob,photoName(photo.date))
      telemetry?.photoShare('download','original','gallery')
    }
    this.get<HTMLButtonElement>('[data-post]').onclick=()=>void this.toggleExport('post')
    this.get<HTMLButtonElement>('[data-copy-print]').onclick=async()=>{
      const photo=this.list[this.index]
      const file=this.media
      try{
        const image=file&&file.type!=='video/mp4'?clipboardPng(file):socialPrint(photo)
        const format=this.format()
        if(!copiesImages()){
          downloadPhoto(await image,photoName(photo.date))
          telemetry?.photoShare('download',format,'gallery')
          return
        }
        await copyImage(image)
        telemetry?.photoShare('copy_image',format,'gallery')
        this.status(tr('Фото скопійовано'))
      }catch{this.status(tr('Не вдалося скопіювати. Завантажте фото.'))}
    }
    this.get<HTMLButtonElement>('[data-caption]').onclick=async()=>{
      const input=this.get<HTMLTextAreaElement>('[data-instagram-help] textarea')
      input.value=memory(this.list[this.index])+'\n'+this.link()
      try{
        const format=this.format(),link=this.linkKind()
        await navigator.clipboard.writeText(input.value)
        telemetry?.photoShare('copy_caption',format,'instagram',link)
        this.get('[data-caption]').textContent=tr('Підпис скопійовано')
      }catch{input.hidden=false;input.focus();input.select()}
    }
    this.get<HTMLButtonElement>('[data-story]').onclick=()=>void this.toggleExport('story')
    this.get<HTMLButtonElement>('[data-reel]').onclick=()=>void this.toggleExport('reel')
    this.get<HTMLButtonElement>('[data-download]').onclick=()=>{
      if(!this.media)return
      downloadPhoto(this.media,this.media.name)
      telemetry?.photoShare('download',this.format(),'gallery')
    }
    this.get<HTMLButtonElement>('[data-share]').onclick=()=>this.share()
    this.get<HTMLButtonElement>('[data-telegram]').onclick=()=>void this.telegram()
    this.get<HTMLButtonElement>('[data-copy-link]').onclick=async()=>{
      this.get('[data-telegram-help]').hidden=true
      const input=this.get<HTMLInputElement>('[data-link-box] input')
      try{
        const format=this.format(),link=this.linkKind()
        await navigator.clipboard.writeText(input.value)
        telemetry?.photoShare('copy_link',format,'gallery',link)
        this.status(tr('Посилання скопійовано'))
      }catch{this.get('[data-link-box]').hidden=false;input.hidden=false;input.focus();input.select()}
    }
    this.get<HTMLButtonElement>('[data-publish]').onclick=()=>{
      if(!saveScope){openPlayerAccount('album');return}
      const ask=()=>{if(window.confirm(this.published?tr('Вимкнути публічне посилання?'):tr('Зберегти копію у Wix? Кожен із посиланням зможе побачити фото.')))
        void this.publication(this.published?'DELETE':'POST')}
      if(this.published)ask()
      else withTerms('photo',ask)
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
      this.original=undefined
      this.list=[]
    })
  }

  private get<T extends HTMLElement=HTMLElement>(selector:string){return this.dialog.querySelector<T>(selector)!}
  private status(message:string){this.get('[data-status]').textContent=message}

  async open(){
    if(this.dialog.open)return
    this.list=(await listPhotos()).sort((a,b)=>b.date-a.date)
    // The camera may have been closed while the album was loading.
    if(!document.body.classList.contains('photograph')||this.dialog.open)return
    this.index=0
    this.dialog.showModal()
    this.show()
  }

  close(){this.dialog.close()}

  private setPreview(blob?:Blob){
    this.get('[data-telegram-help]').hidden=true
    this.get('[data-instagram-help]').hidden=true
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

  private format(){
    return !this.media?'original':this.media.type==='video/mp4'?'reel':this.media.type==='image/jpeg'?'story':'post'
  }

  private linkKind(){return this.published?'published':'photo'}

  private link(){
    const photo=this.list[this.index]
    if(this.published)return this.published
    const url=new URL(photo?.view?viewPath(photo.view,photo.winter):gameUrl,gameUrl)
    url.searchParams.set('via','photo')
    return url.href
  }

  private instagram(file:File){
    const help=this.get('[data-instagram-help]')
    const touch=document.body.classList.contains('touchUi')
    const canShare=!this.get('[data-share]').hidden
    this.status('')
    this.get('[data-caption]').textContent=tr('Копіювати підпис')
    this.get('[data-instagram-help] textarea').hidden=true
    this.get('[data-instagram-help] a').hidden=touch
    this.get('[data-instagram-help] p').textContent=touch
      ?canShare?tr('Натисніть «Поділитися» й виберіть Instagram.'):tr('Збережіть файл і виберіть його в Instagram.')
      :file.type==='image/jpeg'
        ?tr('Перенесіть завантажене фото на телефон і додайте його в історію Instagram.')
        :tr('В Instagram натисніть «Створити» → «Допис» і виберіть завантажений файл.')
    help.hidden=false
    help.scrollIntoView({block:'nearest'})
    if(!touch){
      downloadPhoto(file,file.name)
      telemetry?.photoShare('download',this.format(),'instagram')
    }
    // Recording a Reel can outlast the gesture. Share stays available for a fresh tap.
    else if(canShare&&navigator.userActivation?.isActive!==false)this.share('instagram')
  }

  private async telegram(){
    this.get('[data-instagram-help]').hidden=true
    const file=this.media??this.original
    if(!file)return
    const touch=document.body.classList.contains('touchUi')
    const video=file.type==='video/mp4'
    const canShare=sharesFile(file)
    const help=this.get('[data-telegram-help]')
    help.hidden=true
    this.status('')
    if((touch||video||!copiesImages())&&canShare){this.share('telegram');return}

    const format=this.format()
    let message=''
    if(!video&&copiesImages()){
      try{
        await copyImage(clipboardPng(file))
        telemetry?.photoShare('copy_image',format,'telegram')
        message=touch?tr('Фото скопійовано. Вставте його в чат Telegram.'):
          tr('Фото скопійовано. Відкрийте чат у Telegram і натисніть {keys}.')
            .replace('{keys}',platform(navigator,false)==='mac'?'⌘V':'Ctrl+V')
      }catch{/* Permission denied. Keep the selected file available below. */}
    }
    if(file!==(this.media??this.original))return
    if(!message){
      downloadPhoto(file,file.name)
      telemetry?.photoShare('download',format,'telegram')
      message=tr('Прикріпіть завантажений файл до повідомлення в Telegram.')
    }
    this.get('[data-telegram-help] span').textContent=message
    help.hidden=false
    help.scrollIntoView({block:'nearest'})
  }

  private share(surface:'gallery'|'instagram'|'telegram'='gallery'){
    const file=this.media??this.original
    if(!file||!sharesFile(file))return
    const combined={files:[file],text:memory(this.list[this.index]),url:this.link()}
    const withLink=navigator.canShare?.(combined)
    const format=this.format(),link=withLink?this.linkKind():'none'
    telemetry?.photoShare('attempt',format,surface,link)
    void navigator.share(withLink?combined:{files:[file]}).then(()=>{
      // Resolution confirms the browser handoff only, never a social post.
      telemetry?.photoShare('handoff',format,surface,link)
    },error=>{
      const cancel=error.name==='AbortError'
      telemetry?.photoShare(cancel?'cancel':'failed',format,surface,link)
      if(!cancel)this.status(tr('Завантажте файл і додайте його до допису.'))
    })
  }

  private async publication(method:'GET'|'POST'|'DELETE'){
    const photo=this.list[this.index]
    const endpoint='/publish/'+encodeURIComponent(photo.id)
    this.busy=true
    this.exportControls()
    if(method==='POST')this.status(tr('Готуємо посилання…'))
    try{
      const {request}=await import('./playerAccount.ts')
      if(method==='POST'){
        await request('/photos/'+encodeURIComponent(photo.id)+'?date='+photo.date,{method:'PUT',body:photo.blob})
      }
      const view=photo.view?viewPath(photo.view,photo.winter):''
      const {path}=await request<{path:string|null}>(endpoint,method==='POST'
        ?{method,headers:{'Content-Type':'application/json'},body:JSON.stringify({view})}:{method})
      if(method==='POST'&&path)telemetry?.photoShare('publish','original','gallery','published')
      if(photo!==this.list[this.index])return
      this.published=path?new URL(path,location.origin).href:''
      if(method!=='GET')this.status(path?tr('Публічне посилання готове'):tr('Публічне посилання вимкнено'))
    }catch{
      if(photo===this.list[this.index])this.status(tr('Не вдалося оновити посилання. Спробуйте ще раз.'))
    }finally{
      if(photo===this.list[this.index]){this.busy=false;this.exportControls()}
    }
  }

  private show(){
    this.exporting?.abort()
    this.exporting=undefined
    this.media=undefined
    const photo=this.list[this.index]
    this.original=photo?new File([photo.blob],photoName(photo.date),{type:'image/png'}):undefined
    this.published=''
    this.busy=false
    for(const selector of ['figure','[data-actions]','footer','output','[data-delete]'])this.get(selector).hidden=!photo
    this.get('nav').hidden=this.list.length<2
    this.get('[data-link-box] input').hidden=true
    this.exportControls()
    this.setPreview(photo?.blob)
    this.status(photo?'':tr('Тут з’являться ваші знімки міста.'))
    if(!photo)return
    if(hostedAccounts&&saveScope)void this.publication('GET')
    const weather=(photo.winter?winterNames[photo.weather]?.[1]:undefined)??forecasts.find(([value])=>value===photo.weather)?.[2]
    const caption=[memory(photo),weather].filter(Boolean).join(' · ')
    this.get('figcaption span').textContent=caption
    this.get<HTMLImageElement>('img').alt=caption
    this.get('output').textContent=(this.index+1)+' / '+this.list.length
    this.get<HTMLButtonElement>('[data-previous]').disabled=this.index===0
    this.get<HTMLButtonElement>('[data-next]').disabled=this.index===this.list.length-1
  }

  private exportControls(){
    const media=this.media
    const reel=media?.type==='video/mp4'
    const post=media?.type==='image/png'
    this.get('[data-post]').setAttribute('aria-pressed',String(post))
    this.get('[data-story]').setAttribute('aria-pressed',String(media?.type==='image/jpeg'))
    this.get('[data-reel]').setAttribute('aria-pressed',String(reel))
    const download=this.get('[data-download]')
    download.hidden=!media
    this.get('[data-original]').hidden=!!media
    this.get('[data-download] span').textContent=post?tr('Завантажити PNG'):reel?tr('Завантажити відео'):tr('Завантажити Stories')
    const file=media??this.original
    this.get('[data-telegram]').title=file?.type.startsWith('image/')&&!document.body.classList.contains('touchUi')
      ?tr('Копіювати фото для Telegram'):'Telegram'
    this.get('[data-share]').hidden=!file||!sharesFile(file)
    const copy=this.get('[data-copy-print]')
    copy.hidden=!file||!this.get('[data-share]').hidden||reel
    copy.textContent=copiesImages()?tr('Копіювати фото з адресою гри'):tr('Завантажити фото з адресою гри')
    const input=this.get<HTMLInputElement>('[data-link-box] input')
    input.value=this.link()
    this.get('[data-link-box]').hidden=!file||!media&&!hostedAccounts&&input.hidden
    this.get('[data-label]').textContent=this.published?tr('Публічне фото'):this.list[this.index]?.view?tr('Ракурс у грі'):tr('Посилання на гру')
    const publish=this.get<HTMLButtonElement>('[data-publish]')
    const qr=this.get('[data-qr]')
    qr.hidden=!this.published
    const target=this.get('[data-qr] div')
    if(target.dataset.url!==this.published){
      const link=target.dataset.url=this.published
      target.replaceChildren()
      if(link)void import('uqr').then(({renderSVG})=>{
        if(target.dataset.url===link)target.innerHTML=renderSVG(link+'?via=transfer',{border:4})
      }).catch(()=>{if(target.dataset.url===link)qr.hidden=true})
    }
    publish.hidden=!hostedAccounts
    publish.disabled=this.busy
    publish.textContent=this.published?tr('Вимкнути посилання'):saveScope?tr('Створити посилання та QR-код'):tr('Увійти для QR-коду фото')
    this.get<HTMLButtonElement>('[data-delete]').disabled=!!this.published||this.busy
    this.get('[data-link-help]').textContent=!media||post
      ?this.published?tr('Фото доступне всім за посиланням.'):this.list[this.index]?.view?tr('Посилання відкриває місце зйомки без публікації фото.'):''
      :reel
      ?tr('У Reels вставте URL через «Додати посилання», якщо ця функція доступна.')
      :tr('В Instagram Stories додайте стікер «Посилання» та вставте URL.')
  }

  private async toggleExport(kind:'post'|'story'|'reel'){
    const photo=this.list[this.index]
    const mime=this.reelMime
    const reel=kind==='reel'
    if(!photo||reel&&!mime)return
    if(this.media?.type===(reel?'video/mp4':kind==='post'?'image/png':'image/jpeg')){this.show();return}
    this.exporting?.abort()
    const job=this.exporting=new AbortController()
    this.status(reel?tr('Готуємо відео…'):'')
    try{
      const frame=kind==='post'?undefined:await postcard(photo)
      job.signal.throwIfAborted()
      const media=!frame?await socialPrint(photo):reel&&mime?await recordReel(frame,mime,job.signal,photo.date):await storyImage(frame,photo.date)
      if(job.signal.aborted||!this.dialog.open)return
      this.media=media
      this.setPreview(media)
      this.exportControls()
      this.instagram(media)
    }catch{
      if(!job.signal.aborted&&this.dialog.open)this.status(reel
        ?tr('Не вдалося підготувати відео для Reels')
        :tr('Не вдалося підготувати кадр для Stories'))
    }finally{if(this.exporting===job)this.exporting=undefined}
  }
}
