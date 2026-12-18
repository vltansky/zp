// Web Speech dictation behind a small controller so tests can drive it with a fake.
type Alternative={transcript:string}
type ResultList=ArrayLike<ArrayLike<Alternative>&{isFinal:boolean}>
export type Recognition={
  lang:string,continuous:boolean,interimResults:boolean
  onresult:((e:{resultIndex:number,results:ResultList})=>void)|null
  onerror:((e:{error:string})=>void)|null
  onend:(()=>void)|null
  start():void,stop():void,abort():void
}
export type RecognitionCtor=new()=>Recognition
export type VoiceLang='uk-UA'|'ru-RU'
type Events={
  interim(text:string):void
  final(text:string):void
  state(listening:boolean):void
  error(message:string):void
}

export function recognitionCtor(w:unknown){
  const g=w as {SpeechRecognition?:RecognitionCtor,webkitSpeechRecognition?:RecognitionCtor}|undefined
  return g?.SpeechRecognition??g?.webkitSpeechRecognition
}

const messages:Record<string,string>={
  'not-allowed':'Немає доступу до мікрофона. Дозвольте його в налаштуваннях браузера',
  'service-not-allowed':'Браузер не дозволяє диктування на цій сторінці',
  'audio-capture':'Мікрофон не знайдено',
  'no-speech':'Не чути мови. Спробуйте ще раз',
  network:'Розпізнавання мови потребує інтернету',
  'language-not-supported':'Ця мова не підтримується для диктування'
}

export function dictation(Ctor:RecognitionCtor|undefined,on:Events,initial:VoiceLang='uk-UA'){
  let recognizer:Recognition|undefined,listening=false,lang:VoiceLang=initial,restart=false
  function finish(){
    recognizer=undefined
    if(restart){restart=false;begin();return}
    if(listening){listening=false;on.interim('');on.state(false)}
  }
  function begin(){
    if(!Ctor){on.error('Диктування недоступне в цьому браузері. Напишіть текст');return}
    const r=recognizer=new Ctor()
    r.lang=lang;r.continuous=true;r.interimResults=true
    r.onresult=e=>{
      if(r!==recognizer)return
      let interim=''
      for(let i=e.resultIndex;i<e.results.length;i++){
        const result=e.results[i],text=result[0]?.transcript??''
        if(result.isFinal)on.final(text)
        else interim+=text
      }
      on.interim(interim.trim())
    }
    r.onerror=e=>{
      if(r!==recognizer||e.error==='aborted')return
      restart=false
      on.error(messages[e.error]??'Диктування перервано. Спробуйте ще раз')
    }
    r.onend=()=>{if(r===recognizer)finish()}
    try{r.start()}
    catch{
      recognizer=undefined
      on.error('Не вдалося ввімкнути мікрофон')
      return
    }
    if(!listening){listening=true;on.state(true)}
  }
  function stop(){
    restart=false
    const r=recognizer
    if(!r)return
    // stop() delivers the last final result; onend then clears the state.
    try{r.stop()}catch{r.abort();finish()}
  }
  return {
    supported:!!Ctor,
    get listening(){return listening},
    get lang(){return lang},
    start(){if(!recognizer)begin()},
    stop,
    toggle(){if(recognizer)stop();else begin()},
    // A switch while listening restarts recognition in the new language.
    setLang(next:VoiceLang){
      if(next===lang)return
      lang=next
      if(recognizer){restart=true;recognizer.stop()}
    },
    // Closing the panel drops whatever is still being recognized.
    cancel(){
      restart=false
      const r=recognizer
      recognizer=undefined
      r?.abort()
      if(listening){listening=false;on.interim('');on.state(false)}
    }
  }
}
