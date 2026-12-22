import { Effect } from 'effect'
import { createDBServerClient } from '@/_bff/common/db/db.utils'
import { ErrorCode } from '@/_bff/common/errors/error-codes'
import { CreateSbClientError } from '@/_bff/common/errors/shared.errors'

// Cookie-based client: RLS limits every query to the user's own rows
export const createMoneyClient = () =>
    Effect.tryPromise({
        try: () => createDBServerClient(),
        catch: (cause) => new CreateSbClientError({ cause, error_hash: ErrorCode.MONEY_DB_CLIENT }),
    })
