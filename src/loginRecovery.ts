import {RefusedSave} from './accountSync.ts'
import {tr} from './i18n.ts'

const transient=(error:unknown)=>error instanceof RefusedSave?
  error.status===429||error.status===408||error.status>=500:
  error instanceof TypeError||error instanceof SyntaxError||error instanceof DOMException&&error.name==='TimeoutError'

// Only reads and insert-if-absent initialization can be repeated. Never replay
// credentials, verification codes or redirects. Closed views cannot start another request.
export async function recover<T>(run:(signal:AbortSignal)=>Promise<T>,active:()=>boolean,retrying:()=>void){
  for(let attempt=0;;attempt++){
    if(!active())throw new DOMException('Closed','AbortError')
    try{return await run(AbortSignal.timeout(5500))}
    catch(error){
      if(!active()||attempt>=2||!transient(error)||!navigator.onLine)throw error
      retrying()
      await new Promise(resolve=>setTimeout(resolve,(attempt?1200:400)*(1+Math.random()*.25)))
    }
  }
}

export function loginMessage(error:unknown,signedIn:boolean){
  if(error instanceof RefusedSave){
    if(error.status===401)return tr('Сеанс завершився. Увійдіть знову.')
    if(error.status===409)return tr('Обліковий запис змінився в іншій вкладці. Відкрийте профіль знову.')
    if(error.status===429)return tr('Забагато запитів. Спробуйте за хвилину.')
  }
  if(!navigator.onLine||error instanceof TypeError)return tr('Немає зв’язку із сервером. Перевірте інтернет.')
  if(signedIn)return tr('Ви увійшли. Хмара тимчасово недоступна. Продовжуйте гру на цьому пристрої.')
  if(error instanceof DOMException&&error.name==='TimeoutError')return tr('Сервер не відповів вчасно. Спробуйте ще раз.')
  return tr('Не вдалося перевірити вхід. Спробуйте пізніше.')
}
