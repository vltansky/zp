// Streaming page size and page key, shared by leaf data indexes without importing geography.ts.
export const size=128
export const key=(i:number,j:number)=>i*65536+j
