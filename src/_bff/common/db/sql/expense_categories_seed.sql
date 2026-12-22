-- Seeds the 16 default categories for every user with settings and migrates
-- user_settings.monthly_expenses from the old enum value (`category`) to `categoryId`.
-- Run AFTER expense_categories.sql and BEFORE deploying the code. Same list, order and colors as
-- DEFAULT_CATEGORIES in src/_bff/modules/money/money.constants.ts.
INSERT INTO public.expense_categories (user_id, name, color, kind, legacy_key)
SELECT us.user_id, d.name, d.color, d.kind, d.legacy_key
FROM public.user_settings us
CROSS JOIN (VALUES
  ('Housing', 'category-1', 'EXPENSE', 'HOUSING'),
  ('Gym', 'category-2', 'EXPENSE', 'GYM'),
  ('Food', 'category-3', 'EXPENSE', 'FOOD'),
  ('Transport', 'category-4', 'EXPENSE', 'TRANSPORT'),
  ('Car', 'category-5', 'EXPENSE', 'CAR'),
  ('Bills & subscriptions', 'category-6', 'EXPENSE', 'BILLS'),
  ('Health', 'category-7', 'EXPENSE', 'HEALTH'),
  ('Leisure', 'category-8', 'EXPENSE', 'LEISURE'),
  ('Saving', 'category-9', 'EXPENSE', 'SAVING'),
  ('Vacation fund', 'category-10', 'EXPENSE', 'VACATION_FUND'),
  ('Investment', 'category-11', 'EXPENSE', 'INVESTMENT'),
  ('General expenses', 'category-12', 'EXPENSE', 'GENERAL_EXPENSES'),
  ('Other', 'category-13', 'EXPENSE', 'OTHER'),
  ('Salary', 'category-14', 'INCOME', NULL),
  ('Refunds', 'category-15', 'INCOME', NULL),
  ('Transfers in', 'category-16', 'INCOME', NULL)
) AS d (name, color, kind, legacy_key)
ON CONFLICT DO NOTHING;

-- Idempotent: only items that have no `categoryId` yet are rewritten, and the old `category` key
-- stays on the item so the previous app version still reads it during the deploy window and a
-- second run computes the same id. An item whose old value matches no category is left as is
-- (it shows as "Uncategorized" in the app).
UPDATE public.user_settings us
SET monthly_expenses = COALESCE(
  (
    SELECT jsonb_agg(
      CASE
        WHEN item ? 'categoryId' THEN item
        ELSE item || jsonb_strip_nulls(
          jsonb_build_object(
            'categoryId',
            (
              SELECT ec.id
              FROM public.expense_categories ec
              WHERE ec.user_id = us.user_id AND ec.legacy_key = item ->> 'category'
            )
          )
        )
      END
    )
    FROM jsonb_array_elements(us.monthly_expenses) AS item
  ),
  '[]'::jsonb
)
WHERE jsonb_array_length(us.monthly_expenses) > 0;
