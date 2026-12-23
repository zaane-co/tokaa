-- Which ready-made automation a flow was created from (null = built by hand).
alter table public.flows add column template_key text;
