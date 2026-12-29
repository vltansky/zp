// Instrument only the winning operand. Keep the generator's short circuit
// behaviour, including the conditional inside the nullish chain.
const operands=[
  ['stall','1'],['profile','profile?.[0]'],['seen','seen?.[0]'],['wing','wing'],
  ['mass','mass?.levels'],['levels','mappedRows'],['heritage','heritage?.[1]'],
  ['market','1'],['estimated','estimated'],['height','Math.round(building.height/3.2)'],
  ['typical','typical[0]'],['small','1'],['school','3'],['compact','1'],
  ['guess','guess'],['apartment','5'],['other','2']
]
function line(trace){
  const values=operands.map(([label,value])=>trace?`measureLevel('${label}',${value})`:value)
  const [stall,profile,seen,wing,mass,levels,heritage,market,estimated,height,typical,small,school,compact,guess,apt,other]=values
  return '  const levels=stall?'+stall+':'+[profile,seen,wing,mass,levels,heritage].join('??')+
    '??(market?'+market+':'+estimated+')??(building.height?'+height+':typical?'+typical+
    ':small?'+small+':school?'+school+':compact?'+compact+':'+guess+"??(type==='apartments'?"+apt+':'+other+'))'
}
export const levelHook=[
  new RegExp('^'+line(false).replace(/[.*+?^${}()|[\]\\]/g,'\\$&')+'$','gm'),
  '  const measureLevel=(rule,value)=>{if(value!=null)globalThis.levelTrace.set(building,{rule,value});return value}\n'+line(true)
]
export function measurement(b,style,trace){
  const event=trace.get(b)
  if(!event||!Number.isFinite(event.value)||event.value!==style.levels){
    throw Error('Missing or inconsistent level trace for '+b.id)
  }
  return {rule:event.rule,levels:b.levels,guess:b.guess,height:b.height,estimated:style.estimated}
}
