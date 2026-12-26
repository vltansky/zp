import {device} from './deviceProfile.ts'

type Orientation={lock?:(to:'landscape')=>Promise<void>}

// Only the explicit fullscreen button requests a turn. iOS lacks the API.
export async function lockLandscape(orientation:Orientation|undefined=screen.orientation as Orientation|undefined){
  try{await orientation?.lock?.('landscape')}catch{/* The player can still turn the phone. */}
}

export function desktopTip(){
  if(!device.mobile||new URLSearchParams(location.search).has('qa'))return
  // The loading screen owns the tip so it disappears before the controls appear.
  const tip=document.createElement('p')
  tip.id='desktopTip'
  tip.textContent='На комп’ютері гра працює плавніше й керувати зручніше.'
  document.getElementById('loading')?.append(tip)
}
