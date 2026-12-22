-- Booked movements of the checking account, synced by the cron and the bank callback.
-- Reads and the category update go through RLS (own rows only). Inserts use the service-role client.
-- Run BEFORE deploying the code (after expense_categories.sql).
CREATE TABLE IF NOT EXISTS public.bank_transactions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES auth.users (id) ON DELETE CASCADE,
  connection_id uuid NOT NULL REFERENCES public.bank_connections (id) ON DELETE CASCADE,
  external_id text NOT NULL,
  booking_date date NOT NULL,
  value_date date,
  -- Signed: negative is money out, positive is money in
  amount numeric NOT NULL,
  currency text NOT NULL,
  counterparty text,
  description text,
  merchant_key text NOT NULL DEFAULT '',
  category_id uuid REFERENCES public.expense_categories (id) ON DELETE SET NULL,
  category_source text CHECK (category_source IN ('RULE', 'MANUAL')),
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (connection_id, external_id)
);

CREATE INDEX IF NOT EXISTS bank_transactions_user_booking_idx
  ON public.bank_transactions (user_id, booking_date DESC);

ALTER TABLE public.bank_transactions ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can read their own bank transactions"
  ON public.bank_transactions
  FOR SELECT
  TO authenticated
  USING ((SELECT auth.uid()) = user_id);

CREATE POLICY "Users can update their own bank transactions"
  ON public.bank_transactions
  FOR UPDATE
  TO authenticated
  USING ((SELECT auth.uid()) = user_id)
  WITH CHECK ((SELECT auth.uid()) = user_id);
