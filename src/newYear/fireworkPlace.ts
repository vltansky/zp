import {tr} from '../i18n.ts'
import type {Place} from '../types.ts'
import {launchStand} from './showPlan.ts'

// Face the button from the open approach, outside the stand's collision volume.
export const fireworkPlace:Place={
  id:'fireworks',name:tr('Салют на площі Фестивальній'),current:tr('Пульт салюту'),
  note:tr('Підійдіть до жовтої кнопки біля ялинки.'),
  p:[launchStand[0]+2.4,launchStand[1]-3.2],target:[...launchStand]
}
