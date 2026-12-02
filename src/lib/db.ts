import type { SupabaseClient } from "@supabase/supabase-js";
import { supabase } from "@/integrations/supabase/client";

/** Untyped view of the client for tables added in migration 0001 (not yet in the generated types). */
export const db = supabase as unknown as SupabaseClient;
