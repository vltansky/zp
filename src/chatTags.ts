import {tr} from './i18n.ts'

// Tags are plain text on the wire: «@Нік, привіт». Every client finds the names of
// the players it can see, so the relay and older game versions need no change.
export type Person={name:string,label:string,me?:boolean}
export type Piece={text:string,who?:Person}

const wordy=/[\p{L}\p{M}\p{N}_]/u
const before=(text:string,at:number)=>at===0||!wordy.test(text[at-1])

// A guest is «Гість 3» to one player and «Guest 3» to another, and a shared
// nickname is written with the number behind it. The bare nickname also counts.
function spellings({name,label}:Person){
  const ids=[name,name.replace(/^Гість/,'Guest').replace(/^Вкладка/,'Tab')]
  const nick=label.split(' · ')[0]
  return new Set([label,...ids,nick,...ids.map(id=>nick+' · '+id)])
}

// Splits a message into plain text and tags. The longest name wins, so «@Оля К»
// is not taken for «Оля», and «@Гість 12» never tags «Гість 1».
export function pieces(text:string,people:readonly Person[]):Piece[]{
  if(!text.includes('@'))return [{text}]
  const names=people.flatMap(who=>[...spellings(who)].map(as=>({as:as.toLowerCase(),size:as.length,who})))
    .sort((a,b)=>b.size-a.size||Number(!!b.who.me)-Number(!!a.who.me))
  const out:Piece[]=[]
  let from=0
  for(let at=text.indexOf('@');at>=0;at=text.indexOf('@',at+1)){
    if(at<from||!before(text,at))continue
    const hit=names.find(({as,size})=>text.slice(at+1,at+1+size).toLowerCase()===as&&!wordy.test(text[at+1+size]??' '))
    if(!hit)continue
    if(at>from)out.push({text:text.slice(from,at)})
    from=at+1+hit.size
    out.push({text:text.slice(at,from),who:hit.who})
  }
  if(from<text.length)out.push({text:text.slice(from)})
  return out
}

// Writes a message with its tags marked, and tells whether it calls this player.
export function writeTags(into:HTMLElement,text:string,people:readonly Person[]){
  let called=false
  into.replaceChildren(...pieces(text,people).map(piece=>{
    if(!piece.who)return document.createTextNode(piece.text)
    const tag=document.createElement('mark')
    tag.textContent=piece.text
    if(piece.who.me){tag.dataset.me='';called=true}
    return tag
  }))
  return called
}

// The unfinished tag behind the caret: where its @ stands and what follows it.
export function typedTag(text:string,caret:number){
  const at=text.lastIndexOf('@',caret-1)
  if(caret<1||at<0||!before(text,at))return
  const query=text.slice(at+1,caret)
  if(query.length>40||/^\s/.test(query))return
  return {at,query}
}

// Names that start with the query come first, then those with a later word that does.
export function matching(query:string,people:readonly Person[]){
  const q=query.toLowerCase(),rank=({label}:Person)=>{
    const low=label.toLowerCase()
    // A finished name with a space behind it needs no more help.
    return low.startsWith(q)?0:low.split(/[\s·._-]+/).some(word=>q&&word.startsWith(q))?1:2
  }
  return people.filter(p=>!p.me&&rank(p)<2).sort((a,b)=>rank(a)-rank(b)||a.label.localeCompare(b.label,'uk',{numeric:true}))
}

// The list of names under the message field. `key` takes the keys it needs and says so.
export function tagPicker(input:HTMLInputElement,button:HTMLButtonElement,people:()=>Person[]){
  const list=document.createElement('div')
  list.id='tagList'
  list.setAttribute('role','listbox')
  list.setAttribute('aria-label',tr('Згадати гравця'))
  list.hidden=true
  button.type='button'
  button.textContent='@'
  button.title=button.ariaLabel=tr('Згадати гравця')
  input.setAttribute('aria-controls','tagList')
  input.setAttribute('aria-autocomplete','list')
  let found:Person[]=[],chosen=0
  function close(){
    list.hidden=true
    found=[]
    input.removeAttribute('aria-activedescendant')
  }
  function choose(next:number){
    chosen=(next+found.length)%found.length
    for(const [i,row] of [...list.children].entries())row.setAttribute('aria-selected',String(i===chosen))
    input.setAttribute('aria-activedescendant','tag'+chosen)
    list.children[chosen].scrollIntoView({block:'nearest'})
  }
  function look(){
    const typed=typedTag(input.value,input.selectionStart??0)
    found=typed?matching(typed.query,people()).slice(0,30):[]
    if(!found.length)return close()
    list.replaceChildren(...found.map(({label},i)=>{
      const row=document.createElement('button')
      row.type='button'
      row.id='tag'+i
      row.tabIndex=-1
      row.setAttribute('role','option')
      row.textContent=label
      row.onclick=()=>pick(i)
      return row
    }))
    list.hidden=false
    choose(0)
  }
  function write(text:string,from:number,to:number){
    input.setRangeText(text,from,to,'end')
    input.focus()
    input.dispatchEvent(new Event('input'))
  }
  function pick(i:number){
    const caret=input.selectionStart??0,typed=typedTag(input.value,caret),who=found[i]
    if(!typed||!who)return close()
    const gap=/^\s/.test(input.value.slice(caret))?'':' '
    write('@'+who.label+gap,typed.at,caret)
    close()
  }
  // Keep the focus in the field, or a phone hides its keyboard.
  for(const part of [list,button])part.addEventListener('pointerdown',e=>e.preventDefault())
  for(const part of [list,button])part.addEventListener('mousedown',e=>e.preventDefault())
  // The Ukrainian layout has no @ key, so the button types it.
  button.onclick=()=>{
    if(!list.hidden)return close()
    const from=input.selectionStart??input.value.length,to=input.selectionEnd??from
    if(typedTag(input.value,from)?.query==='')return look()
    write((before(input.value,from)?'':' ')+'@',from,to)
  }
  input.addEventListener('input',look)
  // A name pressed in the chat goes where the caret is, in place of an unfinished tag.
  function mention(label:string){
    if(input.disabled)return
    const from=input.selectionStart??input.value.length,to=input.selectionEnd??from
    const typed=list.hidden?undefined:typedTag(input.value,from),at=typed?.at??from
    write((before(input.value,at)?'':' ')+'@'+label+(/^\s/.test(input.value.slice(to))?'':' '),at,to)
    close()
  }
  return {list,close,mention,key(key:string){
    if(list.hidden)return false
    if(key==='ArrowDown')choose(chosen+1)
    else if(key==='ArrowUp')choose(chosen-1)
    else if(key==='Enter'||key==='Tab')pick(chosen)
    else if(key==='Escape')close()
    else return false
    return true
  }}
}
