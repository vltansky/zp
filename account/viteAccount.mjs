import {restorePage} from './restorePage.mjs'
import {loadEnv} from 'vite'
import {accountPath, createWixAccountHandler} from './wixAccount.mjs'

export function wixAccount() {
  let settings, hosted
  return {
    name: 'zp-wix-account',
    config({root}, {mode, command}) {
      const env = loadEnv(mode, root ?? process.cwd(), 'ZP_WIX_')
      const {ZP_WIX_ORIGIN: origin, ZP_WIX_CLIENT_ID: clientId, ZP_WIX_SITE_ID: siteId,
        ZP_WIX_API_KEY: apiKey, ZP_WIX_COLLECTION: collectionId} = env
      if (command === 'serve' && origin && clientId && siteId && apiKey && collectionId) {
        const url = new URL(origin)
        // These sessions live in this local middleware. A deploy needs a shared session store.
        if (!['localhost','127.0.0.1','[::1]'].includes(url.hostname) || url.origin !== origin) {
          throw new Error('ZP_WIX_ORIGIN must be the exact loopback game origin')
        }
        settings = {origin, clientId, siteId, apiKey, collectionId}
      }
      hosted = command === 'build' && env.ZP_WIX_HOSTED === '1'
      return {
        define: {__ZP_WIX_ACCOUNT__: JSON.stringify(!!settings || hosted), __ZP_WIX_HOSTED__: JSON.stringify(hosted)},
        // The evidence viewer HTML is not a Vite app entry and cannot be dependency-scanned.
        ...(settings && {optimizeDeps: {entries: ['index.html']}}),
      }
    },
    async generateBundle() {
      if (!hosted) return
      const {fileName,source,page} = await restorePage()
      this.emitFile({type:'asset',fileName,source})
      this.emitFile({type:'asset',fileName:'restore.html',source:page})
    },
    configureServer(server) {
      if (!settings) return
      const handle = createWixAccountHandler(settings)
      server.middlewares.use((request, reply, next) => {
        const path = request.url?.split('?', 1)[0]
        if (path?.startsWith(accountPath + '/')) void handle(request, reply)
        else next()
      })
    },
  }
}
