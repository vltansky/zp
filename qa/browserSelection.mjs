// game.css styles the shell and HUD. A CLI argument called "game" usually
// holds an HTML path, so it cannot tell us whether a survey exercises CSS.
const ui=new Set(['arrival','changeRequestPanel','chatDelivery','controlInterruptions',
  'firstDrive','games','launchGate','mapDrag','mobile','mobileMenu','mobileShare'])
const layout=/game\.css|getComputedStyle|getBoundingClientRect|\.boundingBox\(|\b(?:client|scroll|offset)(?:Width|Height)\b/
export function mentionsSource(file,name,text){
  if(file==='src/game.css')return ui.has(name)||layout.test(text)
  const stem=file.split('/').pop().replace(/\.[^.]+$/,'')
  if(stem.length<4)return false
  return name===stem||new RegExp('\\b'+stem.replace(/[.*+?^${}()|[\]\\]/g,'\\$&')+'\\b').test(text)
}
