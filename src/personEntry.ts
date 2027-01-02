import {ownPerson} from './person.ts'
import {telemetry} from './telemetry.ts'

// The button stands in the pause menu of control.ts. The panel loads on the first press.
export const openPerson=()=>void import('./personPanel.ts').then(m=>m.personPanel()).catch(error=>console.warn('Person panel',error))
document.addEventListener('click',e=>{if(e.target instanceof Element&&e.target.closest('#personMenu'))openPerson()})
// Who keeps a choice from an earlier visit.
if(ownPerson().body)telemetry?.used('person','kept')
