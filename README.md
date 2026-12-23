# WorldConnect

A responsive React + Supabase starter for an international community website.

## Included
- Email/password sign-up and sign-in
- Public member profiles (display name, country, short bio)
- Community feed and post publishing
- Comments table and comment UI starter
- Country/interest communities
- Language community directory
- Live discussion rooms using Supabase Realtime
- Member reporting flow
- Blue-and-white responsive interface

## 1. Create the free backend
1. Create a project at https://supabase.com.
2. Open **SQL Editor** in your project.
3. Paste and run `supabase/schema.sql`.
4. In **Project Settings → API**, copy the Project URL and anon/public key.
5. Copy `.env.example` to `.env.local` and fill in those two values.

The Supabase Free plan currently includes 500 MB database, 1 GB file storage, 50,000 monthly active users and 2 million realtime messages, subject to plan limits. Free projects may pause after one week of inactivity. Check the current pricing page before launch.

## 2. Run the website
Install Node.js, then from this folder run:

```bash
npm install
npm run dev
```

Open the local URL shown by Vite.

## 3. Publish for free
1. Push this folder to a GitHub repository.
2. Create a Cloudflare account and choose **Workers & Pages → Create → Pages → Connect to Git**.
3. Select the repository and use:
   - Build command: `npm run build`
   - Build output directory: `dist`
4. Add `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY` as build environment variables.
5. Deploy. Cloudflare gives a free `*.pages.dev` address.

## Important launch checklist
- This is a starter, not a fully production-hardened social network.
- Review Supabase Auth email-confirmation and password settings.
- Configure rate limits / abuse controls and a moderator workflow.
- Build a protected moderator dashboard before inviting the public.
- Add stronger spam prevention, account blocking, content deletion and age-appropriate community rules.
- Do not expose the Supabase service-role key in frontend code. Only use the anon/public key in `.env.local`.
- Do not collect home addresses, phone numbers, financial details or precise location in public profiles.
- Test all row-level security policies with separate member accounts before launch.

## Current limitations
- Search is a visual placeholder.
- Comment creation is connected, but a full comments display is a follow-up task.
- Language groups are starter directory cards; connect them to dedicated community records for full membership management.
- Moderator/admin screens and moderation actions still need implementation.
- Image uploads, notifications, password reset UI and account deletion are not yet included.
