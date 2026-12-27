// Keep assertion values and stack locations. Unstructured output cannot prove
// that two nonzero exits have the same cause.
export function signature(log,root=''){
  const lines=log.split(/\r?\n/)
  const start=lines.findIndex(line=>/^(?:\w*Error|\w+\.\w+: \w*Error)\b/.test(line))
  if(start<0||/\b(?:ENOENT|EACCES|EPERM|ERR_MODULE_NOT_FOUND|TimeoutError)\b/.test(lines[start]))return ''
  const detail=lines.slice(start).join('\n').trim()
  return root?detail.replaceAll(root+'/','<root>/'):detail
}

export function status(entry,code,log){
  if(code===0)return entry.known?'fixed':'pass'
  if(code!==1||!entry.known)return 'FAIL'
  const {assertion,renderer}=entry.known
  const errors=log.split(/\r?\n/).filter(l=>/^\w*Error\b/.test(l))
  if(errors.length!==1||!new RegExp(assertion).test(errors[0]))return 'FAIL'
  const report=log.split(/\r?\n/).find(l=>l.startsWith('{"renderer":'))
  if(!report)return 'FAIL'
  try{
    const actual=JSON.parse(report).renderer
    return typeof actual==='string'&&actual.includes(renderer)?'known':'FAIL'
  }catch{return 'FAIL'}
}
