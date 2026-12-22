const CURRENT_ACCOUNT_TYPE = 'CACC'

type AccountLike = {
    uid: string
    cash_account_type?: string | null
}

/**
 * Picks the account to track from a consent that may cover several (current, savings, card):
 * the current account (`CACC`), else the first one. Returns `null` for an empty list.
 *
 * @param accounts - Accounts of the authorized session
 */
export function pickAccount<T extends AccountLike>(accounts: T[]): T | null {
    return (
        accounts.find(({ cash_account_type }) => cash_account_type === CURRENT_ACCOUNT_TYPE) ??
        accounts[0] ??
        null
    )
}
