import { AssetLogo } from '@/components/ui/asset-logo'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import {
    Table,
    TableBody,
    TableCell,
    TableHead,
    TableHeader,
    TableRow,
} from '@/components/ui/table'
import { formatCurrency, formatDate } from '@/lib/portfolio/formaters'
import { cn } from '@/lib/utils'
import { SignedAmount } from '@/modules/year-review/signed-amount'
import { SALES_TABLE_COLUMNS } from '@/modules/year-review/year-review.constants'
import { Currency } from '@/types/core/Currency'
import type { Ticker } from '@/types/core/Ticker'
import type { TickerData } from '@/types/Transaction'
import type { YearReview } from '@/types/YearReview'

type Props = {
    review: YearReview
    tickerMap: Map<Ticker, TickerData>
    hidePrices: boolean
}

export function YearSalesCard({ review, tickerMap, hidePrices }: Props) {
    const { year, sales } = review
    const blurClass = { 'blur-sm select-none': hidePrices }

    return (
        <Card className="min-w-0">
            <CardHeader>
                <CardTitle>Sales</CardTitle>
                <CardDescription>Every sale of the year, best result first.</CardDescription>
            </CardHeader>
            <CardContent>
                {sales.length === 0 ? (
                    <p className="py-8 text-center text-sm text-muted-foreground">
                        No sales in {year}
                    </p>
                ) : (
                    <Table>
                        <caption className="sr-only">Sales of {year}, best result first</caption>
                        <TableHeader>
                            <TableRow className="hover:bg-transparent">
                                {SALES_TABLE_COLUMNS.map((column) => (
                                    <TableHead
                                        key={column.id}
                                        className={cn('text-xs text-muted-foreground', {
                                            'text-right': column.align === 'right',
                                        })}
                                    >
                                        {column.label}
                                    </TableHead>
                                ))}
                            </TableRow>
                        </TableHeader>
                        <TableBody>
                            {sales.map((sale) => (
                                <TableRow key={sale.id}>
                                    <TableCell className="py-2.5">
                                        <span className="flex items-center gap-2.5">
                                            <AssetLogo
                                                logo={tickerMap.get(sale.ticker)?.logo}
                                                ticker={sale.ticker}
                                            />
                                            <span className="font-semibold">{sale.ticker}</span>
                                        </span>
                                    </TableCell>
                                    <TableCell className="text-right text-muted-foreground">
                                        {formatDate(sale.soldAt)}
                                    </TableCell>
                                    <TableCell className="text-right tabular-nums">
                                        <span className={cn(blurClass)}>
                                            {formatCurrency(sale.proceedsEur, Currency.EUR)}
                                        </span>
                                    </TableCell>
                                    <TableCell className="text-right tabular-nums">
                                        <span className={cn(blurClass)}>
                                            {formatCurrency(sale.costEur, Currency.EUR)}
                                        </span>
                                    </TableCell>
                                    <TableCell className="text-right font-semibold">
                                        <SignedAmount
                                            value={sale.resultEur}
                                            hidePrices={hidePrices}
                                        />
                                    </TableCell>
                                </TableRow>
                            ))}
                        </TableBody>
                    </Table>
                )}
            </CardContent>
        </Card>
    )
}
