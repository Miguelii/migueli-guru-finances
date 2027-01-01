import { AssetLogo } from '@/components/ui/asset-logo'
import { Badge } from '@/components/ui/badge'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import {
    Table,
    TableBody,
    TableCell,
    TableFooter,
    TableHead,
    TableHeader,
    TableRow,
} from '@/components/ui/table'
import { formatCurrency } from '@/lib/portfolio/formaters'
import { cn } from '@/lib/utils'
import { SignedAmount } from '@/modules/year-review/signed-amount'
import { PRODUCTS_TABLE_COLUMNS } from '@/modules/year-review/year-review.constants'
import { Currency } from '@/types/core/Currency'
import type { Ticker } from '@/types/core/Ticker'
import type { TickerData } from '@/types/Transaction'
import type { YearReview } from '@/types/YearReview'

type Props = {
    review: YearReview
    tickerMap: Map<Ticker, TickerData>
    isLoadingPrices: boolean
    hidePrices: boolean
}

export function YearProductsCard({ review, tickerMap, isLoadingPrices, hidePrices }: Props) {
    const { year, products } = review
    const blurClass = { 'blur-sm select-none': hidePrices }

    return (
        <Card className="min-w-0">
            <CardHeader>
                <CardTitle>Products</CardTitle>
                <CardDescription>
                    What you invested the most in, and what each one gave you. The % compares the
                    result with its value at the start of the year plus what you bought.
                </CardDescription>
            </CardHeader>
            <CardContent>
                {products.length === 0 ? (
                    <p className="py-8 text-center text-sm text-muted-foreground">
                        Nothing held in {year}
                    </p>
                ) : (
                    <Table>
                        <caption className="sr-only">
                            Invested and result of each product in {year}
                        </caption>
                        <TableHeader>
                            <TableRow className="hover:bg-transparent">
                                {PRODUCTS_TABLE_COLUMNS.map((column) => (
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
                            {products.map((product) => {
                                const ticker = tickerMap.get(product.ticker)

                                return (
                                    <TableRow key={product.ticker}>
                                        <TableCell className="py-2.5">
                                            <span className="flex items-center gap-2.5">
                                                <AssetLogo
                                                    logo={ticker?.logo}
                                                    ticker={product.ticker}
                                                />
                                                <span className="font-semibold">
                                                    {product.ticker}
                                                </span>
                                                {product.isEstimated && !isLoadingPrices && (
                                                    <Badge variant="outline">Estimated</Badge>
                                                )}
                                            </span>
                                        </TableCell>
                                        <TableCell className="text-right tabular-nums">
                                            <span className={cn(blurClass)}>
                                                {formatCurrency(product.investedEur, Currency.EUR)}
                                            </span>
                                        </TableCell>
                                        <TableCell>
                                            <span className="ml-auto flex w-36 items-center gap-2">
                                                <span className="h-1 flex-1 overflow-hidden bg-muted">
                                                    <span
                                                        className="block h-full bg-muted-foreground"
                                                        style={{
                                                            width: `${product.share}%`,
                                                            backgroundColor: ticker?.hex_color,
                                                        }}
                                                    />
                                                </span>
                                                <span className="w-11 text-right text-xs text-muted-foreground tabular-nums">
                                                    {product.share.toFixed(1)}%
                                                </span>
                                            </span>
                                        </TableCell>
                                        <TableCell className="text-right">
                                            <SignedAmount
                                                value={product.realizedEur}
                                                hidePrices={hidePrices}
                                            />
                                        </TableCell>
                                        <TableCell className="text-right">
                                            <SignedAmount
                                                value={product.unrealizedChangeEur}
                                                hidePrices={hidePrices}
                                                isLoading={isLoadingPrices}
                                            />
                                        </TableCell>
                                        <TableCell className="text-right font-semibold">
                                            <SignedAmount
                                                value={product.resultEur}
                                                percentage={product.resultPct}
                                                hidePrices={hidePrices}
                                                isLoading={isLoadingPrices}
                                            />
                                        </TableCell>
                                    </TableRow>
                                )
                            })}
                        </TableBody>
                        <TableFooter>
                            <TableRow className="font-semibold hover:bg-transparent">
                                <TableCell className="py-3">Total {year}</TableCell>
                                <TableCell className="text-right tabular-nums">
                                    <span className={cn(blurClass)}>
                                        {formatCurrency(review.investedEur, Currency.EUR)}
                                    </span>
                                </TableCell>
                                <TableCell />
                                <TableCell className="text-right">
                                    <SignedAmount
                                        value={review.realizedEur}
                                        hidePrices={hidePrices}
                                    />
                                </TableCell>
                                <TableCell className="text-right">
                                    <SignedAmount
                                        value={review.unrealizedChangeEur}
                                        hidePrices={hidePrices}
                                        isLoading={isLoadingPrices}
                                    />
                                </TableCell>
                                <TableCell className="text-right">
                                    <SignedAmount
                                        value={review.resultEur}
                                        percentage={review.resultPct}
                                        hidePrices={hidePrices}
                                        isLoading={isLoadingPrices}
                                    />
                                </TableCell>
                            </TableRow>
                        </TableFooter>
                    </Table>
                )}
            </CardContent>
        </Card>
    )
}
