export const PRODUCTS_TABLE_COLUMNS = [
    { id: 'product', label: 'Product', align: 'left' },
    { id: 'invested', label: 'Invested', align: 'right' },
    { id: 'share', label: 'Share', align: 'right' },
    { id: 'realized', label: 'Realized', align: 'right' },
    { id: 'unrealized-change', label: 'Unrealized change', align: 'right' },
    { id: 'result', label: 'Result', align: 'right' },
] as const

export const SALES_TABLE_COLUMNS = [
    { id: 'product', label: 'Product', align: 'left' },
    { id: 'date', label: 'Date', align: 'right' },
    { id: 'sold-for', label: 'Sold for', align: 'right' },
    { id: 'cost', label: 'Cost', align: 'right' },
    { id: 'result', label: 'Result', align: 'right' },
] as const
