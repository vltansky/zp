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
