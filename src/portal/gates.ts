import {tr} from '../i18n.ts'
import warsaw from '../../assets/portals/warsaw.webp'
import vienna from '../../assets/portals/vienna.webp'
import {readArrival,throughPortal,wayBack,type Town} from './protocol.ts'

/** The address other towns know this one by, whatever page it is opened from. */
export const self:Town={name:'Zaporizhzhia',url:'https://www.vltansky.com/zp/'}
// Our own copy of the list at https://github.com/wzs/town-portals#places, in the
// order of the rings. Nothing is loaded from the other towns while playing.
const towns:readonly [Town,Town]=[
  {name:tr('Варшава'),url:'https://warsaw.pawelwrzosek.com',image:warsaw},
  {name:tr('Відень'),url:'https://vienna.homemade.dev',image:vienna}]

/** This visit came through another town's portal. A link to a place wins. */
export const visiting=throughPortal(location.search)&&!location.hash
const back=visiting?wayBack(readArrival(location.search),towns):undefined
/** The ring a visitor steps out of. A town off the list takes the first ring for this visit. */
export const entry=back?Math.max(0,back.listed):0
export const gates:readonly Town[]=towns.map((town,i)=>back&&i===entry?back.town:town)
