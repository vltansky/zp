import {tr} from './i18n.ts'

// Ukrainian count of people: 1 гравець, 2 гравці, 5 гравців, 21 гравець.
export function players(n:number){
  const ten=n%10,hundred=n%100
  const word=ten===1&&hundred!==11?tr('гравець'):ten>=2&&ten<=4&&(hundred<12||hundred>14)?tr('гравці'):tr('гравців')
  return n+' '+word
}
