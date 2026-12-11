# Backend: the Supabase database

The app's shared database runs on [Supabase](https://supabase.com). The free plan is enough for
one branch. Everything the server does is in [`schema.sql`](schema.sql): tables, invoice numbering,
the invoice rules, who may see and change what, and the change log. There is no server code to run.

Without Supabase the app still works, but on one phone only, with its data saved on that phone.

## Set it up once (about 15 minutes)

1. **Create the project.** Sign up at supabase.com, then create a new project.
   - Region: **Mumbai**, the closest to Guwahati.
   - Keep the database password somewhere safe.
2. **Create the tables.** Open **SQL Editor**, choose **New query**, paste all of `schema.sql`
   and press **Run**. It should finish with "Success".
3. **Close public sign-up.** Under **Authentication**, find the sign-in settings and turn off
   **Allow new users to sign up**. Only the owner adds people.
   - If it is ever left on, a stranger's new account still starts switched off (step 5) and sees
     nothing.
4. **Add the owner first.** Open **Authentication > Users > Add user > Create new user**.
   - Enter the owner's email and a password, and tick **Auto Confirm User**.
   - The first account ever added becomes the **owner**.
5. **Add each staff member** the same way. Every later account is **staff** and starts switched
   off: in **Table Editor > profiles**, set its `active` to `true`. Until then the app tells them
   the account is switched off.
6. **Copy the two keys.** Under **Project Settings > API Keys**, copy:
   - the **Project URL**, which looks like `https://abcd1234.supabase.co`;
   - the **publishable key**, which starts with `sb_publishable_`.

   Never put the **secret** or **service_role** key in the app.

## Put the keys in the app

- **For the APK:** in `frontend/eas.json`, fill `EXPO_PUBLIC_SUPABASE_URL` and
  `EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY` under `preview` (and `production`). Then build:
  `npx eas-cli@latest build -p android --profile preview`.
  - These two values are safe to commit. The publishable key is meant to ship inside the app,
    and the rules in `schema.sql` protect the data.
- **For `npx expo start` on a computer:** copy `frontend/.env.example` to `frontend/.env` and fill
  in the same two values.

Everyone then signs in with the email and password from step 4 or 5.

## Who can do what

| | Owner | Staff |
|---|---|---|
| Customers: add, edit | ✓ | ✓ |
| Invoices: create, finalize, mark sent or paid, delete drafts | ✓ | ✓ |
| Dashboard and reports | ✓ | ✓ |
| Cancel an invoice | ✓ | |
| Change company, bank and invoice settings | ✓ | |
| Read the change log (`audit_log`) | ✓ | |

The database enforces all of this, not only the app.
- A finalized invoice can't be edited.
- Invoice numbers come from one counter, so two phones never get the same number.
- Totals are worked out by the database from the shipments.

## Day to day, in the Supabase dashboard

- **Someone leaves:** in **Table Editor > profiles**, set their `active` to `false`. They can't
  see or change anything from then on.
  - Don't delete people who have made invoices; switch them off instead. Their name stays on
    the change log.
- **Change a name or role:** in **Table Editor > profiles**, edit `name`, or set `role` to
  `owner` or `staff`.
- **Who changed what:** open **Table Editor > audit_log**. Each row shows who (`user_id`), what
  (`table_name`, `row_id`, `action`) and when (`at`), with the row before and after.
- **A forgotten password:** in **SQL Editor**, run this with the person's email and a new password:
  ```sql
  update auth.users set encrypted_password = extensions.crypt('NEW-PASSWORD', extensions.gen_salt('bf'))
  where email = 'person@example.com';
  ```
  They can change it later in the app under **Settings > Change Password**.

## Limits of the free plan

- **No automatic backups.** The owner should use **Settings > Back Up Data** in the app every
  week, and keep the file in email or Google Drive.
- **The project pauses after a week without use.** Daily use keeps it awake. If it pauses,
  open the dashboard and press **Restore**.
- **500 MB of data.** At a few KB per invoice, that's hundreds of thousands of invoices.

## Tests

`frontend/tests/database.test.mjs` runs `schema.sql` on a real Postgres engine (PGlite) and checks:
- totals, against the app's own calculation;
- numbering;
- the status rules;
- who can see and change what.

`frontend/tests/supabaseMode.test.mjs` runs the app's own code against the same database.
Run both with `npm test` in `frontend/`.
