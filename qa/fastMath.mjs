// Math.hypot in V8 costs about 30 ns, because it takes any number of values.
// The city measures distance some billions of times in a full run. These are the
// same steps V8 takes (scale by the largest, compensated sum) for two and three
// values, so the result is the same to the last bit. qa/fastMath.spec.ts
// compares them.
export const nativeHypot=Math.hypot
export function hypot(a,b,c){
  if(arguments.length===2){
    a=Math.abs(a);b=Math.abs(b)
    const max=a>b?a:b
    if(max>0&&max<Infinity&&b===b){
      a/=max;b/=max
      return Math.sqrt(a*a+b*b)*max
    }
  }else if(arguments.length===3){
    a=Math.abs(a);b=Math.abs(b);c=Math.abs(c)
    const max=Math.max(a,b,c)
    if(max>0&&max<Infinity){
      a/=max;b/=max;c/=max
      const one=a*a,add=b*b,two=one+add,lost=two-one-add
      return Math.sqrt(two+(c*c-lost))*max
    }
  }
  return nativeHypot.apply(Math,arguments)
}
Math.hypot=hypot
