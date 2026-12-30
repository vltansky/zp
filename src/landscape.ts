import {tr} from './i18n.ts'
import {device} from './deviceProfile.ts'

export function desktopTip(){
  if(!device.mobile||new URLSearchParams(location.search).has('qa'))return
  // The loading screen owns the tip so it disappears before the controls appear.
  const tip=document.createElement('p')
  tip.id='desktopTip'
  tip.textContent=tr('На комп’ютері гра працює плавніше й керувати зручніше.')
  document.getElementById('loading')?.append(tip)
}
