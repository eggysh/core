/**
 * Copyright (c) 2026 Eggy
 * @author Muhammad Rendra <https://github.com/mnrendra>
 * @license MIT
 */
/**
 * Browser-safe types & constants for Eggy Unified Notifications
 * (Web Dashboard Right Sidebar, W3C Web Push, Ably/Pusher Realtime, & Eggy Desktop v0.2.0).
 *
 * Keep free of `node:*` imports so both Next.js client components and server packages share one contract.
 */

import {
  NOTIFICATION_CATEGORIES,
  NOTIFICATION_REALTIME_PROVIDERS,
  NOTIFICATION_SEVERITIES,
  type NotificationCategory,
  type NotificationRealtimeProvider,
  type NotificationSeverity,
} from './enums/index.ts'

export {
  NOTIFICATION_CATEGORIES,
  NOTIFICATION_REALTIME_PROVIDERS,
  NOTIFICATION_SEVERITIES,
  type NotificationCategory,
  type NotificationRealtimeProvider,
  type NotificationSeverity,
}

export interface EggyNotificationItem {
  id: string
  userId: string
  category: NotificationCategory
  severity: NotificationSeverity
  eventType: string
  title: string
  body: string
  actionUrl: string | null
  actionLabel: string | null
  repository: string | null
  metadata: Record<string, string | number | boolean | null>
  readAt: string | null
  archivedAt: string | null
  createdAt: string
  cursor: string
}

export interface UserNotificationPreferences {
  inAppEnabled: boolean
  webPushEnabled: boolean
  desktopToastEnabled: boolean
  soundEnabled: boolean
  mutedCategories: NotificationCategory[]
}

export interface NotificationRealtimeConnectionInfo {
  activeProvider: NotificationRealtimeProvider
  ablyConfigured: boolean
  pusherConfigured: boolean
  pusherKey: string | null
  pusherCluster: string | null
  channelName: string
  webPushConfigured: boolean
  vapidPublicKey: string | null
  pushSubscribed: boolean
}

export interface NotificationsListResponse {
  notifications: EggyNotificationItem[]
  unreadCount: number
  unreadByCategory: Record<NotificationCategory, number>
  latestCursor: string | null
  preferences: UserNotificationPreferences
  realtime: NotificationRealtimeConnectionInfo
}

export interface RealtimeAuthTokenResponse {
  ok: true
  provider: 'ably' | 'pusher' | 'none'
  channelName: string
  /** Short-lived subscribe-only Ably HS256 JWT usable directly with Ably SSE EventSource */
  ablyJwt?: string
  /** Official Ably HMAC-SHA256 TokenRequest for Ably SDK & Eggy Desktop v0.2.0 */
  ablyTokenRequest?: {
    keyName: string
    ttl: number
    timestamp: number
    capability: string
    clientId: string
    nonce: string
    mac: string
  }
  /** Official Pusher Channels private-channel HMAC signature (`<key>:<hmac_hex>`) */
  auth?: string
  pusherKey?: string
  pusherCluster?: string
  expiresInSeconds?: number
}

export const DEFAULT_USER_NOTIFICATION_PREFERENCES: UserNotificationPreferences = {
  inAppEnabled: true,
  webPushEnabled: false,
  desktopToastEnabled: true,
  soundEnabled: false,
  mutedCategories: [],
}

export const OFFICIAL_NOTIFICATION_PROVIDER_URLS = {
  ably: 'https://ably.com/accounts/any/apps/any/app_keys',
  pusher: 'https://dashboard.pusher.com/channels',
} as const
