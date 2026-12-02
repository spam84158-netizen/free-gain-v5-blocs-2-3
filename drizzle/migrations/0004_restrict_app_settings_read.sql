DROP POLICY IF EXISTS "Settings readable" ON public.app_settings;
CREATE POLICY "Public settings readable" ON public.app_settings FOR SELECT TO anon, authenticated
USING (key IN ('games','limits','comments','telegram','animations') OR (select auth.uid()) IS NOT NULL);