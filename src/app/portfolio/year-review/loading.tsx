import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Skeleton } from '@/components/ui/skeleton'

const KPI_KEYS = ['invested', 'result', 'gains', 'losses'] as const
const ROW_KEYS = ['row-1', 'row-2', 'row-3', 'row-4', 'row-5'] as const

export default function Loading() {
    return (
        <main className="mb-24 flex min-w-0 flex-col gap-4" id="main">
            <Skeleton className="h-10 w-52 self-end rounded-xl md:h-8" />

            <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
                {KPI_KEYS.map((key) => (
                    <Card key={key}>
                        <CardContent className="flex flex-col gap-2">
                            <Skeleton className="h-3 w-20 rounded-xl" />
                            <Skeleton className="h-6 w-28 rounded-xl" />
                            <Skeleton className="h-3 w-full max-w-36 rounded-xl" />
                        </CardContent>
                    </Card>
                ))}
            </div>

            <Card>
                <CardHeader>
                    <CardTitle>Products</CardTitle>
                </CardHeader>
                <CardContent className="flex flex-col gap-4">
                    {ROW_KEYS.map((key) => (
                        <div key={key} className="flex items-center gap-3">
                            <Skeleton className="size-7 shrink-0 rounded-full" />
                            <Skeleton className="h-4 w-20 rounded-xl" />
                            <Skeleton className="ml-auto h-4 w-1/2 rounded-xl" />
                        </div>
                    ))}
                </CardContent>
            </Card>

            <div className="grid gap-4 lg:grid-cols-[minmax(0,1.55fr)_minmax(0,1fr)]">
                <Card>
                    <CardHeader>
                        <CardTitle>Invested per month</CardTitle>
                    </CardHeader>
                    <CardContent>
                        <Skeleton className="h-56 w-full rounded-xl" />
                    </CardContent>
                </Card>
                <Card>
                    <CardHeader>
                        <CardTitle>Year by year</CardTitle>
                    </CardHeader>
                    <CardContent>
                        <Skeleton className="h-32 w-full rounded-xl" />
                    </CardContent>
                </Card>
            </div>
        </main>
    )
}
