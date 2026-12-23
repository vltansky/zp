import {readFileSync} from 'node:fs'

// Versioned Vite output only. Maps and GLBs (.bin) have their own verified
// cache in the game, including on desktop.
const versioned=/^assets\/[\w.-]+-[\w-]{8}\.(?:js|css|png|jpe?g|webp|svg|hdr|mp3)$/

export const assetCache={
  name:'immutable-asset-cache',
  apply:'build',
  generateBundle:{
    order:'post',
    handler(_options,bundle){
      const files=Object.keys(bundle).filter(name=>versioned.test(name)).sort()
      const worker=readFileSync(new URL('./src/assetCacheWorker.js',import.meta.url),'utf8')
      this.emitFile({type:'asset',fileName:'asset-cache.js',source:`const assets=new Set(${JSON.stringify(files)});\n${worker}`})
    }
  }
}
