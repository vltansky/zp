type Target={textContent:string|null;innerHTML:string}

// Writes interface text only when it changes. Setting the same text again still
// replaces the DOM nodes and makes the browser lay out the panel during play.
// The caller owns these elements: nothing else may write their content.
export function hudText<Id extends string>(find:(id:Id)=>Target){
  const shown=new Map<Id,string>()
  const write=(key:'textContent'|'innerHTML')=>(id:Id,value:string)=>{
    if(shown.get(id)===value)return false
    find(id)[key]=value
    shown.set(id,value)
    return true
  }
  return {text:write('textContent'),html:write('innerHTML')}
}
