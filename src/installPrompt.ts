interface InstallPrompt extends Event{
  prompt():Promise<void>
  userChoice:Promise<{outcome:'accepted'|'dismissed'}>
}

export let pending:InstallPrompt|undefined
export let installed=false
let refresh=()=>{}

// Guests keep everything here, so ask the browser not to clear it. It may decline,
// or not implement persistence at all. Launch never waits on storage.
export async function retainGameData(){
  try{
    const storage=navigator.storage
    if(storage?.persist&&!await storage.persisted?.())await storage.persist()
  }catch{/* Best-effort caching still works. */}
}

// Chrome may offer installation while the city and its controls are still loading.
if(typeof window!=='undefined'&&window.top===window&&window.isSecureContext&&location.protocol!=='file:'){
  if(matchMedia('(display-mode: standalone)').matches||(navigator as Navigator&{standalone?:boolean}).standalone)
    void retainGameData()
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
    void retainGameData()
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
