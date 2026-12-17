/**
 * Google OAuth "Web application" client ID, used for Drive sync.
 * It is public by design (it ships to every browser) and holds no secret.
 * Leave empty to hide Drive sync. See README, "Google Drive sync".
 */
export const GOOGLE_CLIENT_ID = '';

/**
 * Microsoft Entra (Azure) app registration, "Single-page application" client ID, used for OneDrive sync.
 * Also public by design. Leave empty to hide OneDrive sync.
 */
export const MICROSOFT_CLIENT_ID = '';
