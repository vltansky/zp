import {badgeClaim,badgeFor,isRole} from '../src/roleBadge.ts'

// Rows of the admin-only accounts collection. Members' own rows start with a member ID.
const listRow = 'zp-roles'
const keyRow = 'zp-badge-key'
const curve = {name: 'ECDSA', namedCurve: 'P-256'}
const maxRoles = 500

const base64url = bytes => btoa(String.fromCharCode(...bytes)).replaceAll('+', '-').replaceAll('/', '_').replaceAll('=', '')

export function cleanEmail(value) {
  const email = typeof value === 'string' ? value.trim().toLowerCase() : ''
  return email.length <= 254 && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) ? email : ''
}

const clean = rows => rows.map(({email, role}) => ({email: cleanEmail(email), role})).filter(row => row.email && isRole(row.role))

/** `first` is the list until the owner changes it for the first time. */
export async function listRoles(store, first = []) {
  const rows = (await store.get(listRow))?.profile?.roles
  return clean(Array.isArray(rows) ? rows : first)
}

/** Gives one address a role, or none. Returns undefined when the list is full. */
export async function setRole(store, email, role, first) {
  const others = (await listRoles(store, first)).filter(row => row.email !== email)
  if (role && others.length >= maxRoles) return undefined
  const roles = role ? [...others, {email, role}].sort((a, b) => a.role.localeCompare(b.role) || a.email.localeCompare(b.email)) : others
  await store.save(listRow, {kind: 'roles', profile: {roles}})
  return roles
}

// Created on first use, so there is no secret to configure. The private half
// never leaves the collection. Two first calls agree on whichever row was stored.
async function keys(store) {
  let row = await store.get(keyRow)
  if (!row) {
    const pair = await crypto.subtle.generateKey(curve, true, ['sign', 'verify'])
    const profile = {
      secret: JSON.stringify(await crypto.subtle.exportKey('jwk', pair.privateKey)),
      open: JSON.stringify(await crypto.subtle.exportKey('jwk', pair.publicKey)),
    }
    await store.insertIfAbsent(keyRow, {kind: 'badge-key', profile})
    row = await store.get(keyRow)
  }
  return row.profile
}

export const publicKey = async store => JSON.parse((await keys(store)).open)

/** A signed pass that the relay checks before it shows the badge to others. */
export async function badge(store, role, now = Date.now(), duration = badgeFor) {
  const until = now + Math.min(badgeFor, Math.ceil(duration))
  const secret = await crypto.subtle.importKey('jwk', JSON.parse((await keys(store)).secret), curve, false, ['sign'])
  const sign = await crypto.subtle.sign({name: 'ECDSA', hash: 'SHA-256'}, secret, new TextEncoder().encode(badgeClaim(role, until)))
  return role + '.' + until + '.' + base64url(new Uint8Array(sign))
}
