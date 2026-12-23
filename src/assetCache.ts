// Called once the game opens, after its existing gesture or visibility gate.
// The cache warms from normal requests, without delaying launch on first use.
export function registerAssetCache(){
  try{
    void navigator.serviceWorker?.register('/zp/asset-cache.js',{
      scope:'/zp/',updateViaCache:'none'
    }).catch(()=>{})
  }catch{/* Browsers may disable workers or storage. Normal requests still work. */}
}
