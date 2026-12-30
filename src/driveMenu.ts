// The board stays in Ukrainian. Only the interactive menu is translated.
export const driveMenu=[
  {id:'burger',name:'Бургер',price:25,minutes:5},
  {id:'fries',name:'Картопля фрі',price:15,minutes:4},
  {id:'coffee',name:'Кава',price:12,minutes:3}
] as const
export type DriveItem=typeof driveMenu[number]
