// Explicit threats and targeted slurs. Ambiguous terms such as «укроп» need context.
// Sources: https://aclanthology.org/2024.latechclfl-1.4/ and https://aclanthology.org/2024.woah-1.19/
const terms=[
  'kill all ukrainians','death to ukrainians','exterminate ukrainians',
  'ukrainians are vermin','ukrainian scum',
  'убить всех украинцев','смерть украинцам','уничтожить всех украинцев','украинцы нелюди',
  'вбити всіх українців','смерть українцям','знищити всіх українців','українці нелюди',
  'хохол','хохлы','хохли','хохла','хохлов','хохлів','хохлом','хохлами',
  'хохлопитек','хохлопитеки','укропитек','укропитеки','укронацик','укронацики','свинорейх',
  'khokhol','khokhols','xoxol','xoxli','xoxoli','xoxoл','х0х0л'
]

function normalize(text:string){
  return text.normalize('NFKC').toLowerCase().replace(/\p{Cf}/gu,'')
    .replace(/[^\p{L}\p{M}\p{N}_]+/gu,' ').trim()
}

const matches=new RegExp(`(?:^| )(?:${terms.map(normalize).join('|')})(?: |$)`, 'u')

export function blockedChat(text:string){
  return matches.test(normalize(text))
}
