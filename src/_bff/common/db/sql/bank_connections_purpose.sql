-- Migration: one bank connection per user AND purpose (emergency fund account, checking account).
-- Run BEFORE deploying the code: it upserts with onConflict 'user_id,purpose'.
ALTER TABLE public.bank_connections
  ADD COLUMN IF NOT EXISTS purpose text NOT NULL DEFAULT 'EMERGENCY_FUND'
    CHECK (purpose IN ('EMERGENCY_FUND', 'CHECKING'));

-- Last successful movements sync (CHECKING only)
ALTER TABLE public.bank_connections
  ADD COLUMN IF NOT EXISTS transactions_synced_at timestamptz;

ALTER TABLE public.bank_connections DROP CONSTRAINT IF EXISTS bank_connections_user_id_key;

ALTER TABLE public.bank_connections
  ADD CONSTRAINT bank_connections_user_id_purpose_key UNIQUE (user_id, purpose);
