import {cleanEmail, listRoles, setRole} from './playerRoles.mjs'
import {movementKey} from './guestReferral.mjs'
import {codeKey, rewardKeys, rowOf} from './referrals.mjs'

const atOnce = 10

/** The account row while deletion runs. Late saves from other tabs see it and stop. */
export const isClosed = row => row?.kind === 'deleted'

// Wix may report an error for a row that is already gone, and a retry meets many of those.
async function drop(store, id) {
  if (await store.get(id)) await store.remove(id)
}

async function dropEach(store, rows) {
  for (let i = 0; i < rows.length; i += atOnce) {
    await Promise.all(rows.slice(i, i + atOnce).map(row => drop(store, row._id)))
  }
}

/** The index rows of the photos' public links. Not every store can list them by member. */
async function linksOf(store, owner, photos) {
  const links = []
  for (let i = 0; i < photos.length; i += atOnce) {
    links.push(...await Promise.all(photos.slice(i, i + atOnce).map(row => store.get(owner + '-share-' + row.photoId))))
  }
  return links.filter(row => row?.memberId === owner)
}

async function dropAll(store, media, owner, listed) {
  const photos = listed.filter(row => row.kind === 'photo')
  const links = await linksOf(store, owner, photos)
  const rows = [...new Map([...listed, ...links].map(row => [row._id, row])).values()]
  // A public link must stop working before anything else is touched. Each step removes only what
  // the steps after it do not need, so a retry can still find what is left: a link is found by
  // its index, the index by its photo, and a file by the row that names it.
  const tokens = rows.filter(row => row.kind === 'publication').map(row => row.profile?.token).filter(Boolean).map(token => ({_id: 'shared-' + token}))
  await dropEach(store, tokens)
  await dropEach(store, rows.filter(row => ['publication', 'share'].includes(row.kind)))
  const files = photos.map(row => row.fileId).filter(Boolean)
  if (files.length) await media.remove(files)
  await dropEach(store, rows.filter(row => !['publication', 'share'].includes(row.kind)))
}

/** Deletes one cloud photo with its public link. */
export async function deletePhoto(store, media, owner, id) {
  const photo = await store.get(owner + '-photo-' + id)
  // The link is looked up even when only it is left of an earlier attempt.
  if (photo && photo.memberId !== owner) return
  await dropAll(store, media, owner, [photo ?? {_id: owner + '-photo-' + id, kind: 'photo', photoId: id}])
}

/**
 * Removes everything stored about a member, then the Wix sign-in itself. Each step can be
 * repeated: after a failure the account stays closed and the player can ask again.
 * `canRemove` throws when the site may not delete a sign-in, before anything is touched.
 */
export async function deleteAccount({store, media, removeMember, canRemove, confirmedEmail, roles}, owner) {
  await canRemove?.()
  const email = cleanEmail(await confirmedEmail(owner))
  await store.save(owner, {kind: 'deleted', memberId: owner})
  const clear = async () => {
    const rows = await store.owned(owner)
    await dropAll(store, media, owner, rows.filter(row => row.memberId === owner && row._id !== owner))
    // The first row belongs to the inviter. The others may live where only photos and invited
    // players can be listed by member.
    for (const key of [rowOf(owner), movementKey(owner), await codeKey(owner), ...rewardKeys(owner)]) await drop(store, key)
  }
  await clear()
  if (email && (await listRoles(store, roles)).some(row => row.email === email)) await setRole(store, email, null, roles)
  await removeMember(owner)
  // The player can no longer sign in to retry. Only a request that was already running can have
  // left a row by now, so a failure here is for the log and not for the player.
  try {
    await clear()
    await drop(store, owner)
  } catch (error) {
    console.error('Account sweep failed', error?.name)
  }
}
