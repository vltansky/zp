import {offerDesktop} from './desktopDownload.ts'
import {exitButton} from './exitApp.ts'
import {telemetry} from './telemetry.ts'
import {videoButton} from './videoRecorder.ts'

export {filmFrame} from './videoRecorder.ts'

/** The pause menu offers the app in a browser, and in the app a video and the way out. */
export function appMenu(parent:Element|null){
  offerDesktop(parent,'menu')
  videoButton(parent)
  exitButton(parent,'menu')
  // Tells whether installed apps take their updates.
  const version=/ZaporizhzhiaDesktop\/([\d.]+)/.exec(navigator.userAgent)?.[1]
  if(version)telemetry?.used('app',version.replaceAll('.','-'))
}
