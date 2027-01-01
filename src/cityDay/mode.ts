import {device} from '../deviceProfile.ts'

// The City Day fair shuts the embankment road, so it is a day of its own and
// not a part of the ordinary city. The menu and `?fair` open it at any time.
// The real ones were on 5 October 2013, 3 October 2015 and 8 October 2016, and
// the old date was 14 October, so for these two weeks it opens by itself.
const fairDay=(now:Date)=>now.getMonth()===9&&now.getDate()<=14
/** previewClient.js repeats this rule for the loading picture. */
export function asked(search:string,now?:Date){
  const params=new URLSearchParams(search)
  if(params.has('fair'))return true
  // A season picked in the menu or carried by a link keeps the ordinary city.
  return !!now&&fairDay(now)&&!params.has('season')&&!params.has('qa')
}
// Checks, robots and workers never depend on the calendar.
const today=globalThis.document&&!globalThis.navigator?.webdriver?new Date():undefined
export const cityDay=asked(globalThis.location?.search??'',today)
/** Places in the background crowd for the visitors. */
export const throngRoom=cityDay?(device.mobile?160:760):0
