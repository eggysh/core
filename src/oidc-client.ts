/**
 * Client-side GitHub Actions OIDC exchange & installation token revocation helpers
 * (migrated and consolidated from `eggy-token-setup`).
 */

export const DEFAULT_EGGY_APP_URL = 'https://eggy.sh'
export const DEFAULT_API_URL = 'https://api.eggy.sh'
export const DEFAULT_GITHUB_APP_SLUG = 'eggysh'
export const OIDC_CLIENT_USER_AGENT = 'eggy-app-oidc-client/1'

const LOOPBACK_HOSTS = new Set(['localhost', '127.0.0.1', '[::1]'])
const TOKEN_REGEX = /^[\x21-\x7e]{20,4096}$/
const REPO_NAME_REGEX = /^[A-Za-z0-9_.-]+\/[A-Za-z0-9_.-]+$/
const JWT_SHAPE_REGEX = /^[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+$/

export class OidcClientError extends Error {
  constructor(message: string) {
    super(message)
    this.name = 'OidcClientError'
  }
}

export interface MintedInstallationToken {
  token: string
  expiresAt: string
  repository: string
}

export function isValidInstallationToken(value: unknown): value is string {
  return typeof value === 'string' && TOKEN_REGEX.test(value)
}

const REBIND_WILDCARD_DOMAIN_RE = /\.(?:nip|sslip|xip|localtest|lvh)\.me$|\.(?:nip|sslip|xip)\.io$/i

function isDisallowedNonLoopbackHost(rawHost: string): boolean {
  let host = rawHost.toLowerCase().replace(/^\[|\]$/g, '')
  while (host.endsWith('.')) host = host.slice(0, -1)
  if (!host || host.endsWith('.internal') || host.endsWith('.local') || REBIND_WILDCARD_DOMAIN_RE.test(host)) {
    return true
  }
  const ipv4Match = /^(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})$/.exec(host)
  if (ipv4Match) {
    const a = Number(ipv4Match[1])
    const b = Number(ipv4Match[2])
    return (
      a === 0 ||
      a === 10 ||
      a === 127 ||
      (a === 100 && b >= 64 && b <= 127) ||
      (a === 169 && b === 254) ||
      (a === 172 && b >= 16 && b <= 31) ||
      (a === 192 && b === 168) ||
      a >= 224
    )
  }
  if (host.includes(':')) {
    const mapped = /^::ffff:([0-9a-f]{1,4}):([0-9a-f]{1,4})$/.exec(host)
    if (mapped) {
      const high = parseInt(mapped[1]!, 16)
      const low = parseInt(mapped[2]!, 16)
      return isDisallowedNonLoopbackHost([high >> 8, high & 0xff, low >> 8, low & 0xff].join('.'))
    }
    if (host === '::' || host === '::1') {
      return true
    }
    const firstHextetRaw = host.slice(0, host.indexOf(':'))
    if (/^[0-9a-f]{1,4}$/.test(firstHextetRaw)) {
      const firstHextet = parseInt(firstHextetRaw, 16)
      // Reject full IPv6 ULA (fc00::/7), link-local (fe80::/10 -> 0xfe80..0xfebf),
      // deprecated site-local (fec0::/10 -> 0xfec0..0xfeff), and multicast (ff00::/8).
      if (
        (firstHextet & 0xfe00) === 0xfc00 ||
        (firstHextet & 0xffc0) === 0xfe80 ||
        (firstHextet & 0xffc0) === 0xfec0 ||
        (firstHextet & 0xff00) === 0xff00
      ) {
        return true
      }
    }
    return false
  }
  return false
}

export function normalizeBrokerUrl(raw: string): string {
  let url: URL
  try {
    url = new URL(String(raw).trim())
  } catch {
    throw new OidcClientError('Invalid broker-url.')
  }

  if (url.username || url.password) {
    throw new OidcClientError('broker-url must not contain credentials.')
  }
  if (url.search || url.hash || (url.pathname && url.pathname !== '/')) {
    throw new OidcClientError('broker-url must be an origin only (no path, query, or fragment).')
  }

  const isLoopback = LOOPBACK_HOSTS.has(url.hostname)
  if (url.protocol !== 'https:' && !(url.protocol === 'http:' && isLoopback)) {
    throw new OidcClientError('broker-url must use HTTPS.')
  }
  if (!isLoopback && isDisallowedNonLoopbackHost(url.hostname)) {
    throw new OidcClientError('broker-url points to a disallowed private or rebinding host.')
  }

  return url.origin
}

export function normalizeGitHubApiUrl(raw: string, label = 'GITHUB_API_URL'): string {
  let url: URL
  try {
    url = new URL(String(raw ?? '').trim())
  } catch {
    throw new OidcClientError(`${label} is not a valid URL.`)
  }
  if (url.username || url.password) {
    throw new OidcClientError(`${label} must not contain credentials.`)
  }
  if (url.search || url.hash) {
    throw new OidcClientError(`${label} must not contain query or fragment parameters.`)
  }
  const isLoopback = LOOPBACK_HOSTS.has(url.hostname)
  if (url.protocol !== 'https:' && !(url.protocol === 'http:' && isLoopback)) {
    throw new OidcClientError(`${label} must use HTTPS.`)
  }
  if (!isLoopback && isDisallowedNonLoopbackHost(url.hostname)) {
    throw new OidcClientError(`${label} points to a disallowed private or rebinding host.`)
  }
  return url.toString().replace(/\/+$/, '')
}

export function buildOidcRequestUrl(requestUrl: string, audience: string): string {
  const cleanAudience = String(audience).trim()
  if (!cleanAudience || cleanAudience.length > 512 || /[\s\x00-\x1f\x7f]/.test(cleanAudience)) {
    throw new OidcClientError('Invalid audience input.')
  }

  let url: URL
  try {
    url = new URL(requestUrl)
  } catch {
    throw new OidcClientError('ACTIONS_ID_TOKEN_REQUEST_URL is not a valid URL.')
  }
  if (url.username || url.password) {
    throw new OidcClientError('ACTIONS_ID_TOKEN_REQUEST_URL must not contain credentials.')
  }
  const isLoopback = LOOPBACK_HOSTS.has(url.hostname)
  if (url.protocol !== 'https:' && !(url.protocol === 'http:' && isLoopback)) {
    throw new OidcClientError('ACTIONS_ID_TOKEN_REQUEST_URL must use HTTPS.')
  }
  url.searchParams.set('audience', cleanAudience)
  return url.toString()
}

export function validateBrokerResponse(
  data: unknown,
  expectedRepository: string
): MintedInstallationToken {
  if (!data || typeof data !== 'object') {
    throw new OidcClientError('Broker returned a malformed response.')
  }
  const expected = String(expectedRepository ?? '').trim()
  if (!REPO_NAME_REGEX.test(expected)) {
    throw new OidcClientError('GITHUB_REPOSITORY is missing or invalid.')
  }

  const { token, expires_at: expiresAt, repository } = data as Record<string, unknown>

  if (!isValidInstallationToken(token)) {
    throw new OidcClientError('Broker returned a malformed token.')
  }
  if (expiresAt !== undefined && expiresAt !== null && typeof expiresAt !== 'string') {
    throw new OidcClientError('Broker returned a malformed expires_at.')
  }
  if (typeof repository !== 'string' || !REPO_NAME_REGEX.test(repository)) {
    throw new OidcClientError('Broker returned a malformed repository.')
  }
  if (repository.toLowerCase() !== expected.toLowerCase()) {
    throw new OidcClientError(
      `Broker returned a token for '${repository}', expected '${expected}'.`
    )
  }

  return { token, expiresAt: expiresAt || '', repository }
}

export async function exchangeOidcForInstallationToken(options: {
  brokerUrl?: string
  audience?: string
  expectedRepository: string
  oidcRequestUrl: string
  oidcRequestToken: string
  timeoutMs?: number
}): Promise<MintedInstallationToken> {
  const brokerOrigin = normalizeBrokerUrl(options.brokerUrl || DEFAULT_API_URL)
  const audience = options.audience?.trim() || brokerOrigin
  const timeoutMs = Math.min(120_000, Math.max(1000, Math.floor(options.timeoutMs ?? 15_000)))

  const oidcRes = await fetch(buildOidcRequestUrl(options.oidcRequestUrl, audience), {
    headers: {
      Authorization: `bearer ${options.oidcRequestToken}`,
      'User-Agent': OIDC_CLIENT_USER_AGENT
    },
    redirect: 'error',
    signal: AbortSignal.timeout(timeoutMs)
  })
  if (!oidcRes.ok) {
    throw new OidcClientError(`GitHub OIDC endpoint returned HTTP ${oidcRes.status}.`)
  }

  const oidcJson = (await oidcRes.json().catch(() => ({}))) as { value?: unknown }
  const oidcJwt = typeof oidcJson.value === 'string' ? oidcJson.value : ''
  if (oidcJwt.length > 8192 || !JWT_SHAPE_REGEX.test(oidcJwt)) {
    throw new OidcClientError('GitHub OIDC endpoint returned an empty or malformed JWT.')
  }

  const brokerRes = await fetch(new URL('/token', brokerOrigin), {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${oidcJwt}`,
      Accept: 'application/json',
      'User-Agent': OIDC_CLIENT_USER_AGENT
    },
    redirect: 'error',
    signal: AbortSignal.timeout(timeoutMs)
  })

  const data = (await brokerRes.json().catch(() => ({}))) as { error?: unknown }
  if (!brokerRes.ok) {
    const reason = typeof data?.error === 'string' ? data.error : 'Unknown error'
    throw new OidcClientError(`Eggy App rejected token request (HTTP ${brokerRes.status}): ${reason}`)
  }

  return validateBrokerResponse(data, options.expectedRepository)
}

export async function revokeInstallationAccessToken(
  token: string,
  options?: { apiUrl?: string; timeoutMs?: number }
): Promise<boolean> {
  if (!isValidInstallationToken(token)) return false
  const apiBase = normalizeGitHubApiUrl(options?.apiUrl || 'https://api.github.com')
  const timeoutMs = Math.min(120_000, Math.max(1000, Math.floor(options?.timeoutMs ?? 15_000)))

  const res = await fetch(`${apiBase}/installation/token`, {
    method: 'DELETE',
    redirect: 'error',
    signal: AbortSignal.timeout(timeoutMs),
    headers: {
      Authorization: `Bearer ${token}`,
      Accept: 'application/vnd.github+json',
      'X-GitHub-Api-Version': '2022-11-28',
      'User-Agent': OIDC_CLIENT_USER_AGENT
    }
  })

  return res.status === 204 || res.status === 401
}
