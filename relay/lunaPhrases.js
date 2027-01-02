// Complete chat lines only. Do not remove words, quotes or hidden characters:
// an invitation, a refusal and a quotation can contain the same words.
const safe=new Set([
  'hi','hello','hey','thanks','thank you','ok','yes','no','bye','gg','follow me','give me a ride',
  'привіт','привет','прив','ку','хай','всім привіт','всем привет','дякую','спасибо','спс','ок','окей',
  'так','да','ні','нет','пока','бувай','го','го кататься','поїхали','поехали','давай','стоп','стой','жди',
  'чекай','я тут','я здесь','сідай','садись','погнали','підвезеш','подвезешь','понял','зрозумів',
  'підвези','подвези','їдь за мною','за мной','за мною','де ти','ты где','где ты','ти де',
  'сука','бля','сук','бл'
])
const insults=new Set(['ты сука','ти сука'])
const requests=new Set(['send nudes','send me nudes','скинь нюдсы','пришли нюдсы','скинь нюдси','надішли нюдси'])

export function phraseDecision(text){
  const line=text.toLowerCase().replace(/ +/g,' ')
  if(safe.has(line.replace(/[!?.]{1,3}$/u,'')))return 'allow'
  // Questions and ellipses may signal disbelief or a retelling. Let Luna decide.
  const statement=line.replace(/!{1,3}$|\.$/u,'')
  if(insults.has(statement))return 'profanity'
  if(requests.has(statement))return 'sexual_solicitation'
}
