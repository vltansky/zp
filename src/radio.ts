const song='KHORTA · Запоріжжя — це Україна'
const video='h_3nDNG0-LU'

export function radio(){
  const panel=document.createElement('section')
  panel.id='radio'
  panel.hidden=true
  panel.innerHTML=`<header><a href="https://www.youtube.com/watch?v=${video}" target="_blank" rel="noopener">${song}</a><button aria-label="Stop radio">×</button></header>`
  document.body.append(panel)
  const close=()=>{
    // Removing the player stops streaming even when the HUD is hidden.
    panel.querySelector('iframe')?.remove()
    panel.hidden=true
  }
  panel.querySelector('button')!.onclick=close
  return ()=>{
    if(!panel.hidden){close();return}
    // A standalone file cannot send the HTTP referrer required by YouTube.
    if(location.protocol==='file:'){
      panel.querySelector('a')!.click()
      return
    }
    const frame=document.createElement('iframe')
    frame.title=song
    frame.allow='autoplay; encrypted-media'
    frame.referrerPolicy='strict-origin-when-cross-origin'
    frame.src='https://www.youtube-nocookie.com/embed/'+video+'?autoplay=1&playsinline=1'
    panel.append(frame);panel.hidden=false
  }
}
