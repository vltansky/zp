// What players change in the city: the form for what is wrong, the card when a change is live, the first tasks.
import {changeAccepted} from './changeAccepted.ts'
import {changeRequestPanel} from './changeRequestPanel.ts'
import type {Controls} from './control.ts'
import {firstPlaces} from './firstPlaces.ts'
import {timedIdeas} from './timedIdeas.ts'
import type {Place} from './types.ts'

export function playerChanges(ui:Controls,garage:string[],frame:()=>HTMLCanvasElement,jump:(p:Place)=>void){
  changeRequestPanel(ui,garage,frame)
  changeAccepted(ui,jump)
  firstPlaces(ui)
  timedIdeas(ui)
}
