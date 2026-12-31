import {cleanEmail, listRoles, setRole} from './playerRoles.mjs'
import {codeKey, rowOf} from './referrals.mjs'

const atOnce = 10

/** The account row while deletion runs. Late saves from other tabs see it and stop. */
export const isClosed = row => row?.kind === 'deleted'

// Wix may report an error for a row that is already gone, and a retry meets many of those.
async function drop(store, id) {
  if (await store.get(id)) await store.remove(id)
}

async function dropAll(store, media, rows) {
  // A public link must stop working before anything else is touched.
  const order = row => ['publication', 'share'].includes(row.kind) ? 0 : 1
  const queue = [...rows].sort((a, b) => order(a) - order(b))
  // The files go before the rows that name them, so a retry can still find what is left.
  const files = rows.map(row => row.fileId).filter(Boolean)
  const links = queue.filter(row => order(row) === 0), rest = queue.filter(row => order(row) === 1)
  const remove = async list => {
    for (let i = 0; i < list.length; i += atOnce) {
      await Promise.all(list.slice(i, i + atOnce).map(row => drop(store, row._id)))
    }
  }
  await remove(links)
  if (files.length) await media.remove(files)
  await remove(rest)
}

/** Deletes one cloud photo with its public link. */
export async function deletePhoto(store, media, owner, id) {
  const photo = await store.get(owner + '-photo-' + id)
  const link = await store.get(owner + '-share-' + id)
  const mine = [photo, link].filter(row => row?.memberId === owner)
  const token = link?.memberId === owner && link.profile?.token
  if (token) await drop(store, 'shared-' + token)
  await dropAll(store, media, mine)
}

/**
 * Removes everything stored about a member, then the Wix sign-in itself. Each step can be
 * repeated: after a failure the account stays closed and the player can ask again.
 */
export async function deleteAccount({store, media, removeMember, confirmedEmail, roles}, owner) {
  const email = cleanEmail(await confirmedEmail(owner))
  await store.save(owner, {kind: 'deleted', memberId: owner})
  const clear = async () => {
    const rows = await store.owned(owner)
    await dropAll(store, media, rows.filter(row => row.memberId === owner && row._id !== owner))
    // This row belongs to the inviter, so the query above does not return it.
    await drop(store, rowOf(owner))
    await drop(store, await codeKey(owner))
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
