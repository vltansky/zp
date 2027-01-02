import {spawnChoice} from '../src/spawnChoice.ts'
import {lookOf,mergeLook} from '../src/carLook.ts'
import {visitOf} from '../src/lastVisit.ts'
import {changesOf} from '../src/myChanges.ts'
import {homePose} from '../src/homeSave.ts'
import {validAvatar} from '../src/accountAvatar.ts'
import {manageShare,publicShare} from './photoShare.mjs'
import {parseView} from '../src/photoView.ts'
import {deleteAccount,deletePhoto,isClosed} from './deleteAccount.mjs'
import {badge,cleanEmail,listRoles,publicKey,setRole} from './playerRoles.mjs'
import {isRole} from '../src/roleBadge.ts'
import {balance,codeOf,counting,invited,join,leaders,open,opened,play,report,spend} from './referrals.mjs'
import {guestBrowser,guestProgress,browserCookie,movementKey} from './guestReferral.mjs'
import {mergeProgress} from '../src/accountProgress.ts'

const path = '/api/zp/account'
const maxPhotoBytes = 10 * 1024 * 1024
const pngSignature = [137, 80, 78, 71, 13, 10, 26, 10]
const photoId = /^[a-zA-Z0-9_-]{1,48}$/
const memberId = /^[\da-f]{8}-[\da-f]{4}-[\da-f]{4}-[\da-f]{4}-[\da-f]{12}$/i

const json = (value, status = 200) => Response.json(value, {status, headers: {'Cache-Control': 'no-store'}})
const fail = (status, error) => json({error}, status)
const publicPhoto = ({photoId: id, date}) => ({id, date})

class RequestError extends Error {
  constructor(status, message) {
    super(message)
    this.status = status
  }
}

async function readBody(request, limit, type) {
  if (request.headers.get('content-type')?.split(';')[0] !== type) throw new RequestError(415, 'Unexpected content type')
  if (Number(request.headers.get('content-length')) > limit) throw new RequestError(413, 'Request too large')
  const chunks = []
  let length = 0
  for await (const chunk of request.body ?? []) {
    length += chunk.length
    if (length > limit) throw new RequestError(413, 'Request too large')
    chunks.push(chunk)
  }
  const body = new Uint8Array(length)
  let offset = 0
  for (const chunk of chunks) {
    body.set(chunk, offset)
    offset += chunk.length
  }
  return body
}

async function readJson(request) {
  const bytes = await readBody(request, 64 * 1024, 'application/json')
  try {
    const body = JSON.parse(new TextDecoder().decode(bytes))
    if (body && typeof body === 'object' && !Array.isArray(body)) return body
  } catch { /* Return the same response for malformed JSON and non-object values. */ }
  throw new RequestError(400, 'Invalid JSON')
}

function profile(value) {
  const spawn = spawnChoice(value?.spawn)
  if (value?.spawn != null && !spawn) throw new RequestError(400, 'Invalid spawn choice')
  const home = homePose(value?.home)
  if (value?.home != null && !home) throw new RequestError(400, 'Invalid home position')
  // A broken last visit is dropped: it must not cost the player the rest of the save.
  const last = visitOf(value?.last)
  const changes = changesOf(value?.changes)
  const look = lookOf(value?.look)
  return {
    ...(last ? {last} : {}),
    ...(changes.length ? {changes} : {}),
    ...(look ? {look} : {}),
    ...(spawn ? {spawn} : {}),
    ...(home ? {home} : {}),
    ...(typeof value?.title === 'string' && /^[a-z0-9-]{1,48}$/.test(value.title) ? {title: value.title} : {}),
    ...(validAvatar(value?.avatar) ? {avatar: value.avatar} : {}),
    nickname: typeof value?.nickname === 'string' ? [...value.nickname].slice(0, 20).join('') : '',
    car: typeof value?.car === 'string' ? value.car.slice(0, 80) : '',
  }
}

// `confirmedEmail` returns the member's sign-in address only when Wix has verified it.
// `owners` may edit the roles and are admins themselves. `roles` is the list to start from.
// Deletion is offered only when the site passes `removeMember`, `store.owned` and `media.remove`.
// `canRemove` throws when Wix would refuse, so a deletion never stops halfway for that reason.
export function createHostedAccount({publicOrigin, currentMember, confirmedEmail = async () => '', removeMember, canRemove, owners = [], roles = [], store, media}) {
  const deletable = !!(removeMember && store.owned && media?.remove)
  const ownerEmails = new Set(owners.map(cleanEmail).filter(Boolean))

  async function isOwner(member) {
    return ownerEmails.size > 0 && ownerEmails.has(cleanEmail(await confirmedEmail(member)))
  }

  // A failed role check must not cost the player their saved progress.
  async function role(member) {
    if (!ownerEmails.size) return {}
    try {
      const confirmed = await confirmedEmail(member)
      if (!confirmed) return {}
      const email = cleanEmail(confirmed)
      if (!email) return {}
      const owner = ownerEmails.has(email)
      const role = owner ? 'admin' : (await listRoles(store, roles)).find(row => row.email === email)?.role
      if (!role) return {}
      return {role, badge: await badge(store, role), ...(owner && {owner: true})}
    } catch (error) {
      console.error('Role check failed', error?.name)
      // Not the same as having no role: the game keeps the pass it has and asks again.
      return error instanceof RequestError ? {} : {retry: true}
    }
  }

  // Keep manually granted access independent. Earned passes carry no
  // administrative powers and never outlive the unused play balance.
  async function access(member) {
    const manual = await role(member)
    if (manual.role || !store.referrals) return manual
    try {
      const {played} = await invited(store, member)
      const {remaining, title} = await balance(store, member, played)
      if (title) return {role: 'vip', badge: await badge(store, 'vip')}
      if (remaining > 0) return {role: 'vip', remaining, timed: true,
        badge: await badge(store, 'vip', Date.now(), Math.min(remaining, 180) * 1000)}
    } catch (error) {
      console.error('Referral reward check failed', error?.name)
      return {retry: true}
    }
    return manual
  }

  async function refuseClosed(owner, row) {
    if (isClosed(row ?? await store.get(owner))) throw new RequestError(410, 'The account is being deleted')
  }

  async function readyPhoto(data) {
    if (!data.fileId) return undefined
    if (data.ready) return publicPhoto(data)
    const file = await media.descriptor(data.fileId)
    if (file?.private !== true || file.operationStatus !== 'READY') return undefined
    return publicPhoto(data)
  }

  async function upload(request, owner, id, date) {
    if (!Number.isSafeInteger(date) || date <= 0 || date > 8640000000000000) return fail(400, 'Invalid date')
    const bytes = await readBody(request, maxPhotoBytes, 'image/png')
    if (!pngSignature.every((byte,index) => bytes[index] === byte)) return fail(400, 'Invalid PNG')
    await refuseClosed(owner)
    const key = owner + '-photo-' + id
    const reservation = {kind: 'photo', memberId: owner, photoId: id, date, ready: false}
    // Wix enforces unique item IDs, so two Worker isolates cannot upload the same shot concurrently.
    if (!await store.insertIfAbsent(key, reservation)) {
      const old = await store.get(key)
      const ready = await readyPhoto(old ?? {})
      return ready ? json(ready) : fail(409, 'Wix is still processing the photo')
    }

    let file
    try {
      file = await media.uploadPrivate(bytes, 'Zaporizhzhia-' + id + '.png')
    } catch (error) {
      await store.remove(key).catch(() => {})
      throw error
    }
    if (!file?.id || file.private !== true) return fail(502, 'Wix did not return a private file')
    // The player may have deleted the photo or the whole account while the file was uploading.
    if (deletable && !await store.get(key)) {
      await media.remove([file.id])
      return fail(410, 'The photo was deleted')
    }
    const record = {...reservation, fileId: file.id, ready: file.operationStatus === 'READY'}
    await store.save(key, record)
    const ready = await readyPhoto(record)
    return ready ? json(ready) : fail(409, 'Wix is still processing the photo')
  }

  return async request => {
    const url = new URL(request.url)
    const route = url.pathname.slice(path.length)
    if (!url.pathname.startsWith(path + '/')) return fail(404, 'Account endpoint not found')
    const method = request.method
    try {
      if (method !== 'GET' && (request.headers.get('sec-fetch-site') === 'cross-site'
          || request.headers.get('origin') !== publicOrigin(request))) return fail(403, 'Unexpected origin')
      if (method === 'POST' && route === '/login') {
        return json({url: '/api/auth/login?returnToUrl=' + encodeURIComponent('/zp/?account=connected')})
      }

      if (method === 'GET' && route.startsWith('/shared/')) {
        return await publicShare(store, media, new URL(publicOrigin(request)).origin, route, url.searchParams.get('via') === 'transfer')
      }
      if (method === 'GET' && route === '/badge-key') return json(await publicKey(store))
      // Visitors have no account yet, so this one is open to guests.
      if (store.referralOpens && method === 'POST' && route === '/open') {
        await open(store, (await readJson(request)).code)
        return json({})
      }
      // The ID must come from the server-side Wix session. The browser header is only a tab binding.
      const google = method === 'GET' && route === '/session' && request.headers.get('x-zp-google') === '1'
      const identity = await currentMember(google)
      const owner = typeof identity === 'string' ? identity : identity?._id
      if (method === 'POST' && route === '/guest' && store.referrals) {
        if (owner) return json({status:'member'})
        const body = await readJson(request)
        const result = await guestProgress(store,request,body)
        const response = json(result)
        if (result.status === 'progress' && !body.ticket) response.headers.set('Set-Cookie',browserCookie(request,body))
        return response
      }
      // A failed profile read must not force another OAuth round trip. Never issue
      // a role or return a partial profile from this storage-independent check.
      if (method === 'GET' && route === '/identity') return json({member: owner && memberId.test(owner) ? owner : null})
      if (method === 'GET' && route === '/session') {
        if (!owner || !memberId.test(owner)) return json({member: null})
        const [state, rights, timed] = await Promise.all([store.get(owner), access(owner), store.referrals
          ? counting(store, owner).catch(error => { console.error('Referral check failed', error?.name); return false }) : false])
        if (isClosed(state)) return json({member: owner, deleting: true})
        // Only the display fields may cross the Wix boundary. Never derive a public name from email.
        const defaults = {}
        if (google && typeof identity === 'object') {
          const name = [identity.profile?.nickname, identity.contact?.firstName]
            .find(value => typeof value === 'string' && value.trim() && !value.includes('@'))
          if (!state?.profile?.nickname && name) defaults.nickname = name
          if (!state?.profile?.avatar && identity.profile?.photo?.url) defaults.photo = identity.profile.photo.url
        }
        return json({member: owner, profile: state?.profile, progress: state?.progress, ...rights, ...(timed && {timed}),
          ...(deletable && !rights.owner && {deletable}),
          ...(Object.keys(defaults).length && {defaults})})
      }
      if (!owner || !memberId.test(owner)) return fail(401, 'Sign in to Wix first')
      if (request.headers.get('x-zp-member') !== owner) return fail(409, 'The account changed in another tab')

      if (method === 'POST' && route === '/invite-motion' && store.referrals) {
        await refuseClosed(owner)
        await store.save(movementKey(owner),{kind:'invite-motion',date:Date.now()})
        return json({})
      }
      if (method === 'POST' && route === '/initialize') {
        const body = await readJson(request)
        const created = await store.insertIfAbsent(owner, {kind: 'profile', memberId: owner, profile: profile(body)})
        if (!created) await refuseClosed(owner)
        // A lost referral must not stop a new player from signing in.
        if (!body.ref) return json({})
        if (!created) return json({referral: 'existing'})
        if (!store.referrals) return json({referral: 'disabled'})
        const referral = await join(store, owner, body.ref, Date.now(), guestBrowser(request,body.guest)).catch(error => {
          console.error('Referral failed', error?.name)
          return 'failed'
        })
        return json({referral})
      }
      if (method === 'POST' && route === '/save') {
        const change = await readJson(request)
        const old = await store.get(owner)
        await refuseClosed(owner, old ?? {})
        await store.save(owner, {
          kind: 'profile', memberId: owner,
          profile: profile({...old?.profile, ...change.profile, look: mergeLook(old?.profile?.look, change.profile?.look)}),
          progress: mergeProgress(old?.progress, change.progress),
        })
        return json({})
      }
      if (deletable && method === 'POST' && route === '/delete') {
        if ((await readJson(request)).confirm !== true) return fail(400, 'Confirm the deletion')
        // Losing the owner would leave nobody who can manage the roles.
        if (await isOwner(owner)) return fail(403, 'The owner account cannot be deleted here')
        await deleteAccount({store, media, removeMember, canRemove, confirmedEmail, roles}, owner)
        return json({deleted: true})
      }
      if (route === '/roles' && ['GET', 'POST'].includes(method)) {
        if (!await isOwner(owner)) return fail(403, 'Only the owner can manage roles')
        if (method === 'GET') return json({roles: await listRoles(store, roles)})
        const change = await readJson(request)
        const email = cleanEmail(change.email)
        const role = change.role ?? null
        if (!email || role !== null && !isRole(role)) return fail(400, 'Invalid email or role')
        const list = await setRole(store, email, role, roles)
        return list ? json({roles: list}) : fail(409, 'The role list is full')
      }
      if (store.referrals && method === 'GET' && route === '/referrals') {
        await refuseClosed(owner)
        const [code, counts, all] = await Promise.all([codeOf(store, owner), invited(store, owner), isOwner(owner)])
        const [reward, visits] = await Promise.all([balance(store, owner, counts.played), opened(store, code)])
        return json({code, ...counts, opened: visits, ...reward, ...(all && {report: await report(store)})})
      }
      if (store.referrals && method === 'GET' && route === '/referrals/week') {
        await refuseClosed(owner)
        return json(await leaders(store, owner))
      }
      if (store.referrals && method === 'POST' && route === '/play') {
        const {seconds} = await readJson(request)
        if (!Number.isFinite(seconds) || seconds <= 0) return fail(400, 'Invalid time')
        await refuseClosed(owner)
        const {done, referral} = await play(store, owner, seconds)
        const remaining = await spend(store, owner, seconds, Date.now(), async () => !!(await role(owner)).role)
        return json({done: done && !remaining, remaining, referral})
      }
      if (method === 'GET' && route === '/photos') {
        const rows = await store.photos(owner)
        const photos = await Promise.all(rows.filter(row => row.memberId === owner && row.kind === 'photo').map(readyPhoto))
        return json({photos: photos.filter(Boolean), ...(deletable && {deletable})})
      }

      const share = /^\/publish\/([a-zA-Z0-9_-]{1,48})$/.exec(route)
      if (share && ['GET', 'POST', 'DELETE'].includes(method)) {
        const id = share[1]
        let view = ''
        if (method === 'POST') {
          const body = await readJson(request)
          view = body.view
          if (view !== '' && (typeof view !== 'string' || !/^\?season=(summer|winter)#photo\/[a-zA-Z0-9./-]+$/.test(view)
              || !parseView(view.split('#')[1], [-Infinity,-Infinity,Infinity,Infinity]))) return fail(400, 'Invalid view')
          const photo = await store.get(owner + '-photo-' + id)
          if (photo?.memberId !== owner || photo.kind !== 'photo' || !await readyPhoto(photo)) return fail(404, 'Photo not found')
        }
        return await manageShare(store, owner, id, method, view)
      }
      const id = route.startsWith('/photos/') ? route.slice('/photos/'.length) : ''
      if (!photoId.test(id)) return fail(404, 'Account endpoint not found')
      if (method === 'PUT') return await upload(request, owner, id, Number(url.searchParams.get('date')))
      if (method === 'GET') {
        const stored = await store.get(owner + '-photo-' + id)
        if (stored?.memberId !== owner || stored.kind !== 'photo' || !await readyPhoto(stored)) return fail(404, 'Photo not found')
        const download = await media.downloadPrivate(stored.fileId)
        return json({url: download})
      }
      if (method === 'DELETE' && deletable) {
        await deletePhoto(store, media, owner, id)
        return json({})
      }
      return fail(405, 'Unsupported method')
    } catch (error) {
      if (error instanceof RequestError) return fail(error.status, error.message)
      console.error('Wix account request failed', method, route, error?.name)
      return fail(502, 'Wix account request failed')
    }
  }
}
