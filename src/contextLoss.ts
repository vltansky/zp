import {menu} from './menu.ts'

// The browser drops the WebGL context when the GPU or the tab runs out of
// memory. Three stops drawing, but the streamed pages, cube probes and the
// shadow cache cannot be rebuilt in place, so offer a clean reload instead
// of a frozen or black canvas.
export function lostContext(canvas:HTMLCanvasElement){
  canvas.addEventListener('webglcontextlost',e=>{
    e.preventDefault()
    if(document.getElementById('lost'))return
    if(menu.open)menu.close()
    const note=document.createElement('div')
    note.id='lost';note.setAttribute('role','alert')
    note.textContent='Пристрою забракло графічної пам’яті. '
    const reload=document.createElement('button')
    reload.textContent='Перезавантажити'
    reload.onclick=()=>location.reload()
    note.append(reload)
    document.body.append(note)
  })
}
