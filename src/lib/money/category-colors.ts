import { z } from 'zod'

export const CATEGORY_COLOR_KEYS = [
    'category-1',
    'category-2',
    'category-3',
    'category-4',
    'category-5',
    'category-6',
    'category-7',
    'category-8',
    'category-9',
    'category-10',
    'category-11',
    'category-12',
    'category-13',
    'category-14',
    'category-15',
    'category-16',
] as const

export type CategoryColorKey = (typeof CATEGORY_COLOR_KEYS)[number]

export const categoryColorKeySchema = z.enum(CATEGORY_COLOR_KEYS)

type CategoryColorMeta = {
    // SVG fill for charts
    chartColor: string
    // Swatch class for lists and selects (literal strings so Tailwind sees every class)
    swatchClassName: string
}

export const CATEGORY_COLOR_META: Record<CategoryColorKey, CategoryColorMeta> = {
    'category-1': { chartColor: 'var(--color-category-1)', swatchClassName: 'bg-category-1' },
    'category-2': { chartColor: 'var(--color-category-2)', swatchClassName: 'bg-category-2' },
    'category-3': { chartColor: 'var(--color-category-3)', swatchClassName: 'bg-category-3' },
    'category-4': { chartColor: 'var(--color-category-4)', swatchClassName: 'bg-category-4' },
    'category-5': { chartColor: 'var(--color-category-5)', swatchClassName: 'bg-category-5' },
    'category-6': { chartColor: 'var(--color-category-6)', swatchClassName: 'bg-category-6' },
    'category-7': { chartColor: 'var(--color-category-7)', swatchClassName: 'bg-category-7' },
    'category-8': { chartColor: 'var(--color-category-8)', swatchClassName: 'bg-category-8' },
    'category-9': { chartColor: 'var(--color-category-9)', swatchClassName: 'bg-category-9' },
    'category-10': { chartColor: 'var(--color-category-10)', swatchClassName: 'bg-category-10' },
    'category-11': { chartColor: 'var(--color-category-11)', swatchClassName: 'bg-category-11' },
    'category-12': { chartColor: 'var(--color-category-12)', swatchClassName: 'bg-category-12' },
    'category-13': { chartColor: 'var(--color-category-13)', swatchClassName: 'bg-category-13' },
    'category-14': { chartColor: 'var(--color-category-14)', swatchClassName: 'bg-category-14' },
    'category-15': { chartColor: 'var(--color-category-15)', swatchClassName: 'bg-category-15' },
    'category-16': { chartColor: 'var(--color-category-16)', swatchClassName: 'bg-category-16' },
}
