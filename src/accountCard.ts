import {avatars,avatarKey,validAvatar} from './accountAvatar.ts'
import {applyNickname} from './accountEntry.ts'
import {experience,readProgress} from './accountProgress.ts'
import {icon} from './controlIcons.ts'
import {tr} from './i18n.ts'
import {nameField} from './playerProfile.ts'
import {showMilestones} from './profileMilestones.ts'
import {playerStore} from './playerSave.ts'
import {telemetry} from './telemetry.ts'

export async function portrait(file:Blob){
  if(!['image/png','image/jpeg','image/webp'].includes(file.type)||file.size>10*1024*1024)throw new Error()
  const bitmap=await createImageBitmap(file)
  try{
    const canvas=document.createElement('canvas')
    canvas.width=canvas.height=96
    const w=bitmap.width,h=bitmap.height,size=Math.min(w,h)
    canvas.getContext('2d')!.drawImage(bitmap,(w-size)/2,(h-size)/2,size,size,0,0,96,96)
    return canvas.toDataURL('image/jpeg',.78)
  }finally{bitmap.close()}
}

export function showCard(panel:HTMLElement,nick:string,member:string,current:()=>boolean,status:(message:string,error?:boolean)=>void){
  const root=panel.querySelector<HTMLElement>('[data-card]')!
  root.innerHTML=`
    <button type="button" data-face aria-label="${tr('Вибрати фото для профілю')}" title="${tr('Вибрати фото для профілю')}"></button>
    <div><label data-nickname for="cardNick">${tr('Нікнейм')}</label>
    <input id="cardNick" class="nick" maxlength="20" autocomplete="off" placeholder="${tr('Гість')}"><span data-title hidden></span></div>
    <input type="file" hidden accept="image/jpeg,image/png,image/webp">`
  nameField(root.querySelector('#cardNick')!,nick,applyNickname)
  const data=readProgress(member)
  showMilestones(panel,data,status)
  const xp=experience(data)
  panel.querySelector('[data-level]')!.textContent=(1+Math.floor(xp/100))+' · '+xp+' XP'
  const bar=panel.querySelector('progress')!
  bar.value=xp%100
  bar.setAttribute('aria-label',tr('Досвід до наступного рівня'))
  const face=root.querySelector<HTMLButtonElement>('[data-face]')!
  const picker=root.querySelector<HTMLInputElement>('[type=file]')!
  let revision=0
  function render(value:string){
    if(value.startsWith('data:')){
      const image=new Image()
      image.alt=''
      image.src=value
      face.replaceChildren(image)
    }else face.innerHTML=icon(value)
  }
  // Players who picked a built-in symbol before the picker was removed keep it.
  const saved=playerStore.getItem(avatarKey)
  render(validAvatar(saved)?saved:avatars[0])
  function select(value:string){
    if(!validAvatar(value))throw new Error()
    playerStore.setItem(avatarKey,value)
    render(value)
  }
  face.onclick=()=>picker.click()
  picker.onchange=async()=>{
    const file=picker.files?.[0]
    if(!file)return
    picker.value=''
    // A slow decode must not replace a later choice or another member's photo.
    const version=++revision
    try{
      const value=await portrait(file)
      if(!current()||version!==revision)return
      select(value)
      telemetry?.used('avatar','photo')
    }catch{
      if(!current()||version!==revision)return
      telemetry?.used('avatar','failed')
      status(tr('Не вдалося зберегти аватар.'),true)
    }
  }
}
