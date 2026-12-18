// The title theme sits under the menu as background ambience, about 7 dB below
// the earlier 0.45 level. Mute is applied separately through the element's muted flag.
export const MENU_THEME_VOLUME=.2

// Only the title menu before the first entry starts the theme. Once the menu
// has closed, the pause menu stays silent so it cannot override the player's audio.
export function menuThemeCue(){
  let entered=false
  return (open:boolean)=>{
    if(!open)entered=true
    return open&&!entered
  }
}
