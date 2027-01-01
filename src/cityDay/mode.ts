import {device} from '../deviceProfile.ts'

// The City Day fair shuts the embankment road, so it is a day of its own and
// not a part of the ordinary city. Until it has dates, only `?fair` opens it.
export const asked=(search:string)=>new URLSearchParams(search).has('fair')
export const cityDay=asked(globalThis.location?.search??'')
/** Places in the background crowd for the visitors. */
export const throngRoom=cityDay?(device.mobile?160:760):0
