import {setKioskLight} from './kioskAtlas.ts'
import {openAt,shopHour} from './shopHours.ts'

const kioskRow=2
// Doors, windows and booths follow the scene clock, never the wall clock.
export function setShopTime(hour:number,day:number){
  shopHour.value=hour
  setKioskLight(openAt(kioskRow,hour)?Math.pow(1-day,1.5):0)
}
