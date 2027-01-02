import {tr} from './i18n.ts'
import {chooseStatistics,privacySignal,statisticsGrant} from './statisticsConsent.ts'

export function statisticsOption(anchor:HTMLElement){
  const row=document.createElement('label'),box=document.createElement('input')
  const caption=document.createElement('span')
  box.id='statistics'
  box.type='checkbox'
  row.append(caption,box)
  anchor.before(row)
  function sync(){
    box.disabled=privacySignal()
    box.checked=!!statisticsGrant()
    caption.textContent=box.disabled?tr('Статистику вимкнено в браузері'):tr('Ділитися статистикою гри з наступного запуску')
  }
  sync()
  box.onchange=()=>{
    const saved=chooseStatistics(box.checked)
    sync()
    if(!saved)caption.textContent=tr('Не вдалося зберегти вибір. Перевірте налаштування браузера.')
  }
  window.addEventListener('storage',sync)
  window.addEventListener('pageshow',sync)
}
