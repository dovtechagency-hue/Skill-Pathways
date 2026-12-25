# Setup guide

Do these in order. Each step says how to check it worked. Nothing here needs coding.

You will use four things: **Supabase** (database and sign-in), **GitHub** (stores the code),
**Vercel** (puts the site online) and an **email sending service** (so sign-in codes arrive).

## 1. Create the Supabase project
1. Go to supabase.com, create a project, choose a strong database password and save it somewhere safe.
2. Open **Project Settings > API**. Keep this tab open. You need the **Project URL** and the **anon public** key later.
   The **service_role** key is secret. Never paste it into GitHub, Vercel, or chat.

## 2. Create the database
1. Open **SQL Editor > New query**.
2. Paste the whole contents of `supabase/migrations/0001_init.sql` and press **Run**.
3. Check: **Table Editor** now lists `answers`, `goals`, `projects`, `profiles`, `submissions`, and more.

## 2b. Add the Guide tables
Paste `supabase/migrations/0002_guide.sql` into the SQL Editor and Run it too. It adds a hidden first draft of the Guide, which you edit and publish from the admin page.

## 3. Lock sign-in to invited people only
Open **Authentication** in the Supabase dashboard.
1. **Sign In / Providers > Email**: make sure Email is on. Turn **off** "Allow new users to sign up".
   This is what makes the site invite-only. (If you cannot find it, search the settings for "sign up".)
2. In the same Email settings, keep the one-time code length at its default (the app accepts 6 to 10 digits).
3. **Email Templates > Magic Link**: replace the body so it shows the code instead of a link:

   Subject: `Your sign-in code`

   Body:
   ```
   <p>Your sign-in code is:</p>
   <h2>{{ .Token }}</h2>
   <p>Enter it on the sign-in page. If you did not ask for this, ignore this email.</p>
   ```
   The important part is `{{ .Token }}`. Without it people get a link and no code.

## 4. Set up email sending (important)
Supabase's built-in email sender is for testing and allows only a few emails per hour.
For real participants, connect an email service:
1. Create an account with an email provider that supports SMTP (for example Resend or Brevo) and verify your sending address or domain.
2. In Supabase open **Authentication > Emails > SMTP Settings**, turn on custom SMTP and paste the provider's host, port, username and password.
3. Check: this is tested in step 9.

## 5. Make yourself the administrator
1. **Authentication > Users > Add user > Create new user**. Enter your email, tick **Auto Confirm User**. (Password is not used. Put any long random one.)
2. **SQL Editor**, run this with your own email:
   ```sql
   insert into public.admins (user_id)
   select id from auth.users where email = 'YOUR-EMAIL@example.com';
   ```
3. Check: the query says 1 row inserted.

## 6. Deploy the two admin functions
These let you add and remove participants safely (they need the secret key, so they run on Supabase, not in the browser).
1. **Edge Functions > Deploy a new function > Via Editor**.
2. Name it exactly `admin-add-participant`. Paste the contents of `supabase/functions/admin-add-participant/index.ts`. Deploy.
3. Repeat with the name `admin-delete-participant` and its `index.ts`.
4. Check: both appear in the Edge Functions list as Active. Leave "Verify JWT" on.

## 7. Put the code on GitHub
1. Create a new **private** repository on github.com.
2. Unzip the project. Open the repository page and choose **Add file > Upload files**.
3. Drag in the **contents** of the unzipped folder (all files and folders, including hidden ones such as `.gitignore`). Commit.
4. Check: you can see `package.json`, `src`, and `supabase` in the repository.

## 8. Put the site online with Vercel
1. On vercel.com choose **Add New > Project** and import your GitHub repository.
2. Framework should be detected as **Vite**. Under **Environment Variables** add:
   - `VITE_SUPABASE_URL` = your Project URL
   - `VITE_SUPABASE_ANON_KEY` = your anon public key
3. Deploy. You get an address like `https://your-project.vercel.app`.
4. Back in Supabase open **Authentication > URL Configuration**. Set **Site URL** to that address and add it under **Redirect URLs**.

## 9. Test everything yourself before inviting anyone
Work through this list. Tell me about any step that fails and what you saw.
- [ ] Open the site, press Begin, enter your admin email. A code arrives within a minute or two.
- [ ] Enter the code. You land on the **Participants** page.
- [ ] Add a test person using a second email you own. A message confirms it.
- [ ] In a private browser window, sign in as that test person (code arrives, enter it).
- [ ] Try an email that was never added. It should say it could not send a code.
- [ ] Type in Part 1, then close the tab and reopen the site. Your text is still there.
- [ ] Turn on airplane mode, keep typing, turn it off. The "Saved" message returns and the text survives a refresh.
- [ ] Add five goals (there is no limit).
- [ ] Open **Review**, download the PDF. Open it and read it.
- [ ] Submit. Answers lock. The PDF still downloads.
- [ ] As admin, open that person. You see their answers. Write a note, refresh, the note is still there. Download their PDF.
- [ ] Press **Reopen for editing**. The test person can edit again.
- [ ] Remove the test person.

## Day-to-day
- Add people on the **Participants** page, then tell them to open your site and sign in with that email.
- Questions and wording live in `src/content/questionnaire.ts`. Changing them means committing to GitHub; Vercel redeploys automatically.
- Back up: on a paid Supabase plan, daily backups are included. Check the current plan details before real people start writing.

## Things to know
- The app shows no calendar dates. "Last active" is shown as time ago, to you only.
- The service_role key is used only inside the two Edge Functions.
- Run locally (optional, needs Node.js): copy `.env.example` to `.env.local`, fill it in, then `npm install` and `npm run dev`.
- Checks: `npm run typecheck`, `npm test`, `npm run build`.
