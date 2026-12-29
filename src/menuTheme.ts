// The title theme is mastered to about -20 LUFS with softened highs. At this gain
// it sits near -34 LUFS, about 13 dB quieter than the earlier loud master at 0.2.
// Mute is applied separately through the element's muted flag.
export const MENU_THEME_VOLUME=.2
// The theme rises in gently and fades out quickly once the player leaves the menu.
export const MENU_THEME_FADE_IN=3
export const MENU_THEME_FADE_OUT=.6

// Only the title menu before the first entry plays the theme. Closing the menu
// stops it, and the pause menu stays silent so it cannot override the player's audio.
export function menuThemeCue(){
  let entered=false
  return (open:boolean)=>{
    if(!open)entered=true
    return open&&!entered
  }
}

// Linear gain ramp from `from` to `to` over `seconds`, clamped to the ends.
export function fadeLevel(from:number,to:number,seconds:number,elapsed:number){
  if(seconds<=0)return to
  const t=Math.min(1,Math.max(0,elapsed/seconds))
  return from+(to-from)*t
}
