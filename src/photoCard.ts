import {copiesImages,copyImage,downloadPhoto,photoName} from './photoDelivery.ts'
import {telemetry} from './telemetry.ts'
import {tr} from './i18n.ts'

const shownFor=8000

// The shot that was just taken, with the ways to get it out of the game.
export class PhotoCard{
  private readonly card=document.createElement('section')
  private file?:File
  private url=''
  private timer=0
  private readonly touch:boolean
  constructor(touch:boolean,openAlbum:()=>void){
    this.touch=touch
    const card=this.card
    card.id='photoCard'
    card.hidden=true
    card.setAttribute('aria-label',tr('Останнє фото'))
    card.innerHTML=`
      <button data-open aria-label="${tr('Мої фото')}"><img alt=""></button>
      <div><strong role="status"></strong>
        <small>${tr('Покажіть друзям, яким ви побачили Запоріжжя.')}</small>
        <button data-sheet>${tr('Поділитися')}</button>
        <button data-save></button>
        <button data-copy>${tr('Копіювати фото')}</button></div>`
    document.getElementById('ui')!.append(card)
    this.get('[data-open]').onclick=openAlbum
    this.get('[data-sheet]').onclick=openAlbum
    this.get('[data-save]').onclick=()=>{
      const file=this.file
      if(!file)return
      downloadPhoto(file,file.name)
      telemetry?.photoShare('download','original','card')
    }
    this.get('[data-copy]').onclick=async()=>{
      const file=this.file
      if(!file)return
      let message=tr('Фото скопійовано')
      try{await copyImage(file);telemetry?.photoShare('copy_image','original','card')}
      catch{message=tr('Не вдалося скопіювати. Завантажте фото.')}
      // Another shot may have replaced this one meanwhile.
      if(file===this.file){this.say(message);this.linger()}
    }
  }
  private get(selector:string){return this.card.querySelector<HTMLElement>(selector)!}
  private say(message:string){this.get('strong').textContent=message}
  private linger(){
    window.clearTimeout(this.timer)
    this.timer=window.setTimeout(()=>{
      // A finger leaves :hover behind on the last tapped element, so only a mouse counts.
      if(this.card.querySelector(':focus-visible')||!this.touch&&this.card.matches(':hover'))this.linger()
      else this.hide()
    },shownFor)
  }
  show(blob:Blob,date:number){
    this.hide()
    const file=this.file=new File([blob],photoName(date),{type:'image/png'})
    this.url=URL.createObjectURL(blob)
    this.card.querySelector('img')!.src=this.url
    this.get('[data-save]').textContent=tr('Завантажити фото')
    this.get('[data-save]').hidden=this.touch
    this.get('[data-copy]').hidden=this.touch||!copiesImages()
    this.card.hidden=false
    this.say(tr('Фото в альбомі гри'))
    this.linger()
  }
  hide(){
    window.clearTimeout(this.timer)
    this.card.hidden=true
    this.file=undefined
    this.card.querySelector('img')!.removeAttribute('src')
    // A full-size PNG stays in memory until its address is released.
    if(this.url)URL.revokeObjectURL(this.url)
    this.url=''
  }
}
