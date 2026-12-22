import { unstable_cache } from 'next/cache'
import { DBTables } from '@/_bff/common/db/types'
import type { SbClient } from '@/_bff/common/db/types'
import type { NewTransactionRow } from '@/_bff/modules/bank/helpers/map-transaction.helper'
import { type BankConnection, type BankPurpose, BankSyncStatus } from '@/types/BankConnection'
import {
    BANK_CONNECTION_PUBLIC_COLUMNS,
    GET_BANK_CONNECTION_CACHE_KEY,
    GET_BANK_CONNECTION_REVALIDATE_TIME,
    getBankConnectionCacheTag,
} from '@/_bff/modules/bank/bank.constants'

type PublicBankConnection = Pick<
    BankConnection,
    | 'account_uid'
    | 'balance'
    | 'currency'
    | 'balance_updated_at'
    | 'consent_valid_until'
    | 'last_sync_status'
>

export type ActiveBankConnection = Pick<
    BankConnection,
    'id' | 'user_id' | 'purpose' | 'account_uid' | 'consent_valid_until'
>

const ACTIVE_CONNECTION_COLUMNS = 'id, user_id, purpose, account_uid, consent_valid_until'

/**
 * Creates a cached function that fetches the user's bank connection (UI columns only).
 *
 * @param supabaseClient
 * @param userId - Scopes the query (`user_id` filter) and the cache key
 * @param purpose - Which of the user's connections to read
 */
export const getBankConnectionByUserIdFn = (
    supabaseClient: SbClient,
    userId: string,
    purpose: BankPurpose
) =>
    unstable_cache(
        async () => {
            const { data, error } = await supabaseClient
                .from(DBTables.BANK_CONNECTIONS)
                .select(BANK_CONNECTION_PUBLIC_COLUMNS)
                .eq('user_id', userId)
                .eq('purpose', purpose)
                .maybeSingle()

            if (error) throw error

            // SAFETY: the selected columns are exactly PublicBankConnection's fields.
            return data as PublicBankConnection | null
        },
        [GET_BANK_CONNECTION_CACHE_KEY, userId, purpose],
        {
            revalidate: GET_BANK_CONNECTION_REVALIDATE_TIME,
            tags: [GET_BANK_CONNECTION_CACHE_KEY, getBankConnectionCacheTag(userId, purpose)],
        }
    )

/**
 * Creates the user's connection row for the purpose if missing and stores the OAuth `state` of
 * a new authorization attempt. Existing session/balance columns are left untouched.
 *
 * @param supabaseClient - Service-role client
 * @param userId - Owner of the row
 * @param props - Purpose, bank identification and the generated `state`
 */
export function upsertPendingState(
    supabaseClient: SbClient,
    userId: string,
    props: { purpose: BankPurpose; aspspName: string; aspspCountry: string; pendingState: string }
) {
    return supabaseClient.from(DBTables.BANK_CONNECTIONS).upsert(
        {
            user_id: userId,
            purpose: props.purpose,
            aspsp_name: props.aspspName,
            aspsp_country: props.aspspCountry,
            pending_state: props.pendingState,
        },
        { onConflict: 'user_id,purpose' }
    )
}

/**
 * Finds the user's connection awaiting the given OAuth `state` (CSRF check of the callback).
 *
 * @param supabaseClient - Service-role client
 * @param userId - Owner of the row
 * @param state - `state` echoed back by Enable Banking
 */
export function findConnectionByPendingState(
    supabaseClient: SbClient,
    userId: string,
    state: string
) {
    return supabaseClient
        .from(DBTables.BANK_CONNECTIONS)
        .select(ACTIVE_CONNECTION_COLUMNS)
        .eq('user_id', userId)
        .eq('pending_state', state)
        .maybeSingle<ActiveBankConnection>()
}

export function saveBankSession(
    supabaseClient: SbClient,
    id: string,
    props: { sessionId: string; accountUid: string; consentValidUntil: string }
) {
    return supabaseClient
        .from(DBTables.BANK_CONNECTIONS)
        .update({
            session_id: props.sessionId,
            account_uid: props.accountUid,
            consent_valid_until: props.consentValidUntil,
            pending_state: null,
        })
        .eq('id', id)
}

export function selectActiveConnections(supabaseClient: SbClient, purpose: BankPurpose) {
    return supabaseClient
        .from(DBTables.BANK_CONNECTIONS)
        .select(ACTIVE_CONNECTION_COLUMNS)
        .eq('purpose', purpose)
        .not('session_id', 'is', null)
        .not('account_uid', 'is', null)
        .overrideTypes<ActiveBankConnection[]>()
}

export type UserBankConnection = ActiveBankConnection & Pick<BankConnection, 'last_sync_status'>

export function selectUserConnection(
    supabaseClient: Pick<SbClient, 'from'>,
    userId: string,
    purpose: BankPurpose
) {
    return supabaseClient
        .from(DBTables.BANK_CONNECTIONS)
        .select(`${ACTIVE_CONNECTION_COLUMNS}, last_sync_status`)
        .eq('user_id', userId)
        .eq('purpose', purpose)
        .not('account_uid', 'is', null)
        .maybeSingle()
        .overrideTypes<UserBankConnection>()
}

export function updateConnectionBalance(
    supabaseClient: SbClient,
    id: string,
    props: { balance: number; currency: string }
) {
    return supabaseClient
        .from(DBTables.BANK_CONNECTIONS)
        .update({
            balance: props.balance,
            currency: props.currency,
            balance_updated_at: new Date().toISOString(),
            last_sync_status: BankSyncStatus.Ok,
        })
        .eq('id', id)
}

export function updateConnectionStatus(
    supabaseClient: SbClient,
    id: string,
    status: BankSyncStatus
) {
    return supabaseClient
        .from(DBTables.BANK_CONNECTIONS)
        .update({ last_sync_status: status })
        .eq('id', id)
}

export function selectLatestBookingDate(supabaseClient: SbClient, connectionId: string) {
    return supabaseClient
        .from(DBTables.BANK_TRANSACTIONS)
        .select('booking_date')
        .eq('connection_id', connectionId)
        .order('booking_date', { ascending: false })
        .limit(1)
        .maybeSingle<{ booking_date: string }>()
}

export function selectUserRules(supabaseClient: SbClient, userId: string) {
    return supabaseClient
        .from(DBTables.CATEGORY_RULES)
        .select('pattern, category_id')
        .eq('user_id', userId)
        .overrideTypes<{ pattern: string; category_id: string }[]>()
}

/**
 * Inserts synced movements, skipping the ones already stored: a re-synced movement must never
 * overwrite the category the user chose.
 *
 * @param supabaseClient - Service-role client
 * @param rows - Movements to store
 */
export function insertTransactions(
    supabaseClient: Pick<SbClient, 'from'>,
    rows: NewTransactionRow[]
) {
    return supabaseClient
        .from(DBTables.BANK_TRANSACTIONS)
        .upsert(rows, { onConflict: 'connection_id,external_id', ignoreDuplicates: true })
}

export function markTransactionsSynced(supabaseClient: SbClient, connectionId: string) {
    return supabaseClient
        .from(DBTables.BANK_CONNECTIONS)
        .update({ transactions_synced_at: new Date().toISOString() })
        .eq('id', connectionId)
}
