// The apps add their name to the browser string: ios/ and desktop/. No imports: the
// statistics and the save code ask before anything else loads.
const named=(name:string)=>(globalThis.navigator?.userAgent??'').includes(name+'/')
export const insideIosApp=()=>named('ZaporizhzhiaApp')
/** Windows and Mac. */
export const insideDesktopApp=()=>named('ZaporizhzhiaDesktop')
/** Since 1.4 the app hands the page its own sound and saves videos (desktop/main.mjs). */
export const recordsVideo=()=>/ZaporizhzhiaDesktop\/(?:1\.(?:[4-9]|\d\d)|[2-9]|\d\d)/.test(globalThis.navigator?.userAgent??'')
export const insideShell=()=>insideIosApp()||insideDesktopApp()
/** iPads report a Mac with a touch screen. */
export const deviceOs=(agent:string,touch=0)=>/iPhone|iPad|iPod/.test(agent)||/Mac/.test(agent)&&touch>1?'ios':
  /Android/.test(agent)?'android':
  /Mac/.test(agent)?'mac':
  /Windows|Win32|Win64|WOW64/.test(agent)?'win':
  /Linux|X11/.test(agent)?'linux':'other'
/** A page opened inside Telegram, Instagram and the like, without the browser's own settings. */
export const inAppBrowser=(agent:string)=>/Instagram|Telegram|FBAN|FBAV|FB_IAB|TikTok|BytedanceWebview|musical_ly|Viber|\bLine\/|; wv\)|\bwv\b/i.test(agent)
  ||/iPhone|iPad|iPod/.test(agent)&&/AppleWebKit/.test(agent)&&!/Safari\/|CriOS|FxiOS|EdgiOS|OPiOS/.test(agent)
/** Google refuses embedded pages. The Windows and Mac app signs in through the browser since
 * 1.1 (desktop/login.mjs). The iPhone app does not: Apple wants its own sign-in beside it.
 * Without one, progress stays on the device, as for any guest. */
export const withoutAccounts=()=>insideIosApp()||/ZaporizhzhiaDesktop\/1\.0\./.test(globalThis.navigator?.userAgent??'')

const appKey='zp-android-app'
/** The Android app opens this page in Chrome and names itself as the referrer of its first page.
 * The tab remembers it, because sign-in comes back with another referrer. */
export function insideAndroidApp(){
  const opened=/^android-app:\/\/com\.vltansky\.zp(\/|$)/.test(document.referrer??'')
  try{
    if(opened)sessionStorage.setItem(appKey,'1')
    return opened||sessionStorage.getItem(appKey)==='1'
  }catch{return opened}
}
