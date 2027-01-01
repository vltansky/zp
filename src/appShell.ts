// The apps add their name to the browser string: ios/ and desktop/. No imports: the
// statistics and the save code ask before anything else loads.
const named=(name:string)=>(globalThis.navigator?.userAgent??'').includes(name+'/')
export const insideIosApp=()=>named('ZaporizhzhiaApp')
/** Windows and Mac. */
export const insideDesktopApp=()=>named('ZaporizhzhiaDesktop')
/** In these apps there is no sign-in: Google refuses embedded pages, and Apple wants its
 * own sign-in beside it. Progress stays on the device, as for any guest. */
export const insideShell=()=>insideIosApp()||insideDesktopApp()
