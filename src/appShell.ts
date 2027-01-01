// The iPhone and iPad app (ios/) adds this name to the browser string. No imports: the
// statistics and the save code ask before anything else loads.
/** Inside the app there is no sign-in: Google refuses embedded pages, and Apple wants its
 * own sign-in beside it. Progress stays on the device, as for any guest. */
export const insideIosApp=()=>/\bZaporizhzhiaApp\//.test(globalThis.navigator?.userAgent??'')
