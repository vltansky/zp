// The apps add their name to the browser string: ios/ and desktop/. No imports: the
// statistics and the save code ask before anything else loads.
const named=(name:string)=>(globalThis.navigator?.userAgent??'').includes(name+'/')
export const insideIosApp=()=>named('ZaporizhzhiaApp')
/** Windows and Mac. */
export const insideDesktopApp=()=>named('ZaporizhzhiaDesktop')
export const insideShell=()=>insideIosApp()||insideDesktopApp()
/** Google refuses embedded pages. The Windows and Mac app signs in through the browser since
 * 1.1 (desktop/login.mjs). The iPhone app does not: Apple wants its own sign-in beside it.
 * Without one, progress stays on the device, as for any guest. */
export const withoutAccounts=()=>insideIosApp()||/ZaporizhzhiaDesktop\/1\.0\./.test(globalThis.navigator?.userAgent??'')
