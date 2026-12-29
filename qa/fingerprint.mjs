// A hash of everything reachable from a value: numbers, texts, maps, class
// fields and which objects are shared. Two equal hashes mean nothing changed.
const bits=new Float64Array(1),halves=new Uint32Array(bits.buffer)
export function fingerprint(root,{skip=()=>false}={}){
  let a=0x811c9dc5,b=0x1b873593,count=0
  const mix=n=>{a=Math.imul(a^n,0x01000193);b=Math.imul((b<<13|b>>>19)^n,0x85ebca6b);b^=a>>>15}
  const number=n=>{bits[0]=n;mix(halves[0]);mix(halves[1])}
  const text=s=>{mix(s.length);for(let i=0;i<s.length;i++)mix(s.charCodeAt(i))}
  const names=new Map(),name=s=>{let n=names.get(s);if(n===undefined){names.set(s,n=names.size);text(s)}mix(n)}
  const seen=new Map(),stack=[root]
  while(stack.length){
    const v=stack.pop()
    if(typeof v==='number'){mix(1);number(v);continue}
    if(typeof v==='string'){mix(2);text(v);continue}
    if(v===null||typeof v!=='object'){mix(3);name(typeof v==='function'?'function':String(v));continue}
    const id=seen.get(v)
    if(id!==undefined){mix(4);mix(id);continue}
    seen.set(v,count++)
    if(ArrayBuffer.isView(v)){mix(5);const u=new Uint8Array(v.buffer,v.byteOffset,v.byteLength);for(let i=0;i<u.length;i++)mix(u[i]);continue}
    if(Array.isArray(v)){mix(6);mix(v.length);for(let i=v.length-1;i>=0;i--)stack.push(v[i])}
    else if(v instanceof Map){mix(7);mix(v.size);for(const [k,x] of v)stack.push(x,k)}
    else if(v instanceof Set){mix(8);mix(v.size);for(const x of v)stack.push(x)}
    else mix(9)
    if(!Array.isArray(v))for(const k of Object.keys(v))if(!skip(v,k)){name(k);stack.push(v[k])}
  }
  return (a>>>0).toString(16)+(b>>>0).toString(16)+'/'+count
}
