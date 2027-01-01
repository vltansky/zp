import {icon} from './controlIcons.ts'
import {tr} from './i18n.ts'
import {insideAndroidApp} from './telemetry.ts'

// Built from android/ and kept in public/, so the file and this link are published together.
export const androidVersion='1.0.1'
export const androidApk=`https://www.vltansky.com/zp/zaporizhzhia-${androidVersion}.apk`

const insideApp=()=>insideAndroidApp()||matchMedia('(display-mode: standalone)').matches

/** A download link for Android browsers, or nothing on other devices and inside the app. */
export const androidDownload=()=>/Android/i.test(navigator.userAgent)&&!insideApp()
  ?`<a class="androidApk" href="${androidApk}" download>${icon('install')}${tr('Завантажити APK')}</a>`:''
