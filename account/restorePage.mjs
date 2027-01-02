import {banner} from '../ownership.mjs'
import {build} from 'esbuild'
import {createHash} from 'node:crypto'

// Keep the handoff outside the game entry. Its page never opens multiplayer,
// starts autosave or loads third-party code while handling a transfer.
export async function restorePage(){
  const {outputFiles}=await build({entryPoints:['src/restorePage.ts'],bundle:true,write:false,minify:true,target:'es2022',
    define:{__ZP_WIX_HOSTED__:'true',__ZP_WIX_ACCOUNT__:'true'}})
  const source=banner+outputFiles[0].text
  const fileName='assets/restore-'+createHash('sha256').update(source).digest('hex').slice(0,12)+'.js'
  const page=`<!doctype html><html lang="uk"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<meta name="robots" content="noindex"><meta name="referrer" content="origin">
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; connect-src 'self'; script-src 'self'; style-src 'unsafe-inline'; base-uri 'none'; form-action 'none'">
<title>Місто UA</title><style>body{margin:0;min-height:100svh;background:#12272b;color:#fff9e8;display:grid;place-items:center;font:18px/1.45 system-ui}
main{max-width:28em;padding:24px;text-align:center}button,a{display:block;margin:16px auto;color:#12272b;padding:12px 20px;background:#ffda72;border:0;border-radius:12px;font:600 16px system-ui;text-decoration:none}
button[hidden]{display:none}button:disabled{opacity:.6}button+a{color:#fff;background:#28454a}</style>
<main><p role="status">…</p><button hidden></button><a href="/zp/">↩</a></main><script src="/zp/${fileName}"></script></html>`
  return {fileName,source,page}
}
