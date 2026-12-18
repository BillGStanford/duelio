# Duelio

Rate anything with a thumb up or down, and pick a side in a new duel every hour.

## What is in it
- **Home:** the hourly duel (two random listings from one category, same for everyone, changes on the hour), categories, search, a "Please rate" card, most rated and most divisive.
- **Browse, Lists:** search, category filters, sorting, and a ranked table per category.
- **Listing pages:** approval, rank, your thumb, short takes, share, report.
- **Quick rate:** one thing after another, with arrow keys.
- **Accounts:** public profile with banner and picture, "My ratings" with filters and search, settings, password reset, account deletion.
- **Points and levels:** one current rating is one point. Top raters page.
- **Staff desk (`/admin`):** add listings from Wikipedia search (one at a time, pasted in bulk, or a 60-listing starter pack), edit, hide, delete, categories, reports, members, roles, bans.

Only staff create listings. Rating, picking and posting need an account.

## Set up
1. In Supabase, run all of `supabase/duelio.sql` in the SQL editor. It is safe to re-run and keeps existing accounts.
2. In Vercel, set the variables in `.env.example`.
3. In Supabase → Authentication → URL Configuration, set the Site URL and add `https://YOUR-DOMAIN/reset` and `/login` to the redirect URLs.
4. Deploy, create your own account on the site, then make yourself admin in the SQL editor:
   ```sql
   update public.profiles set role = 'admin'
   where user_id = (select id from auth.users where email = 'you@example.com');
   ```
5. Open `/admin` and press **Add the 60-listing starter pack**, or add your own.

`supabase/remove-old.sql` permanently deletes the old site's data. It is optional; run it only once you are sure.

## Develop
```bash
npm install
npm run dev
npm run typecheck && npm test && npm run build
```
