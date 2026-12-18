// Only the title menu before the first entry starts the theme. Once the menu
// has closed, the pause menu stays silent so it cannot override the player's audio.
export function menuThemeCue(){
  let entered=false
  return (open:boolean)=>{
    if(!open)entered=true
    return open&&!entered
  }
}
