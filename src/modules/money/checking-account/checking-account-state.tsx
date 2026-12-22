import { Badge } from '@/components/ui/badge'
import { Card, CardContent } from '@/components/ui/card'
import type { BankBalanceSummary } from '@/types/BankConnection'
import { BankPurpose } from '@/types/BankConnection'
import { ConnectBankButton } from '@/modules/emergency-fund/connect-bank-button'
import {
    CONNECT_BUTTON_LABEL,
    STATUS_BADGE,
} from '@/modules/emergency-fund/emergency-fund-card.constants'
import { getEmergencyFundStatus } from '@/modules/emergency-fund/emergency-fund-card.helpers'
import {
    CHECKING_STATE_MESSAGE,
    SYNCABLE_STATUSES,
} from '@/modules/money/checking-account/checking-account.constants'
import { SyncCheckingButton } from '@/modules/money/checking-account/sync-checking-button'

type Props = {
    summary: BankBalanceSummary
}

// Banner for the checking account connection: connect, renew, reconnect or a sync notice.
// Renders nothing while the connection is healthy
export function CheckingAccountState({ summary }: Props) {
    const status = getEmergencyFundStatus(summary)
    const message = CHECKING_STATE_MESSAGE[status]

    if (message === null) return null

    const badge = STATUS_BADGE[status]
    const buttonLabel = CONNECT_BUTTON_LABEL[status]
    const canSync = SYNCABLE_STATUSES.includes(status)

    return (
        <Card>
            <CardContent className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                <div className="flex min-w-0 flex-col items-start gap-2">
                    <Badge variant={badge.variant}>{badge.label}</Badge>
                    <p className="text-sm text-muted-foreground">{message}</p>
                </div>
                {(buttonLabel || canSync) && (
                    <div className="flex flex-col gap-2 sm:w-56">
                        {buttonLabel && (
                            <ConnectBankButton label={buttonLabel} purpose={BankPurpose.Checking} />
                        )}
                        {canSync && <SyncCheckingButton />}
                    </div>
                )}
            </CardContent>
        </Card>
    )
}
