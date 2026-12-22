import { EmergencyFundStatus } from '@/modules/emergency-fund/emergency-fund-card.constants'

// What to tell the user when the checking account is not healthy; `null` hides the banner
export const CHECKING_STATE_MESSAGE: Record<EmergencyFundStatus, string | null> = {
    [EmergencyFundStatus.NotConfigured]: 'The checking account connection is not configured yet.',
    [EmergencyFundStatus.NotConnected]:
        'Connect your checking account to see its movements and where the money goes.',
    [EmergencyFundStatus.Ok]: null,
    [EmergencyFundStatus.Expiring]:
        'Your bank access expires soon. Renew it to keep the movements syncing.',
    [EmergencyFundStatus.Expired]: 'Your bank access expired. Renew it to sync new movements.',
    [EmergencyFundStatus.Error]: 'The last sync failed. Reconnect to keep movements up to date.',
    [EmergencyFundStatus.RateLimited]:
        'The bank daily limit was reached. Movements sync again on their own tomorrow.',
    [EmergencyFundStatus.Unavailable]: 'Could not load the checking account. Try again later.',
}
