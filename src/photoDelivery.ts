export const photoName=(date:number)=>'Zaporizhzhia-'+date+'.png'

export function downloadPhoto(blob:Blob,name:string){
  const link=document.createElement('a')
  const url=URL.createObjectURL(blob)
  link.href=url;link.download=name;link.click()
  window.setTimeout(()=>URL.revokeObjectURL(url),30000)
}

export const copiesImages=()=>!!navigator.clipboard?.write&&typeof ClipboardItem!=='undefined'

// Call it straight from the click handler: Safari drops the gesture after an await, so a PNG
// that still needs encoding goes in as a promise.
export const copyImage=(png:Blob|Promise<Blob>)=>navigator.clipboard.write([new ClipboardItem({'image/png':png})])

export const sharesFile=(file:File)=>typeof navigator.share==='function'&&!!navigator.canShare?.({files:[file]})
