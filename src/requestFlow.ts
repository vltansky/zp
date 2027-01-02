import {tr} from './i18n.ts'
// Change requests start as text; voice records at once when the player chose it. Enter sends and returns to the game, Escape drops it.
import {compose,type InputMethod,type Result} from './changeRequests.ts'
import type {Clip,VoiceRecorder} from './voiceRecorder.ts'

// Enter right after opening would send a breath: the recording keeps going until it holds a word.
export const minAudioSec=1
export const unsupportedNote=tr('Запис голосу недоступний у цьому браузері. Напишіть текст і натисніть Enter')
export const silentNote=tr('Запис без звуку: мікрофон нічого не почув. Перевірте, який мікрофон вибрано, перезапишіть або напишіть текст')
export type Outgoing={text:string,method:InputMethod,clip?:Clip}
type Mic=Pick<VoiceRecorder,'supported'|'state'|'clip'|'seconds'|'start'|'stop'|'cancel'|'discard'>
export type FlowView={
  text():string
  method():InputMethod|undefined
  // Switch to the text mode and focus the field; the player did not choose it, so it is not remembered.
  manual():void
  say(message:string,kind?:''|'error'|'done'):void
  busy(on:boolean):void
  // The server refused or storage is full: the form stays with its clip and text for a retry.
  failed(message:string,reason?:string):void
  // Sent or queued: the panel closes and the game continues.
  sent(result:Exclude<Result,{state:'failed'}>):void
}

export function requestFlow(mic:Mic,send:(request:Outgoing)=>Promise<Result>,view:FlowView){
  let active=false,sending=false
  return {
    get active(){return active},
    get sending(){return sending},
    // Called inside the I or tap handler so the permission prompt counts as a user gesture.
    // The text mode opens without the microphone.
    open(record=true){
      if(active)return
      active=true
      if(!record)return
      if(!mic.supported){view.say(unsupportedNote,'error');view.manual();return}
      void mic.start()
    },
    // A denied or missing microphone leaves the text field ready instead of a dead form.
    error(message:string){
      if(!active)return
      view.say(message,'error')
      if(!sending&&mic.state==='idle'&&!mic.clip)view.manual()
    },
    async submit(){
      if(!active||sending)return
      const typed=!!view.text().trim()
      if(!typed&&mic.state==='starting'){view.say(tr('Вмикаємо мікрофон…'));return}
      if(!typed&&mic.state==='recording'&&mic.seconds<minAudioSec){view.say(tr('Говоріть: запис уже йде'));return}
      sending=true;view.busy(true)
      const clip=await mic.stop()
      const ready=compose(view.text(),view.method(),!!clip)
      if('error' in ready){sending=false;view.busy(false);view.say(ready.error,'error');view.manual();return}
      // The player can edit the text while the recorder flushes its last chunk.
      if(clip?.silent&&!ready.text){sending=false;view.busy(false);view.say(silentNote,'error');return}
      view.say(tr('Надсилання…'))
      let result:Result
      try{result=await send({text:ready.text,method:ready.method,clip})}
      catch{result={state:'failed',message:tr('Не вдалося надіслати. Спробуйте ще раз')}}
      sending=false;view.busy(false)
      // The clip stays for Enter or «Повторити».
      if(result.state==='failed'){view.failed(result.message,result.reason);return}
      active=false
      mic.discard()
      view.sent(result)
    },
    // Escape or the cross: nothing is sent and the microphone is released.
    cancel(){
      if(!active||sending)return false
      active=false
      void mic.cancel()
      return true
    }
  }
}
