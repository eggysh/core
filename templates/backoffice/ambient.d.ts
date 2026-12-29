/**
 * Copyright (c) 2026 Eggy
 * @author Muhammad Rendra <https://github.com/mnrendra>
 * @license MIT
 */
declare module 'server-only' {}
declare module '*.css' {}

declare module 'react' {
  export interface Context<T> {
    Provider: (props: { value: T; children?: any }) => any
    _currentValue?: T
  }
  export const useState: <T>(init: T | (() => T)) => [T, (next: T | ((prev: T) => T)) => void]
  export const useEffect: (fn: () => void | (() => void), deps?: readonly unknown[]) => void
  export const useMemo: <T>(fn: () => T, deps: readonly unknown[]) => T
  export const useId: () => string
  export const useContext: <T>(ctx: Context<T>) => T
  export const createContext: <T>(defaultValue: T) => Context<T>
  export const useDeferredValue: <T>(value: T) => T
  export const useSyncExternalStore: <T>(sub: any, getSnap: () => T, getServer?: () => T) => T
  export const startTransition: (cb: () => void) => void
  export const cache: <T extends (...args: any[]) => any>(fn: T) => T
  export type ReactNode = any
  export type ComponentType<P = any> = (props: P) => any
  export type FormEvent<T = any> = { preventDefault(): void; currentTarget: T }
  export type ChangeEvent<T = any> = { target: T & { value: string; checked: boolean } }
  export type MouseEvent<T = any> = { preventDefault(): void; currentTarget: T }
  export type SVGProps<T = any> = Record<string, any>
  export type ComponentProps<T = any> = Record<string, any>
}

declare namespace React {
  export type ReactNode = any
  export type ComponentType<P = any> = (props: P) => any
  export type FormEvent<T = any> = { preventDefault(): void; currentTarget: T }
  export type ChangeEvent<T = any> = { target: T & { value: string; checked: boolean } }
  export type MouseEvent<T = any> = { preventDefault(): void; currentTarget: T }
  export type SVGProps<T = any> = Record<string, any>
  export type ComponentProps<T = any> = Record<string, any>
}

declare namespace JSX {
  interface IntrinsicElements {
    [elemName: string]: any
  }
}

declare module 'react/jsx-runtime' {
  export const jsx: any
  export const jsxs: any
  export const Fragment: any
}

declare module 'next' {
  export type Metadata = Record<string, any>
  export type Viewport = Record<string, any>
  export type NextConfig = Record<string, any>
  export namespace MetadataRoute {
    export type Manifest = Record<string, any>
    export type Robots = Record<string, any>
    export type Sitemap = Array<Record<string, any>>
  }
}

declare module 'next/link' {
  const Link: (props: Record<string, any>) => any
  export default Link
}

declare module 'next/navigation' {
  export const redirect: (url: string) => never
  export const useRouter: () => { push(u: string): void; replace(u: string): void; refresh(): void }
  export const usePathname: () => string
  export const useSearchParams: () => URLSearchParams
}

declare module 'next/headers' {
  export const cookies: () => Promise<{
    get(name: string): { value: string } | undefined
    set(name: string, value: string, opts?: Record<string, any>): void
    delete(name: string): void
  }>
  export const headers: () => Promise<Headers>
}

declare module 'next/server' {
  export type NextURL = URL & { clone(): NextURL }
  export type NextRequest = Request & {
    nextUrl: NextURL
    cookies: { get(n: string): { value: string } | undefined }
  }
  export class NextResponse extends Response {
    cookies: {
      set(name: string, value: string, opts?: Record<string, any>): void
      delete(name: string): void
    }
    static json(body: unknown, init?: ResponseInit): NextResponse
    static next(init?: ResponseInit): NextResponse
    static redirect(url: string | URL, status?: number): NextResponse
    static rewrite(url: string | URL, init?: ResponseInit): NextResponse
  }
}

declare module 'next/font/google' {
  export const Outfit: (opts?: Record<string, any>) => { className: string; variable: string }
  export const JetBrains_Mono: (opts?: Record<string, any>) => { className: string; variable: string }
}

declare module 'lucide-react' {
  const Icon: (props: Record<string, any>) => any
  export const AlertTriangle: typeof Icon
  export const ArrowRight: typeof Icon
  export const ArrowUpRight: typeof Icon
  export const Bell: typeof Icon
  export const Building2: typeof Icon
  export const Check: typeof Icon
  export const CheckCheck: typeof Icon
  export const CheckCircle2: typeof Icon
  export const Cookie: typeof Icon
  export const Copy: typeof Icon
  export const Download: typeof Icon
  export const ExternalLink: typeof Icon
  export const Fingerprint: typeof Icon
  export const KeyRound: typeof Icon
  export const LayoutDashboard: typeof Icon
  export const LifeBuoy: typeof Icon
  export const Lock: typeof Icon
  export const LogOut: typeof Icon
  export const Mail: typeof Icon
  export const Megaphone: typeof Icon
  export const MessageSquareHeart: typeof Icon
  export const Moon: typeof Icon
  export const PanelRight: typeof Icon
  export const PanelRightClose: typeof Icon
  export const Radio: typeof Icon
  export const RefreshCw: typeof Icon
  export const ScrollText: typeof Icon
  export const Search: typeof Icon
  export const Send: typeof Icon
  export const Shield: typeof Icon
  export const ShieldAlert: typeof Icon
  export const ShieldCheck: typeof Icon
  export const Smartphone: typeof Icon
  export const Sparkles: typeof Icon
  export const Sun: typeof Icon
  export const UserCheck: typeof Icon
  export const UserCircle: typeof Icon
  export const Users: typeof Icon
}

declare module '@/lib/vpn-access' {
  export interface BackofficeVpnEvaluation {
    allowed: boolean
    reason: string
    clientIp: string | null
    maskedClientIp?: string | null
  }
  export function extractTrustedBackofficeClientIp(
    headers: Headers | Record<string, string | string[] | undefined>
  ): string | null
  export function maskBackofficeClientIp(ip: string | null | undefined): string
  export function evaluateBackofficeVpnAccess(
    request: { url?: string; headers: Headers | Record<string, string | string[] | undefined> },
    env?: Record<string, string | undefined>
  ): BackofficeVpnEvaluation
  export function evaluateBackofficeVpnAccessAsync(
    request: { url?: string; headers: Headers | Record<string, string | string[] | undefined> },
    env?: Record<string, string | undefined>,
    options?: Record<string, unknown>
  ): Promise<BackofficeVpnEvaluation>
}

declare module '@workspace/core' {
  export function generateNumericOtpCode(digits?: number): string
  export function generateRecoveryCodes(count?: number): string[]
  export function generateTotpSecretHex(byteLength?: number): string
  export function hashPasswordScrypt(password: string): string
  export function hashRecoveryCode(code: string, secret?: string): string
  export function isSameOriginRequest(
    request: Request,
    env?: Record<string, string | undefined> | string
  ): boolean
  export function signHmacSessionToken(
    subject: string,
    secret: string,
    expiresAtMs?: number
  ): string
  export function verifyHmacSessionToken(
    token: string | undefined | null,
    secret?: string
  ): string | null
  export function verifyPasswordScrypt(password: string, digest: string): boolean
  export function verifyTotpCode(params: {
    secret: string
    code: string
    lastUsedStep?: number | null
    windowSteps?: number
    nowMs?: number
  }): { valid: boolean; matchedStep: number | null }
  export function buildLiveOAuthPkceRedirect(params: Record<string, any>): {
    authorizationUrl: string
    signedCookiePayload: string
    state?: string
  } | null
  export function decryptJsonEnvelope<T = Record<string, any>>(
    envelope: string,
    masterKey?: string,
    aad?: string
  ): T | null
}

declare module '@workspace/ui/lib/utils' {
  export function cn(...inputs: any[]): string
}

declare module '@workspace/ui/lib/toast' {
  export const toast: {
    success(msg: string): void
    error(msg: string): void
    info(msg: string): void
  }
}

declare module '@workspace/ui/components/*' {
  const AnyUi: any
  export const Alert: AnyUi
  export const AlertDescription: AnyUi
  export const AlertTitle: AnyUi
  export const Avatar: AnyUi
  export const AvatarFallback: AnyUi
  export const Badge: AnyUi
  export const Breadcrumb: AnyUi
  export const BreadcrumbItem: AnyUi
  export const BreadcrumbList: AnyUi
  export const BreadcrumbPage: AnyUi
  export const Button: AnyUi
  export const Card: AnyUi
  export const CardAction: AnyUi
  export const CardContent: AnyUi
  export const CardDescription: AnyUi
  export const CardFooter: AnyUi
  export const CardHeader: AnyUi
  export const CardTitle: AnyUi
  export const Dialog: AnyUi
  export const DialogContent: AnyUi
  export const DialogDescription: AnyUi
  export const DialogFooter: AnyUi
  export const DialogHeader: AnyUi
  export const DialogTitle: AnyUi
  export const Input: AnyUi
  export const Label: AnyUi
  export const ScrollArea: AnyUi
  export const Select: AnyUi
  export const SelectBox: AnyUi
  export const SelectContent: AnyUi
  export const SelectItem: AnyUi
  export const SelectTrigger: AnyUi
  export const SelectValue: AnyUi
  export const Separator: AnyUi
  export const Sheet: AnyUi
  export const SheetContent: AnyUi
  export const SheetDescription: AnyUi
  export const SheetHeader: AnyUi
  export const SheetTitle: AnyUi
  export const Sidebar: AnyUi
  export const SidebarContent: AnyUi
  export const SidebarFooter: AnyUi
  export const SidebarGroup: AnyUi
  export const SidebarGroupContent: AnyUi
  export const SidebarGroupLabel: AnyUi
  export const SidebarHeader: AnyUi
  export const SidebarInset: AnyUi
  export const SidebarMenu: AnyUi
  export const SidebarMenuButton: AnyUi
  export const SidebarMenuItem: AnyUi
  export const SidebarProvider: AnyUi
  export const SidebarRail: AnyUi
  export const SidebarTrigger: AnyUi
  export const useSidebar: AnyUi
  export const Skeleton: AnyUi
  export const Switch: AnyUi
  export const Table: AnyUi
  export const TableBody: AnyUi
  export const TableCell: AnyUi
  export const TableHead: AnyUi
  export const TableHeader: AnyUi
  export const TableRow: AnyUi
  export const Tabs: AnyUi
  export const TabsContent: AnyUi
  export const TabsList: AnyUi
  export const TabsTrigger: AnyUi
  export const Textarea: AnyUi
  export const TooltipProvider: AnyUi
}
