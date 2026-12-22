-- Migration note: the function gained a `purpose` argument. Drop the old zero-argument version
-- first, otherwise a call without arguments would be ambiguous between the two overloads.
DROP FUNCTION IF EXISTS public.invoke_sync_bank_balances();

-- `purpose` NULL keeps the original behavior (emergency fund account): the body stays empty
CREATE OR REPLACE FUNCTION public.invoke_sync_bank_balances(purpose text DEFAULT NULL)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
  _api_key text;
  _url text;
BEGIN
  SELECT decrypted_secret INTO _api_key
    FROM vault.decrypted_secrets
    WHERE name = 'sync_bank_balances_api_key';

  SELECT decrypted_secret INTO _url
    FROM vault.decrypted_secrets
    WHERE name = 'sync_bank_balances_url';

  PERFORM net.http_post(
    url     := _url,
    body    := CASE
      WHEN purpose IS NULL THEN '{}'::jsonb
      ELSE jsonb_build_object('purpose', purpose)
    END,
    headers := jsonb_build_object(
      'Content-Type', 'application/json',
      'x-api-key', _api_key
    )
  );
END;
$$;

-- PSD2 allows at most 4 unattended reads per day: 3 scheduled runs leave one for the
-- read done right after (re)connecting the account
SELECT cron.schedule(
  'sync-bank-balances',
  '0 7,13,19 * * *',
  $$ SELECT public.invoke_sync_bank_balances(); $$
);

-- Checking account (purpose CHECKING): balance + movements, 2 runs x 2 reads = 4 reads per day
-- at most, assuming one page of movements. Drop to one run a day if it gets RATE_LIMITED.
SELECT cron.schedule(
  'sync-checking-account',
  '0 7,19 * * *',
  $$ SELECT public.invoke_sync_bank_balances('CHECKING'); $$
);
