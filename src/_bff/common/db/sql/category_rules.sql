-- Merchant rules learned from the user's corrections: a movement whose merchant key contains
-- `pattern` gets `category_id`. Reads and writes go through RLS (own rows only).
-- Run BEFORE deploying the code.
CREATE TABLE IF NOT EXISTS public.category_rules (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES auth.users (id) ON DELETE CASCADE,
  pattern text NOT NULL CHECK (char_length(pattern) BETWEEN 1 AND 80),
  category_id uuid NOT NULL REFERENCES public.expense_categories (id) ON DELETE CASCADE,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (user_id, pattern)
);

ALTER TABLE public.category_rules ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can read their own rules"
  ON public.category_rules
  FOR SELECT
  TO authenticated
  USING ((SELECT auth.uid()) = user_id);

CREATE POLICY "Users can insert their own rules"
  ON public.category_rules
  FOR INSERT
  TO authenticated
  WITH CHECK ((SELECT auth.uid()) = user_id);

CREATE POLICY "Users can update their own rules"
  ON public.category_rules
  FOR UPDATE
  TO authenticated
  USING ((SELECT auth.uid()) = user_id)
  WITH CHECK ((SELECT auth.uid()) = user_id);

CREATE POLICY "Users can delete their own rules"
  ON public.category_rules
  FOR DELETE
  TO authenticated
  USING ((SELECT auth.uid()) = user_id);
