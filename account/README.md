# Local Wix accounts

Use a published Wix **test site** for its hosted Members login page. The game and account
endpoint run locally. This worktree has no deployment configuration for account endpoints.

1. In the test site's Headless client, add the authorization redirect URI
   `http://localhost:5173/zp/__account/callback`. Allow `http://localhost:5173`
   for post-flow redirects so sign-out can return to `/zp/`. Enable Wix Members login.
2. Create a Wix CMS collection with site-admin-only read and write permissions.
   Set fields `kind`, `memberId`, `photoId` and `fileId` to Text, `date` to Number,
   `ready` to Boolean, and `profile` and `progress` to Object. Use the collection ID in the local configuration.
3. Provide a Wix API key with CMS read/write and Manage Media Manager access for that test site.
   Put the settings below in `.env.local` at the game root, outside version control.

```dotenv
ZP_WIX_ORIGIN=http://localhost:5173
ZP_WIX_CLIENT_ID=
ZP_WIX_SITE_ID=
ZP_WIX_API_KEY=
ZP_WIX_COLLECTION=
```

Run `pnpm dev --host localhost --port 5173 --strictPort` and open
`http://localhost:5173/zp/`. Sign in from the pause menu or photo album. Test with two Wix
members to verify each member sees only their own backups. The guest album reads the existing
IndexedDB store. Uploading copies an explicitly selected PNG and never deletes the original.
The standard Wix upload path accepts PNGs up to 10 MiB per photo. The local server keeps Wix sessions in memory. Restarting it requires signing in again.

The Wix API key stays in Vite's server process. The account controls are disabled for
ordinary guest builds. When the game has no Wix test configuration, all guest features work
without the account endpoint.

## Player roles

The site adapter passes `owners` (sign-in addresses kept in the private site
repository) and `confirmedEmail`. An owner is always an admin and sees
«Адміни та VIP» in the account window, where each email gets one role: admin or
VIP. `roles` is the list to start from. The first change saves the whole list as one row, `zp-roles`,
in the accounts collection. Without `owners` the feature is off. An address counts only when Wix reports it as
verified, and it can be listed before that person has an account.

`GET /session` gives a member with a role a pass signed for one hour. The game sends it to
the relay, which checks it against `GET /badge-key` and tells everyone. A changed
client or a nickname cannot produce the badge. Removing someone takes the badge
away the next time they open the game. The signing key
is created on first use in the row `zp-badge-key`. Delete the row to replace it:
the relay reads the new key within an hour. An admin can mute or remove a
player for 30 minutes, and the relay decides. Any further power must also be
checked on the relay or the site, never in the game. VIP has no powers.

## Referral links

Every signed-in player has a link `/zp/?ref=<code>` in the account window. The browser keeps the first
code for 30 days. When a **new** account is created, `referrals.mjs` stores a row `<member>-ref` with the
inviter. Existing accounts never count. The game then reports active play time (visible page, input within
the last minute) every two minutes. The server never adds more than the time that
really passed. A friend qualifies at 600 cumulative seconds. Existing seconds count too.
First-time guests can instead qualify with 900 active moving seconds. POST /guest returns
signed progress until qualification. Signup and guest credit compete for the same browser
claim. The first three guest credits per inviter and IP each UTC day are eligible.
POST /invite-motion records the inviter's last moving report for review only.
Guest totals include only qualified guests and freeze at 900 seconds. See [ADR 0009](../adr/0009-guest-referrals.md).

The card shows link opens, joins and qualifications. Only the owner sees private totals
per inviter, including time played and activity over the last seven days.
`POST /open` counts first visits per browser approximately.

`GET /referrals/week` ranks first qualifications since Monday 00:00 UTC. Older rows
without a crossing time do not enter the weekly race. Signed-in players see ten
filtered nicknames, scores, distinctions and their own rank. No invitee identities
are returned. The weekly reset never resets lifetime progress.

The schedule lives in `src/referralRewards.ts`. The service remembers the best
qualified count and spent seconds separately from player saves. The first friend
gives half an hour. At 10, 25, 50 and 100 friends the grants add up to 4.5, 7.5, 17.5 and 47.5 hours. At 250 the pass
becomes permanent. Diamond (500) and City Legend (1000) appear on the card and
weekly list. The city sees the usual signed VIP pass. Temporary passes renew
during play and last at most three minutes. A manual VIP or admin takes precedence
and preserves the play balance. As with qualification, activity relies on client
reports capped by server time. These reports do not prove distinct human players.

The site adapter must pass `store.referrals(inviter?)`, which lists rows with `kind: 'referral'`,
and `store.referralOpens()`, which lists rows with `kind: 'referral-opens'`.
Without the first the feature is off and the section stays hidden.

## Account deletion

`POST /delete` removes the member's rows, photo files, role and Wix sign-in. `DELETE /photos/:id` removes one
cloud photo with its link. The site adapter must pass `removeMember`, `store.owned(member)` and `media.remove(ids)`.
Without them both are off and the buttons stay hidden. Pass `canRemove` too, so a missing Wix permission stops the deletion before it starts. Every row about a player must carry their ID in `memberId`.
[How it works and how to release it](../docs/account-deletion.md).

## Hosted photo links

The production build uses `ZP_WIX_HOSTED=1` and the site's existing
`/api/zp/account/*` adapter. Guest camera links encode the season and view
in the game URL. They never upload pixels. Older photos have no view and
open the game at its usual starting point.

The gallery asks before uploading a private backup and calling
`POST /publish/:photoId`. Only the owner can create, inspect or revoke the
link. The publication record stores the view and a random token in the
existing profile object field. A second record maps the token to the photo.
Both records must agree for anonymous reads of `/shared/:token` and
`/shared/:token/image.png`. Keep the CMS collection admin-only.

Revoking a link leaves the private backup intact. It cannot withdraw files
or previews that recipients or social networks already copied.
