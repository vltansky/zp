import {tr} from './i18n.ts'
import {device,recovering,rememberGraphicsLoss} from './deviceProfile.ts'
import {menu} from './menu.ts'

const failedKey='zp-graphics-failed',week=7*864e5

// A card that has lost the picture once may lack the memory for the largest
// buffers. It keeps the ordinary size for a week.
export function graphicsFailed(now=Date.now()){
  try{return now-Number(localStorage.getItem(failedKey)??-week)<week}catch{return false}
}

// The browser drops the WebGL context when the GPU or the tab runs out of
// memory. Three stops drawing, but the streamed pages, cube probes and the
// shadow cache cannot be rebuilt in place, so offer a clean reload instead
// of a frozen or black canvas.
export function lostContext(canvas:HTMLCanvasElement){
  let lost=false
  canvas.addEventListener('webglcontextlost',e=>{
    e.preventDefault()
    lost=true
    if(device.mobile)try{rememberGraphicsLoss(sessionStorage)}catch{/* URL retry still works. */}
    try{localStorage.setItem(failedKey,String(Date.now()))}catch{/* no storage */}
    if(document.getElementById('lost'))return
    if(menu.open)menu.close()
    const note=document.createElement('div')
    note.id='lost';note.setAttribute('role','alert')
    note.textContent=tr('Браузер зупинив 3D-графіку. ')
    const reload=document.createElement('button')
    const lighter=device.mobile&&!recovering
    reload.textContent=lighter?tr('Запустити з нижчою якістю'):tr('Перезавантажити')
    reload.onclick=()=>{
      if(!lighter)return location.reload()
      const url=new URL(location.href)
      url.searchParams.set('graphics','low')
      location.replace(url.href)
    }
    note.append(reload)
    document.body.append(note)
  },{once:true})
  return ()=>lost
}
