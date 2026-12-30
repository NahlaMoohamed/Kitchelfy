# Hosting and testing (browser only)

## Put the app online

Do this once. Cloudflare is free for this. Its settings for the app are in `wrangler.jsonc`, so that file must be on `main` first.

1. Sign in at [dash.cloudflare.com](https://dash.cloudflare.com), open **Workers & Pages**, and choose **Create application**.
2. Connect GitHub and select the Kitchelfy repository itself, from the list of your repositories. Don't paste its address, because Cloudflare may then not follow new changes.
3. Fill in:
   - Project name: `kitchelfy`, exactly as in `wrangler.jsonc`
   - Build command: `npm run build`
   - Deploy command: `npx wrangler deploy`
   - Preview command: leave as it is
   - Enable preview builds: off
   - Protect with Cloudflare Access: off. When on, your family would have to pass a Cloudflare login first.
4. Open **Advanced settings** and add two build variables, described in [LOGIN.md](LOGIN.md):
   - `VITE_SUPABASE_URL`
   - `VITE_SUPABASE_PUBLISHABLE_KEY`
5. Press **Deploy**. The app's address ends in `workers.dev`.

After this, every merge to `main` updates the app. GitHub shows a Cloudflare check on each merge.

To change a build variable later, open the project's **Settings**, then **Build**. The **Variables & Secrets** section elsewhere in Settings is for something else and has no effect on this app.

## Test the app shell

1. Open the address on your phone. You should see a greeting, and Home, Pantry and Account at the bottom.
2. In Account, change the language to العربية. The layout should mirror, with Home on the right.
3. Change the appearance to dark, then light. Close and reopen the app. Your choices should be kept.
4. Install it. On iPhone, open it in Safari, press Share, then **Add to Home Screen**. On Android, open it in Chrome, open the menu, then **Install app** or **Add to Home screen**.
5. Open the installed app once, turn on airplane mode, and open it again. It should open and say there is no internet connection.

When a new version is out, the app shows a bar with a Refresh button.
