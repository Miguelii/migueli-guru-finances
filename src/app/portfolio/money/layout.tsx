import { Suspense } from 'react'
import { MoneyTabs } from '@/modules/money/money-tabs'

type Props = LayoutProps<'/portfolio/money'>

export default function MoneyLayout({ children }: Props) {
    return (
        <div className="flex min-w-0 flex-col gap-6">
            {/* useSearchParams needs a Suspense boundary */}
            <Suspense fallback={null}>
                <MoneyTabs />
            </Suspense>
            {children}
        </div>
    )
}
