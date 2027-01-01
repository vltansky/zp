// Only join complete fragments into narrow, whole-word forms. Concatenating the
// entire sentence would turn ordinary words such as «потребляти» into matches.
const disguised=/^(?:бля(?:ть|дь)?|(?:на|по|су|с)?ху(?:й|я|ю)|(?:на|по)хер|[фв]?п[ие]зд(?:а|у|е|и|ец)|(?:рас)?пид[оа]рас(?:ило|и|а|ов)?|уебан(?:и|ов|а)?|мудил[аи]|сьебал(?:а|и|о)?сь|(?:поа?д)?залупн(?:ий|ая|ое|ие))$/u
export function disguisedProfanity(text,nick=false){
  const words=text.normalize('NFKC').toLowerCase().replace(/\p{Cf}/gu,'')
    .replace(/[іы]/gu,'и').replace(/[ёє]/gu,'е').replace(/[ъ’'ʼ]/gu,'ь')
    .split(/[^\p{L}\p{N}]+/u).filter(Boolean)
  for(let i=0;i<words.length;i++){
    let joined=''
    // The longest supported forms are shorter than 16 characters, even split letter by letter.
    for(let j=i;j<words.length&&joined.length<16;j++){
      joined+=words[j]
      const word=joined.replace(/(.)\1+/gu,'$1')
      if(!nick&&word==='бля')continue
      if(disguised.test(word))return true
    }
  }
  return false
}
