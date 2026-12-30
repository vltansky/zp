import {english,tr} from '../i18n.ts'
import lviv from '../../assets/portals/lviv.webp'
import odesa from '../../assets/portals/odesa.webp'
import brovary from '../../assets/portals/brovary.webp'
import {readArrival,throughPortal,wayBack,type Town} from './protocol.ts'
import {gameUrl} from '../gameUrl.ts'

/** The address other towns know this one by, whatever page it is opened from. */
export const self:Town={name:'Zaporizhzhia',url:gameUrl}
// Games set in Ukrainian cities, in the order of the rings. None of them has a
// portal of its own. Nothing is loaded from the other towns while playing.
const towns:readonly [Town,Town,Town]=[
  {name:tr('Львів'),url:'https://lviver.com/play',image:lviv},
  {name:tr('Одеса'),url:'https://ivanbashkirov.com/odessa/?lang='+(english?'en':'uk'),image:odesa},
  {name:tr('Бровари'),url:'https://gamebro-ua.itch.io/brovary3d',image:brovary}]

/** This visit came through another town's portal. A link to a place wins. */
export const visiting=throughPortal(location.search)&&!location.hash
const back=visiting?wayBack(readArrival(location.search),towns):undefined
/** The ring a visitor steps out of. A town off the list takes the first ring for this visit. */
export const entry=back?Math.max(0,back.listed):0
export const gates:readonly Town[]=towns.map((town,i)=>back&&i===entry?back.town:town)
