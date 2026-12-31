import {tr} from '../i18n.ts'
import type {WheelStyle} from '../carWheels.ts'

// What the task money buys. Prices are set for the game, so that all of it
// together costs a little less than all the tasks pay.
export interface Ware{id:string;name:string;note:string;price:number}
export interface Paint extends Ware{hex:number}
export interface Rim extends Ware{style:WheelStyle}
export const rod:Ware={id:'rod',name:tr('Своя вудка'),note:tr('Ловіть де завгодно біля Дніпра. Волосінь міцніша за позичену'),price:300}
// Common enamels of Soviet and Ukrainian cars. The names say only the colour.
const paint=(id:string,name:string,hex:number,price=220):Paint=>({id:'paint-'+id,name,note:tr('Для «Таврії», ЗАЗ-965 і Lanos'),price,hex})
export const paints:readonly Paint[]=[
  paint('white',tr('Біла'),0xd9dad3),paint('red',tr('Червона'),0xa3201a),paint('blue',tr('Синя'),0x1f3f7d),paint('green',tr('Темно-зелена'),0x23422f),
  paint('cherry',tr('Вишнева'),0x4f1420),paint('yellow',tr('Жовта'),0xd9a51c),paint('black',tr('Чорна'),0x17181a,280)
]
const rim=(id:string,name:string,style:WheelStyle,price:number):Rim=>({id:'rims-'+id,name,note:tr('Для «Таврії», ЗАЗ-965 і Lanos'),price,style})
export const rims:readonly Rim[]=[
  rim('classic',tr('Диски від «Жигулів»'),'classic',300),rim('samara',tr('Диски від «Самари»'),'samara',380),rim('dome',tr('Хромовані ковпаки'),'dome',260)
]
export const coffee={price:12,minutes:3}
