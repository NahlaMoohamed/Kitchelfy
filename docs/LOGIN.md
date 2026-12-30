# Set up login (browser only)

Do parts 1 to 3 before merging the login pull request. Otherwise the app shows "Setup is not finished" until they are done. Menu names may differ slightly if Supabase, Google or Cloudflare have changed them.

## 1. Give Supabase an email sender

Supabase's built-in sender only reaches members of your Supabase team, so your family needs another one. A Gmail account is free and needs no domain.

Your family will see the sending address. Consider making a separate Gmail account for the app.

1. In that Google account, turn on **2-Step Verification**: [myaccount.google.com/security](https://myaccount.google.com/security).
2. Create an app password at [myaccount.google.com/apppasswords](https://myaccount.google.com/apppasswords). Google shows 16 letters once.
3. In Supabase, open **Authentication**, **Emails**, **SMTP Settings**, and turn on custom SMTP:
   - Sender email: the Gmail address
   - Sender name: Kitchelfy
   - Host: `smtp.gmail.com`
   - Port: `465`
   - Username: the Gmail address
   - Password: the 16 letters, without spaces
4. Save. The app password goes only into Supabase. Never put it in GitHub, Cloudflare or a chat.

This suits a family. Before a public release, move to an email service with your own domain.

## 2. Tell Supabase where the app is

1. Open **Authentication**, **URL Configuration**.
2. Site URL: your app's address, which ends in `workers.dev`.
3. Redirect URLs: add the same address followed by `/**`.
4. Open **Authentication**, **Sign In / Providers**, **Email**. Keep **Confirm email** on, and set the minimum password length to 8.

## 3. Connect the app to Supabase

1. In Supabase, open **Project Settings**, **API Keys**, and copy the **publishable** key, which starts with `sb_publishable_`. Don't copy the secret key.
2. Copy the project URL, which looks like `https://abcdefgh.supabase.co`. It is under **Project Settings**, **Data API**, or behind the **Connect** button.
3. In Cloudflare, open **Workers & Pages**, your project, **Settings**, **Build**, and add these build variables:
   - `VITE_SUPABASE_URL`: the project URL
   - `VITE_SUPABASE_PUBLISHABLE_KEY`: the publishable key
4. Cloudflare reads them when it builds, so they take effect at the next build.

If the secret key is entered by mistake, the build stops and says so.

## 4. Make the invite emails clear

Email invites work without this part, but the email then only says "Confirm your email address" or "Your sign-in link".

1. In Supabase, open **Authentication**, **Emails**, **Templates**.
2. Open **Confirm sign up**.
   - Subject: `{{ if .Data.needs_password }}You are invited to Kitchelfy{{ else }}Confirm your Kitchelfy account{{ end }}`
   - Body: replace everything with the contents of [confirm-signup.html](../supabase/templates/confirm-signup.html). On GitHub, use the copy button above the file.
   - Save.
3. Open **Magic link or OTP**. The app only uses this one for inviting people who already have an account.
   - Subject: `You are invited to Kitchelfy`
   - Body: replace everything with the contents of [magic-link.html](../supabase/templates/magic-link.html).
   - Save.
4. Open **Authentication**, **Sign In / Providers**, **Email**, and set **Email OTP expiration** to `86400`. Links in emails then work for 24 hours instead of 1. The invite itself lasts 7 days: after the link stops working, the person can use **Forgot your password?** to get in.

## 5. Test it

1. Open the app and choose **Create an account**. Use a real email address.
2. Open the email and press the link. If no email comes, look in spam, then in Supabase under **Authentication**, **Logs**.
3. Log in. On an iPhone the link opens in Safari, so log in again in the installed app.
4. In Account, change your name, language and appearance. Log in on a second device. The same choices should appear there.
5. Sign out, choose **Forgot your password?**, and set a new password from the email.
6. Log in with the new password.
