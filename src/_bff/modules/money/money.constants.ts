export const MOVEMENTS_CACHE_KEY = 'getMovements'

/**
 * Builds the per-user cache tag for the movements (the bare cache key stays as a global tag
 * for the sync cron, which updates every user).
 *
 * @param userId - Owner of the cached movements
 */
export const getMovementsCacheTag = (userId: string) => `${MOVEMENTS_CACHE_KEY}:${userId}`
