'use client'

import { Loader2Icon, RefreshCwIcon } from 'lucide-react'
import { useRouter } from 'next/navigation'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import { trpcClient } from '@/lib/trpc'
import { BankPurpose, BankSyncStatus } from '@/types/BankConnection'
import {
    SYNC_REQUEST_ERROR_MESSAGE,
    SYNC_RESULT_MESSAGE,
} from '@/modules/money/checking-account/checking-account.constants'

export function SyncCheckingButton() {
    const router = useRouter()

    const sync = trpcClient.bank.sync.useMutation({
        onSuccess: ({ status }) => {
            router.refresh()

            if (status === null) {
                toast.error(SYNC_REQUEST_ERROR_MESSAGE)
                return
            }

            const message = SYNC_RESULT_MESSAGE[status]

            if (status === BankSyncStatus.Ok) toast.success(message)
            else toast.error(message)
        },
        onError: () => toast.error(SYNC_REQUEST_ERROR_MESSAGE),
    })

    return (
        <Button
            variant="outline"
            size="sm"
            onClick={() => sync.mutate({ purpose: BankPurpose.Checking })}
            disabled={sync.isPending}
            className="cursor-pointer w-full"
        >
            {sync.isPending ? (
                <Loader2Icon className="size-4 animate-spin" />
            ) : (
                <RefreshCwIcon className="size-4" />
            )}
            <span>Sync now</span>
        </Button>
    )
}
