-- User-managed categories shared by bank movements and planned monthly expenses.
-- Reads and writes go through RLS (own rows only), with the cookie-based session client.
-- Run BEFORE deploying the code.
CREATE TABLE IF NOT EXISTS public.expense_categories (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES auth.users (id) ON DELETE CASCADE,
  name text NOT NULL CHECK (char_length(name) BETWEEN 1 AND 40),
  -- Palette key (category-1 .. category-16), resolved to a theme token in the app
  color text NOT NULL CHECK (color ~ '^category-([1-9]|1[0-6])$'),
  kind text NOT NULL CHECK (kind IN ('EXPENSE', 'INCOME')),
  -- Old ExpenseCategory enum value for seeded rows, used once to migrate monthly_expenses
  legacy_key text,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE UNIQUE INDEX IF NOT EXISTS expense_categories_user_name_idx
  ON public.expense_categories (user_id, lower(name));

ALTER TABLE public.expense_categories ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can read their own categories"
  ON public.expense_categories
  FOR SELECT
  TO authenticated
  USING ((SELECT auth.uid()) = user_id);

CREATE POLICY "Users can insert their own categories"
  ON public.expense_categories
  FOR INSERT
  TO authenticated
  WITH CHECK ((SELECT auth.uid()) = user_id);

CREATE POLICY "Users can update their own categories"
  ON public.expense_categories
  FOR UPDATE
  TO authenticated
  USING ((SELECT auth.uid()) = user_id)
  WITH CHECK ((SELECT auth.uid()) = user_id);

CREATE POLICY "Users can delete their own categories"
  ON public.expense_categories
  FOR DELETE
  TO authenticated
  USING ((SELECT auth.uid()) = user_id);
