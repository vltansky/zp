import {tr} from '../i18n.ts'
import type {WheelStyle} from '../carWheels.ts'

// What the task money buys. Prices are set for the game, so that all of it
// together costs less than all the tasks pay. Paint is free, see carPaint.ts.
export interface Ware{id:string;name:string;note:string;price:number}
export interface Rim extends Ware{style:WheelStyle}
export const rod:Ware={id:'rod',name:tr('Своя вудка'),note:tr('Ловіть де завгодно біля Дніпра. Волосінь міцніша за позичену'),price:300}
const rim=(id:string,name:string,style:WheelStyle,price:number):Rim=>({id:'rims-'+id,name,note:tr('Для «Таврії», ЗАЗ-965 і Lanos'),price,style})
export const rims:readonly Rim[]=[
  rim('classic',tr('Диски від «Жигулів»'),'classic',300),rim('samara',tr('Диски від «Самари»'),'samara',380),rim('dome',tr('Хромовані ковпаки'),'dome',260)
]
export const coffee={price:12,minutes:3}
