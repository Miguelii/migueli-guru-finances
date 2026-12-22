import { BankSyncStatus } from '@/types/BankConnection'
import { EmergencyFundStatus } from '@/modules/emergency-fund/emergency-fund-card.constants'

// What to tell the user about the checking account connection; `null` hides the banner
export const CHECKING_STATE_MESSAGE: Record<EmergencyFundStatus, string | null> = {
    [EmergencyFundStatus.NotConfigured]: 'The checking account connection is not configured yet.',
    [EmergencyFundStatus.NotConnected]:
        'Connect your checking account to see its movements and where the money goes.',
    [EmergencyFundStatus.Ok]:
        'Movements sync on their own twice a day. Sync now to get the latest.',
    [EmergencyFundStatus.Expiring]:
        'Your bank access expires soon. Renew it to keep the movements syncing.',
    [EmergencyFundStatus.Expired]: 'Your bank access expired. Renew it to sync new movements.',
    [EmergencyFundStatus.Error]: 'The last sync failed. Reconnect to keep movements up to date.',
    [EmergencyFundStatus.RateLimited]:
        'The bank daily limit was reached. Movements sync again on their own tomorrow.',
    [EmergencyFundStatus.Unavailable]: 'Could not load the checking account. Try again later.',
}

// Statuses where reading the bank now can work: a lost consent needs a reconnect first and a
// used-up daily quota would be refused again
export const SYNCABLE_STATUSES: readonly EmergencyFundStatus[] = [
    EmergencyFundStatus.Ok,
    EmergencyFundStatus.Expiring,
    EmergencyFundStatus.Error,
]

export const SYNC_RESULT_MESSAGE = {
    [BankSyncStatus.Ok]: 'Checking account synced.',
    [BankSyncStatus.Expired]: 'The bank access expired. Renew the connection.',
    [BankSyncStatus.Error]: 'The sync failed. Try again later.',
    [BankSyncStatus.RateLimited]: 'The bank daily limit was reached. Try again tomorrow.',
} as const satisfies Record<BankSyncStatus, string>

export const SYNC_REQUEST_ERROR_MESSAGE = 'Could not sync the checking account.'
