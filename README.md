# SFXVault — Sound Effects Library

Clean white + sky-blue desktop UI with fast bulk ZIP upload.

## Bulk ZIP upload (up to 500 sounds)

1. Open the **Upload** section and stay on the **📦 Bulk ZIP** tab.
2. Drag your ZIP folder onto the upload box (or click to browse).
   You can also select multiple audio files directly.
3. The site reads the ZIP in your browser and shows how many sounds are
   ready. Non-audio and hidden files are skipped automatically.
4. Pick a category, or keep **Auto** to use each folder name inside the ZIP
   as the category (top-level sounds go to `Unorganised`).
5. Click **Upload**. Files upload in parallel (10 at a time) directly to
   Vercel Blob storage, and the library records are saved in batches of 50,
   so 500 sounds finish quickly — actual time depends on your internet
   speed and total file size.
6. Every sound is saved with its **exact same file name** as its title
   (for example `whoosh-fast.mp3` becomes the title `whoosh-fast`).
   If any file fails, use **Retry failed** — successful files are not
   uploaded again.

Supported audio: MP3, WAV, M4A, OGG, OPUS, FLAC, AAC, WEBM, AIFF, WMA.
Each file can be up to 25 MB. A ZIP with more than 500 sounds uploads the
first 500; upload the rest in a second ZIP.

> Why it is fast and error-free: the ZIP is opened in the browser instead
> of being sent to a serverless function, so there is no request-size limit
> error on big ZIPs, and each sound goes straight to storage.

## Required Vercel Environment Variables

- `DATABASE_URL` — your Neon PostgreSQL connection string.
- `BLOB_READ_WRITE_TOKEN` — a Vercel Blob read/write token.

`DATABASE_URL` should never be committed to GitHub.

## Deployment

1. Push these files to your GitHub repository (root of the repo).
2. In Vercel, import/redeploy the repository.
3. Add both environment variables under Settings → Environment Variables.
4. Redeploy.
5. Open `/` and use the Upload section.

The first database request automatically creates the `sounds` table.

## What works

- White + sky-blue clean desktop UI (responsive on mobile too)
- Bulk ZIP upload — up to 500 sounds, same file names, progress bar,
  automatic retry of failed files
- Single sound upload
- Neon PostgreSQL connection with automatic `sounds` table creation
- Vercel Blob public audio storage (direct browser upload)
- Category metadata, live search/filter, audio playback, download links

For a production site, add authentication/admin approval, rate limits, file
moderation, and stronger validation before allowing public uploads.
