-- Who a connected Instagram account is for (asked once after connecting).
alter table public.connected_accounts
  add column if not exists account_for text
  check (account_for in ('own', 'client', 'employer'));
