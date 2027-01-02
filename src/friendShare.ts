import {tr} from './i18n.ts'

/** Hands a friend's link to the phone's own menu, or puts it in the clipboard. */
export async function shareFriend(url:string,touch:boolean):Promise<'shared'|'copied'|'cancel'|'failed'>{
  const text=tr('Я граю в 3D-Запоріжжя. Заходь, опинишся поруч зі мною!')
  if(touch&&typeof navigator.share==='function'){
    try{await navigator.share({text,url});return 'shared'}
    catch(error){if((error as Error)?.name==='AbortError')return 'cancel'}
  }
  try{await navigator.clipboard.writeText(text+'\n'+url);return 'copied'}
  catch{return 'failed'}
}
