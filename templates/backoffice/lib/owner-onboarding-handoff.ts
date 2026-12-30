/**
 * Copyright (c) 2026 Eggy
 * @author Muhammad Rendra <https://github.com/mnrendra>
 * @license MIT
 */
export const OWNER_SETUP_SESSION_STORAGE_KEY = 'eggy_bo_owner_setup_v1'
export const MAX_OWNER_SETUP_TTL_MS = 30 * 60 * 1000

const ephemeralOnboardingSecrets = new Map<string, string>()

function generateHandoffId(now: number): string {
  if (typeof globalThis.crypto?.randomUUID === 'function') {
    return globalThis.crypto.randomUUID()
  }
  return `bo_${now}`
}

function encodeTabScopedOnboardingSecret(handoffId: string, secret: string): string {
  const keyBytes = new TextEncoder().encode(`eggy_bo_setup:${handoffId}`)
  const plainBytes = new TextEncoder().encode(secret)
  const masked = new Uint8Array(plainBytes.length)
  for (let i = 0; i < plainBytes.length; i += 1) masked[i] = plainBytes[i]! ^ keyBytes[i % keyBytes.length]!
  let binary = ''
  for (const byte of masked) binary += String.fromCharCode(byte)
  return typeof globalThis.btoa === 'function' ? globalThis.btoa(binary) : Buffer.from(masked).toString('base64')
}

function decodeTabScopedOnboardingSecret(handoffId: string, encoded: string): string {
  try {
    const rawBytes =
      typeof globalThis.atob === 'function'
        ? Uint8Array.from(globalThis.atob(encoded), (c) => c.charCodeAt(0))
        : new Uint8Array(Buffer.from(encoded, 'base64'))
    const keyBytes = new TextEncoder().encode(`eggy_bo_setup:${handoffId}`)
    const out = new Uint8Array(rawBytes.length)
    for (let i = 0; i < rawBytes.length; i += 1) out[i] = rawBytes[i]! ^ keyBytes[i % keyBytes.length]!
    return new TextDecoder().decode(out)
  } catch {
    return ''
  }
}

export interface OwnerOnboardingSetupPayload {
  email: string
  tempPassword: string
  fromHash: boolean
}

export function parseOwnerSetupLocationHash(
  rawHash: string
): { email: string; tempPassword: string } | null {
  const clean = String(rawHash ?? '').trim().replace(/^#/, '')
  if (!clean) return null
  const params = new URLSearchParams(clean)
  if (params.get('bo_setup') !== '1') return null
  const email = (params.get('email') ?? '').trim()
  const tempPassword = (params.get('pw') ?? '').trim()
  if (email.length < 3 || email.length > 254 || !email.includes('@')) return null
  if (tempPassword.length < 8 || tempPassword.length > 128) return null
  return { email, tempPassword }
}

export function consumeOwnerSetupFromWindow(): OwnerOnboardingSetupPayload | null {
  if (typeof window === 'undefined') return null
  const now = Date.now()
  const parsedFromHash = parseOwnerSetupLocationHash(window.location.hash)
  if (parsedFromHash) {
    try {
      window.history.replaceState(
        null,
        '',
        `${window.location.pathname}${window.location.search}`
      )
    } catch {
      // Ignore restricted history state environments
    }
    const handoffId = generateHandoffId(now)
    ephemeralOnboardingSecrets.set(handoffId, parsedFromHash.tempPassword)
    const handoffSecret = encodeTabScopedOnboardingSecret(handoffId, parsedFromHash.tempPassword)
    try {
      window.sessionStorage.setItem(
        OWNER_SETUP_SESSION_STORAGE_KEY,
        JSON.stringify({
          email: parsedFromHash.email,
          handoffId,
          handoffSecret,
          capturedAt: now,
        })
      )
    } catch {
      // Ignore storage quota / privacy mode errors
    }
    return {
      email: parsedFromHash.email,
      tempPassword: parsedFromHash.tempPassword,
      fromHash: true,
    }
  }

  try {
    const raw = window.sessionStorage.getItem(OWNER_SETUP_SESSION_STORAGE_KEY)
    if (!raw) return null
    const parsed = JSON.parse(raw) as {
      email?: unknown
      handoffId?: unknown
      handoffSecret?: unknown
      capturedAt?: unknown
    }
    const email = typeof parsed.email === 'string' ? parsed.email.trim() : ''
    const handoffId = typeof parsed.handoffId === 'string' ? parsed.handoffId.trim() : ''
    const handoffSecret = typeof parsed.handoffSecret === 'string' ? parsed.handoffSecret.trim() : ''
    const tempPassword = handoffId
      ? ephemeralOnboardingSecrets.get(handoffId) ||
        (handoffSecret ? decodeTabScopedOnboardingSecret(handoffId, handoffSecret) : '')
      : ''
    const capturedAt = typeof parsed.capturedAt === 'number' ? parsed.capturedAt : 0
    if (
      !email ||
      !email.includes('@') ||
      tempPassword.length < 8 ||
      now - capturedAt > MAX_OWNER_SETUP_TTL_MS
    ) {
      if (handoffId) ephemeralOnboardingSecrets.delete(handoffId)
      window.sessionStorage.removeItem(OWNER_SETUP_SESSION_STORAGE_KEY)
      return null
    }
    return { email, tempPassword, fromHash: false }
  } catch {
    return null
  }
}

export function clearOwnerSetupHandoff(): void {
  ephemeralOnboardingSecrets.clear()
  if (typeof window === 'undefined') return
  try {
    window.sessionStorage.removeItem(OWNER_SETUP_SESSION_STORAGE_KEY)
  } catch {
    // Ignore storage cleanup errors
  }
}

export async function copyTextToClipboard(text: string): Promise<boolean> {
  if (typeof navigator !== 'undefined' && navigator.clipboard?.writeText) {
    try {
      await navigator.clipboard.writeText(text)
      return true
    } catch {
      // Fall through to legacy selection fallback
    }
  }
  if (typeof document === 'undefined') return false
  try {
    const el = document.createElement('textarea')
    el.value = text
    el.setAttribute('readonly', '')
    el.style.position = 'fixed'
    el.style.opacity = '0'
    el.style.pointerEvents = 'none'
    document.body.appendChild(el)
    el.select()
    const copied = document.execCommand('copy')
    document.body.removeChild(el)
    return copied
  } catch {
    return false
  }
}
