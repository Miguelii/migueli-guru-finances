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
import { getAllYearsTotals, getYearLabel } from '@/modules/year-review/year-review.helpers'
import { Currency } from '@/types/core/Currency'
import type { YearReview } from '@/types/YearReview'

type Props = {
    // One review per year, newest first
    reviews: YearReview[]
    year: number
    isLoadingPrices: boolean
    hidePrices: boolean
    onYearChange: (year: number) => void
}

export function YearComparisonCard({
    reviews,
    year,
    isLoadingPrices,
    hidePrices,
    onYearChange,
}: Props) {
    const totals = getAllYearsTotals(reviews)
    const blurClass = { 'blur-sm select-none': hidePrices }

    return (
        <Card className="min-w-0">
            <CardHeader>
                <CardTitle>Year by year</CardTitle>
                <CardDescription>Choose a year to open it.</CardDescription>
            </CardHeader>
            <CardContent>
                <Table>
                    <caption className="sr-only">Invested and result of every year</caption>
                    <TableHeader>
                        <TableRow className="hover:bg-transparent">
                            <TableHead className="text-xs text-muted-foreground">Year</TableHead>
                            <TableHead className="text-right text-xs text-muted-foreground">
                                Invested
                            </TableHead>
                            <TableHead className="text-right text-xs text-muted-foreground">
                                Result
                            </TableHead>
                        </TableRow>
                    </TableHeader>
                    <TableBody>
                        {reviews.map((review) => {
                            const isOpen = review.year === year

                            return (
                                <TableRow key={review.year}>
                                    <TableCell className="p-0">
                                        <button
                                            type="button"
                                            aria-current={isOpen ? 'true' : undefined}
                                            onClick={() => onYearChange(review.year)}
                                            className={cn(
                                                'w-full cursor-pointer rounded-md px-2 py-2.5 text-left outline-none hover:underline focus-visible:ring-[3px] focus-visible:ring-ring/50',
                                                { 'font-semibold text-brand': isOpen }
                                            )}
                                        >
                                            {getYearLabel(review)}
                                        </button>
                                    </TableCell>
                                    <TableCell className="text-right tabular-nums">
                                        <span className={cn(blurClass)}>
                                            {formatCurrency(review.investedEur, Currency.EUR)}
                                        </span>
                                    </TableCell>
                                    <TableCell className="text-right">
                                        <SignedAmount
                                            value={review.resultEur}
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
                            <TableCell className="py-3">All years</TableCell>
                            <TableCell className="text-right tabular-nums">
                                <span className={cn(blurClass)}>
                                    {formatCurrency(totals.investedEur, Currency.EUR)}
                                </span>
                            </TableCell>
                            <TableCell className="text-right">
                                <SignedAmount
                                    value={totals.resultEur}
                                    hidePrices={hidePrices}
                                    isLoading={isLoadingPrices}
                                />
                            </TableCell>
                        </TableRow>
                    </TableFooter>
                </Table>
            </CardContent>
        </Card>
    )
}
