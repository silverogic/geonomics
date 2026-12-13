import React, { useEffect, useRef } from 'react'
import { Trash2 } from 'lucide-react'
import type { Language } from '../types/economics'
import { translations } from '../i18n/translations'
import { isAuthConfigured, renderGoogleSignInButton, type AuthUser } from '../services/authApi'

interface GoogleLoginProps {
  lang: Language
  user: AuthUser | null
  onCredential: (idToken: string) => void
  onLogout: () => void
  onDeleteAccount: () => void
}

/**
 * Google sign-in control for favorites sync. Renders nothing when auth is
 * not configured (no VITE_GOOGLE_CLIENT_ID / VITE_STOCK_PROXY_URL), so the
 * site is unchanged until the owner sets it up.
 */
export const GoogleLogin: React.FC<GoogleLoginProps> = ({
  lang,
  user,
  onCredential,
  onLogout,
  onDeleteAccount,
}) => {
  const t = translations[lang]
  const buttonRef = useRef<HTMLDivElement>(null)
  const credentialRef = useRef(onCredential)
  useEffect(() => {
    credentialRef.current = onCredential
  }, [onCredential])

  useEffect(() => {
    if (!isAuthConfigured || user || !buttonRef.current) return
    let cancelled = false
    const element = buttonRef.current
    void renderGoogleSignInButton(
      element,
      (idToken) => {
        if (!cancelled) credentialRef.current(idToken)
      },
      lang,
      () => cancelled
    )
    return () => {
      cancelled = true
      element.innerHTML = ''
    }
  }, [user, lang])

  if (!isAuthConfigured) return null

  if (!user) {
    return (
      <div className="flex items-center gap-2 shrink-0 ml-auto">
        <span className="hidden lg:inline text-[11px] text-slate-500 whitespace-nowrap">
          {t.loginSyncHint}
        </span>
        <div ref={buttonRef} className="shrink-0 [color-scheme:light]" />
      </div>
    )
  }

  return (
    <div className="flex items-center gap-2 shrink-0 ml-auto">
      <span className="flex items-center gap-1.5 min-w-0" title={user.email}>
        {user.picture ? (
          <img
            src={user.picture}
            alt=""
            referrerPolicy="no-referrer"
            className="w-6 h-6 rounded-full border border-slate-700 shrink-0"
          />
        ) : null}
        <span className="hidden sm:inline text-xs font-bold text-slate-200 truncate max-w-[120px]">
          {user.name || user.email}
        </span>
      </span>
      <button
        type="button"
        onClick={onLogout}
        className="text-[11px] font-semibold text-slate-400 hover:text-white whitespace-nowrap cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400 rounded"
      >
        {t.logout}
      </button>
      <button
        type="button"
        aria-label={t.deleteAccount}
        title={t.deleteAccount}
        onClick={() => {
          if (window.confirm(t.deleteAccountConfirm)) onDeleteAccount()
        }}
        className="inline-flex items-center gap-1 p-1 sm:p-0 text-[11px] text-slate-600 hover:text-rose-400 whitespace-nowrap cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-rose-400 rounded"
      >
        <Trash2 className="w-3.5 h-3.5 sm:hidden" aria-hidden="true" />
        <span className="hidden sm:inline">{t.deleteAccount}</span>
      </button>
    </div>
  )
}
