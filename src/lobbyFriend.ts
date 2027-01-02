import {friendLink} from './friendLink.ts'
import {shareFriend} from './friendShare.ts'
import {gameUrl} from './gameUrl.ts'
import {tr} from './i18n.ts'
import {commitName,savedNick} from './playerProfile.ts'
import {nickTerms} from './playerTerms.ts'
import {telemetry} from './telemetry.ts'

/** Before the city there is no guest number yet, so the friend finds this player by nickname. */
export function inviteFriend(root:HTMLElement,server:()=>number|undefined){
  const dialog=document.createElement('dialog')
  dialog.className='signIn'
  dialog.setAttribute('aria-labelledby','lobbyFriend')
  const touch=matchMedia('(pointer:coarse)').matches
  dialog.innerHTML='<h2 id="lobbyFriend">'+tr('Запросити друга')+'</h2><p>'+tr('Друг потрапить на ваш сервер і з’явиться поруч із вами. Гра впізнає вас за ніком.')+'</p>'+
    '<label>'+tr('Ваш нік')+'<input maxlength="20" autocomplete="off"></label>'+
    '<button type="button" class="go">'+(touch?tr('Надіслати посилання'):tr('Скопіювати посилання'))+'</button><p role="status"></p><button type="button" class="quiet">'+tr('Закрити')+'</button>'
  const nick=dialog.querySelector('input')!,said=dialog.querySelector('[role=status]')!,go=dialog.querySelector<HTMLButtonElement>('.go')!
  nick.value=savedNick()
  nickTerms(nick)
  go.onclick=async()=>{
    const name=commitName(nick).nick
    if(!name){said.textContent=tr('Напишіть нік, щоб друг вас знайшов.');nick.focus();return}
    const how=await shareFriend(friendLink(gameUrl,{nick:name},server())!,touch)
    telemetry?.used('friend','lobby-'+how)
    said.textContent=how==='shared'?tr('Надіслано. Тепер заходьте в місто, друг прийде до вас.'):
      how==='copied'?tr('Скопійовано. Надішліть другові й заходьте в місто.'):how==='failed'?tr('Не вдалося скопіювати посилання. Спробуйте ще раз.'):''
  }
  nick.onkeydown=e=>{if(e.key==='Enter'&&!e.isComposing){e.preventDefault();go.click()}}
  dialog.querySelector<HTMLElement>('.quiet')!.onclick=()=>dialog.close()
  // The lobby turns its pages with the arrow keys.
  dialog.onkeydown=e=>e.stopPropagation()
  dialog.onclick=e=>{if(e.target===dialog)dialog.close()}
  dialog.onclose=()=>dialog.remove()
  root.append(dialog)
  dialog.showModal()
  telemetry?.used('friend','lobby-open')
}
