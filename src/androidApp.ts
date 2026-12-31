import {icon} from './controlIcons.ts'
import {tr} from './i18n.ts'

// Built from android/ and kept in public/, so the file and this link are published together.
export const androidVersion='1.0.1'
export const androidApk=`https://www.vltansky.com/zp/zaporizhzhia-${androidVersion}.apk`

const appKey='zp-android-app'
/** The app opens this same page in Chrome and names itself as the referrer of its first page. */
function insideApp(){
  if(matchMedia('(display-mode: standalone)').matches)return true
  try{
    if(document.referrer.startsWith('android-app://com.vltansky.zp'))sessionStorage.setItem(appKey,'1')
    return sessionStorage.getItem(appKey)==='1'
  }catch{return false}
}

/** A download link for Android browsers, or nothing on other devices and inside the app. */
export const androidDownload=()=>/Android/i.test(navigator.userAgent)&&!insideApp()
  ?`<a class="androidApk" href="${androidApk}" download>${icon('install')}${tr('Завантажити APK')}</a>`:''
