-- Règlement automatique des coupons chaque minute (Supabase > SQL Editor > Run).
create extension if not exists pg_cron;
create extension if not exists pg_net;
select cron.schedule('fg-settle', '* * * * *', $$
  select net.http_post(url := 'https://richfreegain.com/api/settle', headers := '{"content-type":"application/json"}'::jsonb, body := '{}'::jsonb, timeout_milliseconds := 20000);
$$);
