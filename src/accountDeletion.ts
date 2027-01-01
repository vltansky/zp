import {tr} from './i18n.ts'

export const deletionSection=()=>`
    <section data-deletion hidden>
      <h3>${tr('Видалити обліковий запис?')}</h3>
      <p>${tr('Буде видалено назавжди:')}</p>
      <ul>
        <li>${tr('нікнейм, аватар і ваш вхід у гру')}</li>
        <li>${tr('прогрес, досягнення й точку старту')}</li>
        <li>${tr('фото в хмарі та публічні посилання на них')}</li>
        <li>${tr('ваше посилання для друзів, лічильники запрошень і години VIP')}</li>
      </ul>
      <p>${tr('Гостьовий прогрес і фото на цьому пристрої залишаться. Надіслані запити на зміни не пов’язані з обліковим записом.')}</p>
      <form>
        <label><input type="checkbox" required> ${tr('Розумію, що скасувати це неможливо')}</label>
        <button type="submit" data-danger disabled>${tr('Видалити назавжди')}</button>
        <button type="button" data-keep>${tr('Залишити обліковий запис')}</button>
      </form>
    </section>`

/** The second screen of the account window. `unfinished`: an earlier attempt stopped half way. */
export function showDeletion(panel:HTMLElement,unfinished:boolean,remove:()=>Promise<void>,status:(message:string,error?:boolean)=>void){
  const member=panel.querySelector<HTMLElement>('[data-member]')!
  const section=panel.querySelector<HTMLElement>('[data-deletion]')!
  const form=section.querySelector('form')!,check=form.querySelector('input')!
  const send=form.querySelector<HTMLButtonElement>('[data-danger]')!,keep=form.querySelector<HTMLButtonElement>('[data-keep]')!
  form.reset()
  send.disabled=true
  // Part of the data is already gone, so there is no account to go back to.
  keep.hidden=unfinished
  keep.disabled=false
  check.disabled=false
  member.hidden=true
  section.hidden=false
  status(unfinished?tr('Видалення не завершилося. Спробуйте ще раз.'):'',unfinished)
  panel.scrollTop=0
  check.focus()
  check.onchange=()=>{send.disabled=!check.checked}
  keep.onclick=()=>{
    section.hidden=true
    member.hidden=false
    status('')
    member.querySelector<HTMLElement>('[data-delete-account]')?.focus()
  }
  form.onsubmit=async event=>{
    event.preventDefault()
    if(send.disabled)return
    send.disabled=keep.disabled=check.disabled=true
    status(tr('Видаляємо обліковий запис…'))
    try{await remove()}
    catch(error){
      console.error('Wix account deletion:',error)
      status(tr('Видалення не завершилося. Спробуйте ще раз.'),true)
      // Some of the data may be gone already. Reopening the window asks the site what is left.
      keep.hidden=true
      send.disabled=check.disabled=false
    }
  }
}
