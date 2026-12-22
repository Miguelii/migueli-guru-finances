import { Effect } from 'effect'
import type { ErrorCode } from '@/_bff/common/errors/error-codes'
import { SbQueryError } from '@/_bff/common/errors/shared.errors'

type QueryResult<T> = PromiseLike<{ data: T; error: { message: string } | null }>

/**
 * Runs a Supabase query and applies the project's dual error check: the promise can reject
 * (`SbQueryError` with the cause) and the result can carry an `error` field (`SbQueryError`
 * with its message). Succeeds with `data`.
 *
 * @param errorHash - Code correlating the client-visible error with the server log
 * @param run - Starts the query
 */
export function runQuery<T>(errorHash: ErrorCode, run: () => QueryResult<T>) {
    return Effect.tryPromise({
        try: run,
        catch: (cause) => new SbQueryError({ cause, error_hash: errorHash }),
    }).pipe(
        Effect.flatMap(({ data, error }) =>
            error
                ? Effect.fail(
                      new SbQueryError({
                          cause: error,
                          message: error.message,
                          error_hash: errorHash,
                      })
                  )
                : Effect.succeed(data)
        )
    )
}
