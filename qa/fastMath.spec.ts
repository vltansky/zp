import assert from 'node:assert/strict'
import test from 'node:test'
import {hypot,nativeHypot} from './fastMath.mjs'

test('The shared test process measures distance exactly as V8 does',()=>{
  const edge=[0,-0,1,-1,3,4,1e-320,5e-324,1e-160,1e160,1.7976931348623157e308,Infinity,-Infinity,NaN,.1,127.99,-840.25]
  const check=(...v:number[])=>{
    const a=hypot(...v as [number]),b=nativeHypot(...v)
    if(!Object.is(a,b))assert.fail(`hypot(${v}) is ${a}, V8 gives ${b}`)
  }
  check()
  for(const a of edge){
    check(a)
    for(const b of edge){
      check(a,b)
      for(const c of edge){check(a,b,c);check(a,b,c,2)}
    }
  }
  // Reproducible values over the magnitudes that the city uses, and far beyond.
  let seed=20151008
  const next=()=>{
    seed=Math.imul(seed^seed>>>15,seed|1);seed^=seed+Math.imul(seed^seed>>>7,seed|61)
    return ((seed^seed>>>14)>>>0)/4294967296-.5
  }
  for(let i=0;i<300000;i++){
    const k=10**Math.round(next()*16),a=next()*k,b=next()*10**Math.round(next()*8),c=next()*k
    check(a,b);check(a,b,c)
  }
})
