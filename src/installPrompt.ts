interface InstallPrompt extends Event{
  prompt():Promise<void>
  userChoice:Promise<{outcome:'accepted'|'dismissed'}>
}

export let pending:InstallPrompt|undefined
export let installed=false
let refresh=()=>{}

// Chrome may offer installation while the city and its controls are still loading.
if(typeof window!=='undefined'&&/Android/i.test(navigator.userAgent)&&window.top===window){
  const key='zp-installed'
  try{installed=localStorage.getItem(key)==='1'}catch{}
  window.addEventListener('beforeinstallprompt',event=>{
    // An offer after an uninstall supersedes the last confirmed installation.
    installed=false
    try{localStorage.removeItem(key)}catch{}
    event.preventDefault()
    pending=event as InstallPrompt
    refresh()
  })
  window.addEventListener('appinstalled',()=>{
    installed=true
    try{localStorage.setItem(key,'1')}catch{}
    pending=undefined
    refresh()
  })
}

export function watchInstall(update:()=>void){
  refresh=update
  refresh()
}

export async function requestInstall(){
  const offer=pending
  if(!offer)return
  pending=undefined
  await offer.prompt()
  installed=(await offer.userChoice).outcome==='accepted'||installed
  return installed
}
