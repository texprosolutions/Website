# TexPro Solutions public website

React and Vite frontend for texprosolutionsllc.com. Customer portal links go to the existing Vertex app. This repository builds and deploys only the public website.

## Local development

Use Node.js 24. Copy `.env.example` to `.env.local` and set the website project's publishable key. The URL and publishable key are browser configuration. Set provider secrets only in Supabase.

```sh
npm ci
npm run dev
npm run lint
npm run build
```

## Cloudflare Pages

Use the GitHub repository `texprosolutions/Website` and Git branch `migration/supabase-website` for preview. The project root is `tex-pro-entry`, the build command is `npm run build` and the output is `dist`. Set the Node version to 24 and supply the same two public Supabase variables in Pages. The build includes a single-page-app fallback for direct links.

Register the exact Pages preview origin in the Supabase Edge Function secret `WEBSITE_ALLOWED_ORIGINS`, alongside any other approved preview origins. The function already allows the apex and www production origins. Set the Supabase Auth site URL to the apex public URL and allow the exact preview and production URLs used by sign-in, signup confirmation and password recovery. Google sign-in is available when its Supabase provider and redirect URLs are configured and `VITE_GOOGLE_SIGN_IN=true`. The existing users can use the password reset flow when Auth email delivery is configured.

## Supabase

The website uses `texpro-website` and its existing gallery, requests and `website_admins` tables. Public gallery queries select active photos and video entries. Customer request rows and uploaded-media changes are protected by database policies. The deployed `website-intake` function validates and writes the three request types and queues their office notifications. The function source is in `supabase/functions/website-intake`.

Configure `RESEND_API_KEY` and `WEBSITE_EMAIL_FROM` as Edge Function secrets. The sender must be verified in Resend. If scheduling notification retries, call the same function with a server-managed `x-website-cron` header matching a high-entropy `WEBSITE_CRON_SECRET` stored in Supabase. Confirm receipt of all three notification types in the office inbox. Supabase Auth email confirmation and recovery use the separate Auth SMTP configuration.

Before any production cutover, compare Base44 request and gallery records against Supabase again to capture any changes since the staging transfer. Verify the Pages preview, forms and notification delivery, gallery, and admin sign-in. Keep the existing Base44 app available through cutover and verify the public domain and rollback procedure before retiring it.
