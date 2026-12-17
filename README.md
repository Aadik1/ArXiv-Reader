# ArXiv Reader

A calm, elegant daily reader for arXiv: ranked papers, built-in PDF reading and personal reading projects.

## Develop

```sh
npm install
npm run dev
```

Papers are fetched by `/api/papers` (cached, one arXiv request per category set) and ranked in the browser with BM25.

## Google Drive sync

The library (saved papers, projects, notes) can sync to a hidden app folder in the user's Google Drive
(`drive.appdata` scope, so the app cannot see any other file). It needs a public OAuth client ID:

1. Google Cloud Console → create a project → APIs & Services → enable **Google Drive API**.
2. OAuth consent screen: External, add the `.../auth/drive.appdata` scope and yourself as a test user.
3. Credentials → Create OAuth client ID → **Web application**. Add the app's origins
   (`http://localhost:5173` and the deployed `https://….workers.dev` address) under **Authorised JavaScript origins**.
4. Paste the client ID into `src/lib/config.ts`.

## OneDrive sync

1. Microsoft Entra admin centre → App registrations → New registration. Supported account types: "Personal Microsoft accounts and work/school accounts".
2. Authentication → Add a platform → **Single-page application**, redirect URI = the app's origin
   (`http://localhost:5173` and the deployed address).
3. API permissions → Microsoft Graph → delegated → `Files.ReadWrite.AppFolder`.
4. Paste the Application (client) ID into `MICROSOFT_CLIENT_ID` in `src/lib/config.ts`.
