import {spawnChoice} from '../src/spawnChoice.ts'
import {visitOf} from '../src/lastVisit.ts'
import {changesOf} from '../src/myChanges.ts'
import {homePose} from '../src/homeSave.ts'
import {validAvatar} from '../src/accountAvatar.ts'
import {randomUUID} from 'node:crypto'
import {createClient, OAuthStrategy} from '@wix/sdk'
import {mergeProgress} from '../src/accountProgress.ts'

export const accountPath = '/zp/__account'
const cookieName = 'zp_wix_account'
const pngType = 'image/png'
const photoPageSize = 100
const photoBytes = 10 * 1024 * 1024
const signature = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10])
const photoId = /^[\w-]{1,48}$/
const memberId = /^[a-f0-9-]{36}$/i

class AccountError extends Error {
  constructor(status, message) {
    super(message)
    this.status = status
  }
}

async function json(response) {
  if (!response.ok) {
    const reply = await response.json().catch(() => ({}))
    const code = reply.details?.applicationError?.code
    throw new AccountError(response.status, code || 'Request failed (' + response.status + ')')
  }
  return response.json()
}

async function readBody(request, limit) {
  const chunks = []
  let length = 0
  for await (const chunk of request.iterator({destroyOnReturn:false})) {
    length += chunk.length
    if (length > limit) throw new AccountError(413, 'Request too large')
    chunks.push(chunk)
  }
  return Buffer.concat(chunks)
}

async function readJson(request) {
  if (!request.headers['content-type']?.startsWith('application/json')) throw new AccountError(415, 'Expected JSON')
  const body = await readBody(request, 64 * 1024)
  try {
    const value = JSON.parse(body.toString())
    if (value && typeof value === 'object' && !Array.isArray(value)) return value
  } catch { /* Return a consistent status for malformed input. */ }
  throw new AccountError(400, 'Invalid JSON')
}

function profile(value) {
  const spawn = spawnChoice(value?.spawn)
  if (value?.spawn != null && !spawn) throw new AccountError(400, 'Invalid spawn choice')
  const home = homePose(value?.home)
  if (value?.home != null && !home) throw new AccountError(400, 'Invalid home position')
  // A broken last visit is dropped: it must not cost the player the rest of the save.
  const last = visitOf(value?.last)
  const changes = changesOf(value?.changes)
  return {
    ...(last ? {last} : {}),
    ...(changes.length ? {changes} : {}),
    ...(spawn ? {spawn} : {}),
    ...(home ? {home} : {}),
    ...(typeof value?.title === 'string' && /^[a-z0-9-]{1,48}$/.test(value.title) ? {title: value.title} : {}),
    ...(validAvatar(value?.avatar) ? {avatar: value.avatar} : {}),
    nickname: typeof value?.nickname === 'string' ? [...value.nickname].slice(0, 20).join('') : '',
    car: typeof value?.car === 'string' ? value.car.slice(0, 80) : '',
  }
}

const publicPhoto = ({photoId: id, date}) => ({id, date})

export function createWixAccountHandler(config, fetcher = fetch, makeClient = clientId => createClient({
  auth: OAuthStrategy({clientId}),
})) {
  const {origin, clientId, apiKey, siteId, collectionId} = config
  const callback = origin + accountPath + '/callback'
  const sessions = new Map()
  const locks = new Map()
  const secure = origin.startsWith('https:') ? '; Secure' : ''

  function setCookie(reply, id, seconds) {
    reply.setHeader('Set-Cookie', cookieName + '=' + id + '; Path=/zp/; HttpOnly; SameSite=Lax; Max-Age=' + seconds + secure)
  }

  async function wix(path, method = 'GET', payload, token) {
    const headers = token ? {Authorization: token} : {Authorization: apiKey, 'wix-site-id': siteId}
    if (payload) headers['Content-Type'] = 'application/json'
    const response = await fetcher('https://www.wixapis.com' + path, {
      method, headers, body: payload && JSON.stringify(payload), signal: AbortSignal.timeout(15000),
    })
    return json(response)
  }

  async function item(id) {
    const query = new URLSearchParams({dataCollectionId: collectionId, consistentRead: 'true'})
    try {
      const {dataItem} = await wix('/wix-data/v2/items/' + encodeURIComponent(id) + '?' + query)
      return dataItem.data
    } catch (error) {
      if (error.status === 404) return undefined
      throw error
    }
  }

  async function save(id, data) {
    await wix('/wix-data/v2/items/save', 'POST', {dataCollectionId: collectionId, dataItem: {id, data}})
  }

  async function ownedPhotos(owner) {
    const photos = []
    for (let offset = 0; ; offset += photoPageSize) {
      const {dataItems = []} = await wix('/wix-data/v2/items/query', 'POST', {
        dataCollectionId: collectionId, consistentRead: true,
        query: {filter: {memberId: owner, kind: 'photo'}, paging: {limit: photoPageSize, offset}},
      })
      for (const {data} of dataItems) {
        if (data.memberId === owner && data.kind === 'photo' && photoId.test(data.photoId)) photos.push(data)
      }
      if (dataItems.length < photoPageSize) break
    }
    return photos.sort((a,b) => b.date - a.date)
  }

  async function serial(owner, action) {
    // Keep retries and two active tabs from racing the local server's read before write.
    const next = (locks.get(owner) ?? Promise.resolve()).catch(() => {}).then(action)
    locks.set(owner, next)
    try { return await next }
    finally { if (locks.get(owner) === next) locks.delete(owner) }
  }

  async function fileStatus(data) {
    if (data.ready) return 'READY'
    const query = new URLSearchParams({fileId: data.fileId})
    try {
      const {file} = await wix('/site-media/v1/files/get-file-by-id?' + query)
      if (!file?.private) throw new AccountError(502, 'Wix did not return a private file')
      return file.operationStatus
    } catch (error) {
      if (error.status === 404) return 'MISSING'
      throw error
    }
  }

  async function readyBackup(key, data, known) {
    const status = known ?? await fileStatus(data)
    if (status === 'FAILED') throw new AccountError(502, 'Wix could not process the photo')
    if (status !== 'READY') throw new AccountError(409, 'Wix is still processing the photo')
    if (!data.ready) {
      const {memberId, photoId, date, fileId} = data
      await save(key, {kind: 'photo', memberId, photoId, date, fileId, ready: true})
    }
    return publicPhoto(data)
  }

  async function backedUpPhotos(owner) {
    return serial(owner, async () => {
      const data = await ownedPhotos(owner)
      const ready = await Promise.all(data.map(async photo => {
        if (photo.ready) return publicPhoto(photo)
        // Wix can finish transcoding after the browser leaves the upload dialog.
        if (await fileStatus(photo) !== 'READY') return undefined
        return readyBackup(owner + '-photo-' + photo.photoId, {...photo, ready: false}, 'READY')
      }))
      return ready.filter(Boolean)
    })
  }

  async function backup(request, owner, id, date) {
    if (request.headers['content-type'] !== pngType) throw new AccountError(415, 'Expected PNG')
    const blob = await readBody(request, photoBytes)
    if (!blob.subarray(0, signature.length).equals(signature)) throw new AccountError(400, 'Invalid PNG')
    return serial(owner, async () => {
      const key = owner + '-photo-' + id
      const old = await item(key)
      if (old) {
        const status = await fileStatus(old)
        if (status !== 'FAILED') return readyBackup(key, old, status)
      }
      const fileName = 'Zaporizhzhia-' + id + '.png'
      const {uploadUrl} = await wix('/site-media/v1/files/generate-upload-url', 'POST', {
        mimeType: pngType, fileName, private: true, sizeInBytes: String(blob.length),
      })
      const uploaded = await fetcher(uploadUrl, {
        method: 'PUT', headers: {'Content-Type': pngType}, body: blob, signal: AbortSignal.timeout(45000),
      }).then(json)
      const file = uploaded.file
      if (!file?.id || file.private !== true) throw new AccountError(502, 'Wix did not return a private file')
      const data = {kind: 'photo', memberId: owner, photoId: id, date, fileId: file.id, ready: file.operationStatus === 'READY'}
      try {
        await save(key, data)
      } catch (error) {
        // Only discard our new file when a consistent read confirms its row did not commit.
        try {
          if ((await item(key))?.fileId !== file.id) await wix('/site-media/v1/bulk/files/delete', 'POST', {fileIds: [file.id]})
        } catch { /* Keep the private file if the write is ambiguous. */ }
        throw error
      }
      return readyBackup(key, data)
    })
  }

  return async function handle(request, reply) {
    const url = new URL(request.url, origin)
    const route = url.pathname.slice(accountPath.length)
    const sessionId = request.headers.cookie?.match(/(?:^|; )zp_wix_account=([a-f0-9-]+)/)?.[1]
    const session = sessions.get(sessionId)
    const current = session && session.expires > Date.now() ? session : undefined
    const send = (status, body) => {
      reply.writeHead(status, {'Content-Type': 'application/json', 'Cache-Control': 'no-store'})
      reply.end(JSON.stringify(body))
    }
    const redirect = location => {
      reply.writeHead(303, {location, 'Cache-Control': 'no-store', 'Referrer-Policy': 'no-referrer'})
      reply.end()
    }
    const method = request.method
    try {
      // Only the local game origin can initiate writes with the session cookie.
      if (method !== 'GET' && request.headers.origin !== origin) throw new AccountError(403, 'Unexpected origin')
      if (method === 'POST' && route === '/login') {
        const body = await readJson(request)
        for (const [id, entry] of sessions) if (entry.expires <= Date.now()) sessions.delete(id)
        const client = makeClient(clientId)
        const oauth = client.auth.generateOAuthData(callback, origin + '/zp/')
        const {authUrl} = await client.auth.getAuthUrl(oauth, {responseMode: 'query'})
        const id = randomUUID()
        sessions.set(id, {client, oauth, profile: profile(body), expires: Date.now() + 10 * 60000})
        setCookie(reply, id, 600)
        return send(200, {url: authUrl})
      }
      if (method === 'GET' && route === '/callback') {
        try {
          const code = url.searchParams.get('code')
          const state = url.searchParams.get('state')
          if (!current?.oauth || !code || state !== current.oauth.state) throw new AccountError(400, 'Invalid sign-in callback')
          sessions.delete(sessionId)
          const {client} = current
          const tokens = await client.auth.getMemberTokens(code, state, current.oauth)
          client.auth.setTokens(tokens)
          const {member} = await wix('/members/v1/members/my', 'GET', undefined, tokens.accessToken.value)
          if (!memberId.test(member?.id)) throw new AccountError(401, 'Missing Wix member')
          const owner = member.id
          await serial(owner, async () => {
            if (!await item(owner)) await save(owner, {kind: 'profile', memberId: owner, profile: current.profile})
          })
          const id = randomUUID()
          sessions.set(id, {client, owner, expires: Date.now() + 8 * 3600000})
          setCookie(reply, id, 8 * 3600)
          return redirect('/zp/?account=connected')
        } catch (error) {
          setCookie(reply, '', 0)
          console.warn('Wix sign-in failed:', error.status ?? error.name)
          return redirect('/zp/?account=error')
        }
      }
      if (method === 'GET' && route === '/session' && !current?.owner) return send(200, {member: null})
      if (!current?.owner) throw new AccountError(401, 'Sign in to Wix first')
      const {owner} = current
      if (method !== 'GET' || route !== '/session') {
        if (request.headers['x-zp-member'] !== owner) throw new AccountError(409, 'The account changed in another tab')
      }
      if (method === 'POST' && route === '/logout') {
        sessions.delete(sessionId)
        setCookie(reply, '', 0)
        const url = await current.client.auth.logout(origin + '/zp/').then(data => data.logoutUrl, () => origin + '/zp/')
        return send(200, {url})
      }
      if (method === 'GET' && route === '/session') {
        const data = await item(owner)
        return send(200, {member: owner, profile: data?.profile, progress: data?.progress})
      }
      if (method === 'POST' && route === '/save') {
        const change = await readJson(request)
        await serial(owner, async () => {
          const old = await item(owner)
          await save(owner, {
            kind: 'profile', memberId: owner,
            profile: profile({...old?.profile, ...change.profile}),
            progress: mergeProgress(old?.progress, change.progress),
          })
        })
        return send(200, {})
      }
      if (method === 'GET' && route === '/photos') return send(200, {photos: await backedUpPhotos(owner)})
      const id = route.startsWith('/photos/') ? route.slice('/photos/'.length) : ''
      if (photoId.test(id) && method === 'PUT') {
        const date = Number(url.searchParams.get('date'))
        if (!Number.isSafeInteger(date) || date <= 0 || date > 8640000000000000) throw new AccountError(400, 'Invalid date')
        return send(200, await backup(request, owner, id, date))
      }
      if (photoId.test(id) && method === 'GET') {
        const data = await item(owner + '-photo-' + id)
        if (data?.memberId !== owner || data.kind !== 'photo' || !data.ready) throw new AccountError(404, 'Photo not found')
        const {downloadUrls} = await wix('/site-media/v1/files/generate-file-download-url', 'POST', {
          fileId: data.fileId, expirationInMinutes: 5,
        })
        if (!downloadUrls?.[0]?.url) throw new AccountError(502, 'Missing download URL')
        return send(200, {url: downloadUrls[0].url})
      }
      return send(404, {error: 'Account endpoint not found'})
    } catch (error) {
      const status = Number.isInteger(error.status) ? error.status : 502
      if (status >= 500) console.warn('Wix account request failed:', method, route, status)
      return send(status, {error: error instanceof AccountError ? error.message : 'Wix request failed'})
    }
  }
}
