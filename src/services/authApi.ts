/**
 * Google login + favorite countries sync via the Cloudflare Worker
 * (?auth=sync / ?auth=delete). Config-gated: everything is a no-op unless
 * both VITE_GOOGLE_CLIENT_ID and VITE_STOCK_PROXY_URL are set at build time.
 */

const GOOGLE_CLIENT_ID = (import.meta.env?.VITE_GOOGLE_CLIENT_ID as string | undefined)?.trim()
const PROXY_URL = (import.meta.env?.VITE_STOCK_PROXY_URL as string | undefined)?.replace(/\/$/, '')

export interface AuthUser {
  email: string
  name: string | null
  picture: string | null
}

export interface SyncResult {
  user: AuthUser
  favorites: string[]
}

export const isAuthConfigured = Boolean(GOOGLE_CLIENT_ID && PROXY_URL)

interface GoogleCredentialResponse {
  credential?: string
}

interface GoogleAccountsId {
  initialize: (options: {
    client_id: string
    callback: (response: GoogleCredentialResponse) => void
  }) => void
  renderButton: (
    element: HTMLElement,
    options: { type?: string; theme?: string; size?: string; text?: string; shape?: string; locale?: string }
  ) => void
  disableAutoSelect: () => void
}

declare global {
  interface Window {
    google?: { accounts: { id: GoogleAccountsId } }
  }
}

let gisScriptPromise: Promise<boolean> | null = null

function loadGoogleIdentityServices(): Promise<boolean> {
  if (!isAuthConfigured) return Promise.resolve(false)
  if (window.google?.accounts?.id) return Promise.resolve(true)
  if (gisScriptPromise) return gisScriptPromise

  gisScriptPromise = new Promise((resolve) => {
    const script = document.createElement('script')
    script.src = 'https://accounts.google.com/gsi/client'
    script.async = true
    script.defer = true
    script.onload = () => resolve(Boolean(window.google?.accounts?.id))
    script.onerror = () => {
      gisScriptPromise = null
      resolve(false)
    }
    document.head.appendChild(script)
  })
  return gisScriptPromise
}

/**
 * Renders the Google sign-in button into `element`. Calls `onCredential`
 * with the ID token after a successful sign-in. No-op when unconfigured.
 */
export async function renderGoogleSignInButton(
  element: HTMLElement,
  onCredential: (idToken: string) => void,
  locale?: string,
  isCancelled?: () => boolean
): Promise<void> {
  if (!isAuthConfigured || !GOOGLE_CLIENT_ID) return
  const loaded = await loadGoogleIdentityServices()
  if (!loaded || !window.google || isCancelled?.()) return

  window.google.accounts.id.initialize({
    client_id: GOOGLE_CLIENT_ID,
    callback: (response) => {
      if (response.credential) onCredential(response.credential)
    },
  })
  element.innerHTML = ''
  window.google.accounts.id.renderButton(element, {
    type: 'standard',
    theme: 'filled_black',
    size: 'medium',
    text: 'signin_with',
    shape: 'pill',
    ...(locale ? { locale } : {}),
  })
}

export function disableGoogleAutoSelect(): void {
  try {
    window.google?.accounts.id.disableAutoSelect()
  } catch {
    // GIS not loaded — nothing to disable.
  }
}

export class AuthError extends Error {
  status: number
  constructor(status: number) {
    super(`auth request failed: ${status}`)
    this.status = status
  }
}

/**
 * Syncs favorites with the account. With replace=false the server unions
 * its list with `favorites` (used right after login); with replace=true the
 * sent list becomes the server list exactly (used after each toggle).
 * Returns null when unconfigured; throws AuthError on HTTP failure
 * (401 = token expired/invalid).
 */
export async function syncFavorites(
  idToken: string,
  favorites: string[],
  lang: string,
  replace: boolean
): Promise<SyncResult | null> {
  if (!isAuthConfigured || !PROXY_URL) return null
  const res = await fetch(`${PROXY_URL}/?auth=sync`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ idToken, favorites, lang, replace }),
    signal: AbortSignal.timeout(8000),
  })
  if (!res.ok) throw new AuthError(res.status)
  const data = (await res.json()) as {
    configured?: boolean
    user?: AuthUser
    favorites?: string[]
  }
  if (!data.configured || !data.user || !Array.isArray(data.favorites)) return null
  return { user: data.user, favorites: data.favorites }
}

/** Deletes the account and its stored favorites from the server. */
export async function deleteAccount(idToken: string): Promise<boolean> {
  if (!isAuthConfigured || !PROXY_URL) return false
  const res = await fetch(`${PROXY_URL}/?auth=delete`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ idToken }),
    signal: AbortSignal.timeout(8000),
  })
  if (!res.ok) throw new AuthError(res.status)
  const data = (await res.json()) as { configured?: boolean; deleted?: boolean }
  return Boolean(data.configured && data.deleted)
}
