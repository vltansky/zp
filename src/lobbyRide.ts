import type {Controls} from './control.ts'
import {tr} from './i18n.ts'
import type {Player} from './motion.ts'
import {tours,type Ride} from './rides.ts'
// The transport picked in the start lobby, from the button to the first hint.
export class LobbyRide{
  private ui:Controls
  private player:Player
  picked:Ride|undefined
  riding=false
  constructor(ui:Controls,player:Player){this.ui=ui;this.player=player}
  async start(){
    if(!this.picked||this.riding)return
    try{this.riding=await this.ui.startRide(this.picked)}catch(error){console.error('start ride',error)}
  }
  private note(ride:Ride){
    const notes:Partial<Record<Ride,string>>={
      stork:this.ui.touch?tr('Джойстик — поворот. Кнопки праворуч — вище й піке'):tr('A D — поворот, Пробіл — вище, Q — піке'),
      heli:tr('Гвинт розкручується. Зачекайте кілька секунд'),
      tram:this.ui.touch?tr('Ви водій трамвая. Джойстик уперед — хід, назад — гальмо'):tr('Ви водій трамвая. W — хід, S — гальмо, E — двері, G — дзвінок')
    }
    return notes[ride]
  }
  // After the opening: what to press, or the wait for a tram that is not here yet.
  async introduce(){
    const {ui,player,picked}=this
    if(!picked)return
    const from=[player.x,player.z]
    for(let i=0;!this.riding&&tours.includes(picked)&&i<180;i++){
      if(i%12===0)ui.toast(tr('Подаємо ваш транспорт…'),6200)
      await new Promise(resolve=>setTimeout(resolve,500))
      // A player who has driven off meanwhile is not pulled back.
      if(!player.drive||Math.hypot(player.x-from[0],player.z-from[1])>12)return
      if(!ui.paused&&ui.routeFleet?.()){await this.start();break}
    }
    const note=this.riding?this.note(picked):tr('Тут цей транспорт недоступний. Його можна вибрати в меню «Транспорт»')
    if(note)ui.toast(note,5200)
  }
}
