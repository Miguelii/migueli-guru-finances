import { Currency } from '@/types/core/Currency'
import { TickerService } from '@/types/core/TickerService'
import { TickerType } from '@/types/core/TickerType'
import { z } from 'zod'

export type PriceTicker = {
    ticker: string
    currency: Currency
}

export const createAssetSchema = z.object({
    ticker: z
        .string()
        .trim()
        .min(1)
        .max(15)
        .regex(/^[A-Z0-9.\-=]+$/u),
    type: z.enum(TickerType),
    currency: z.enum(Currency),
    service: z.enum(TickerService),
    symbol: z.enum(['€', '$', '€-$', '$-€']),
    hex_color: z
        .string()
        .regex(/^#[0-9a-fA-F]{6}$/u)
        .optional(),
    image: z
        .string()
        .regex(/^data:image\/(png|jpe?g|webp|gif|avif);base64,[A-Za-z0-9+/=]+$/u)
        .max(3_000_000)
        .optional(),
    // Empty becomes null so an edit can clear it (undefined keys are not written)
    news_keywords: z
        .string()
        .trim()
        .max(120)
        .optional()
        .transform((value) => value || null),
})

export type CreateAssetProps = z.infer<typeof createAssetSchema>

// bucket-relative path: leading slash, no ".." segments,
// optional `?v=<timestamp>` cache-busting suffix (see uploadAssetImage)
export const assetLogoPathSchema = z
    .string()
    .max(200)
    .regex(/^\/(?!.*\.\.)[\w\-./]+(?:\?v=\d+)?$/u)

export const deleteAssetSchema = z.object({
    ticker: z
        .string()
        .trim()
        .min(1)
        .max(15)
        .regex(/^[A-Z0-9.\-=]+$/u),
})

// Any stored ticker is accepted (unknown ones are ignored by the service): a strict format
// would fail the whole page because of one odd row
export const yearEndPricesSchema = z.object({
    requests: z
        .array(
            z.object({
                ticker: z.string().min(1).max(50),
                year: z.number().int().min(2000).max(2100),
            })
        )
        .max(500),
})

export type YearEndPricesProps = z.infer<typeof yearEndPricesSchema>
