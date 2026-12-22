import {device,recovering} from './deviceProfile.ts'
import {menu} from './menu.ts'

// The browser drops the WebGL context when the GPU or the tab runs out of
// memory. Three stops drawing, but the streamed pages, cube probes and the
// shadow cache cannot be rebuilt in place, so offer a clean reload instead
// of a frozen or black canvas.
export function lostContext(canvas:HTMLCanvasElement){
  let lost=false
  canvas.addEventListener('webglcontextlost',e=>{
    e.preventDefault()
    lost=true
    if(document.getElementById('lost'))return
    if(menu.open)menu.close()
    const note=document.createElement('div')
    note.id='lost';note.setAttribute('role','alert')
    note.textContent='Браузер зупинив 3D-графіку. '
    const reload=document.createElement('button')
    const lighter=device.mobile&&!recovering
    reload.textContent=lighter?'Запустити з нижчою якістю':'Перезавантажити'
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
