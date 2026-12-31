export const avatarKey='zp-avatar'
export const avatars=['car','stork','boat','star'] as const

// Only built-in symbols or a small inline JPEG can reach the profile image.
// Remote URLs would disclose the player's visit to a third party.
export function validAvatar(value:unknown):value is string{
  return typeof value==='string'&&(avatars.some(id=>id===value)||
    (value.length<=12000&&/^data:image\/jpeg;base64,\/9j\/[A-Za-z0-9+/]+={0,2}$/.test(value)))
}
