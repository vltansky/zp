// Called once the game opens, after its existing gesture or visibility gate.
// The cache warms from normal requests, without delaying launch on first use.
export function registerAssetCache(base:string){
  try{
    void navigator.serviceWorker?.register(base+'asset-cache.js',{
      scope:base,updateViaCache:'none'
    }).catch(()=>{})
  }catch{/* Browsers may disable workers or storage. Normal requests still work. */}
}
