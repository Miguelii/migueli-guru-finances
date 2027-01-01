import { Match } from 'effect'
import { protectedProcedure } from '@/_bff/trpc/server'
import { runEffect } from '@/_bff/trpc/utils'
import { yearEndPricesSchema } from '@/_bff/modules/assets/assets.dto'
import { getYearEndPrices } from '@/_bff/modules/assets/get-year-end-prices/get-year-end-prices.service'

export const GET_YEAR_END_PRICES_PROTECTED_CONTROLLER = protectedProcedure
    .input(yearEndPricesSchema)
    .query(({ input }) =>
        runEffect(getYearEndPrices(input), 'getYearEndPrices', (error) =>
            Match.value(error).pipe(
                Match.tag('CreateSbClientError', () => 'INTERNAL_SERVER_ERROR' as const),
                Match.tag('SbQueryError', () => 'INTERNAL_SERVER_ERROR' as const),
                Match.exhaustive
            )
        )
    )
