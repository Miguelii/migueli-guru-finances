import type { BankPurpose } from '@/types/BankConnection'

export const GET_BANK_CONNECTION_CACHE_KEY = 'getBankConnection'

export const GET_BANK_CONNECTION_REVALIDATE_TIME = 14400 // 4h

/**
 * Builds the per-user cache tag for the bank connection, so a user's (re)connection
 * only invalidates their own cached entry (the bare cache key stays as a global tag
 * for the sync cron, which updates every user).
 *
 * @param userId - Owner of the cached bank connection
 * @param purpose - Which of the user's connections the entry holds
 */
export const getBankConnectionCacheTag = (userId: string, purpose: BankPurpose) =>
    `${GET_BANK_CONNECTION_CACHE_KEY}:${userId}:${purpose}`

export const ENABLE_BANKING_API_URL = 'https://api.enablebanking.com'

export const ENABLE_BANKING_JWT_TTL_SECONDS = 3600 // API maximum

// Some banks reject consents longer than 90 days (422), keep one day of margin
export const BANK_CONSENT_DAYS = 89

// Most current first: interim available, closing available, interim booked, closing booked, expected
export const BALANCE_TYPE_PRIORITY = ['ITAV', 'CLAV', 'ITBD', 'CLBD', 'XPCD'] as const

// First sync of the checking account asks for this much history (the bank may return less)
export const TRANSACTIONS_HISTORY_DAYS = 730

// Later syncs re-read this many days before the latest stored movement, so late bookings are not missed
// Without the user present (cron) banks usually refuse history older than 90 days, so a first
// sync that has to be retried by the cron asks for less
export const TRANSACTIONS_UNATTENDED_HISTORY_DAYS = 89

export const TRANSACTIONS_SYNC_OVERLAP_DAYS = 7

// Safety stop for the continuation_key loop
export const MAX_TRANSACTION_PAGES = 50

// Columns read for the UI (never session_id / pending_state)
export const BANK_CONNECTION_PUBLIC_COLUMNS =
    'account_uid, balance, currency, balance_updated_at, consent_valid_until, last_sync_status'
