import { createClient } from "npm:@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "content-type, authorization, apikey",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};

const directions = new Set(["up","up_right","right","down_right","down","down_left","left","up_left"]);
const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { ...corsHeaders, "Content-Type": "application/json" } });

function b64url(bytes: Uint8Array): string {
  let binary = "";
  for (const byte of bytes) binary += String.fromCharCode(byte);
  return btoa(binary).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/g, "");
}
function fromB64url(value: string): Uint8Array {
  const normalized = value.replace(/-/g, "+").replace(/_/g, "/");
  const binary = atob(normalized + "=".repeat((4 - normalized.length % 4) % 4));
  return Uint8Array.from(binary, c => c.charCodeAt(0));
}
async function hmac(keyBytes: Uint8Array, message: string): Promise<Uint8Array> {
  const key = await crypto.subtle.importKey("raw", keyBytes, { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  return new Uint8Array(await crypto.subtle.sign("HMAC", key, new TextEncoder().encode(message)));
}
function equalBytes(a: Uint8Array, b: Uint8Array): boolean {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) diff |= a[i] ^ b[i];
  return diff === 0;
}
async function validateTelegramInitData(raw: string, botToken: string) {
  if (!raw || raw.length > 16_384) throw new Error("Missing or oversized Telegram initData");
  const params = new URLSearchParams(raw);
  const entries = [...params.entries()];
  if (entries.length !== new Set(entries.map(([key]) => key)).size) throw new Error("Duplicate initData fields");
  const receivedHash = params.get("hash");
  const authDate = Number(params.get("auth_date"));
  if (!receivedHash || !/^[a-f0-9]{64}$/i.test(receivedHash)) throw new Error("Invalid Telegram signature");
  if (!Number.isInteger(authDate) || Math.floor(Date.now() / 1000) - authDate > 86_400 || authDate > Math.floor(Date.now() / 1000) + 60) {
    throw new Error("Telegram session expired");
  }
  const checkString = entries
    .filter(([key]) => key !== "hash")
    .sort(([a], [b]) => a < b ? -1 : a > b ? 1 : 0)
    .map(([key, value]) => `${key}=${value}`)
    .join("\n");
  const secret = await hmac(new TextEncoder().encode("WebAppData"), botToken);
  const expected = await hmac(secret, checkString);
  const actual = Uint8Array.from(receivedHash.match(/.{2}/g)!.map(v => parseInt(v, 16)));
  if (!equalBytes(expected, actual)) throw new Error("Telegram signature mismatch");
  const userRaw = params.get("user");
  if (!userRaw) throw new Error("Telegram user is missing");
  const user = JSON.parse(userRaw);
  if (!Number.isSafeInteger(user.id) || user.id <= 0) throw new Error("Invalid Telegram user ID");
  return { id: user.id as number };
}
async function createSession(telegramId: number, botToken: string) {
  const payload = b64url(new TextEncoder().encode(JSON.stringify({
    sub: telegramId,
    exp: Math.floor(Date.now() / 1000) + 7 * 24 * 60 * 60,
    aud: "stoicism"
  })));
  const key = await hmac(new TextEncoder().encode("StoicismSession"), botToken);
  return payload + "." + b64url(await hmac(key, payload));
}
async function verifySession(token: string, botToken: string): Promise<number> {
  const [payload, signature, extra] = token.split(".");
  if (!payload || !signature || extra) throw new Error("Invalid session");
  const key = await hmac(new TextEncoder().encode("StoicismSession"), botToken);
  const expected = await hmac(key, payload);
  if (!equalBytes(expected, fromB64url(signature))) throw new Error("Invalid session signature");
  const claims = JSON.parse(new TextDecoder().decode(fromB64url(payload)));
  if (claims.aud !== "stoicism" || !Number.isSafeInteger(claims.sub) || claims.sub <= 0 || claims.exp < Math.floor(Date.now() / 1000)) {
    throw new Error("Session expired");
  }
  return claims.sub;
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  if (req.method === "GET") {
    const hasToken = Boolean(Deno.env.get("TELEGRAM_BOT_TOKEN"));
    const hasUrl = Boolean(Deno.env.get("SUPABASE_URL"));
    const hasServiceKey = Boolean(Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") || Deno.env.get("SUPABASE_SECRET_KEYS"));
    return json({ ok: hasToken && hasUrl && hasServiceKey, telegramConfigured: hasToken, databaseConfigured: hasUrl && hasServiceKey, version: 2 });
  }
  if (req.method !== "POST") return json({ error: "Method not allowed" }, 405);

  const botToken = Deno.env.get("TELEGRAM_BOT_TOKEN");
  const supabaseUrl = Deno.env.get("SUPABASE_URL");
  let serviceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
  const secretKeys = Deno.env.get("SUPABASE_SECRET_KEYS");
  if (!serviceKey && secretKeys) {
    try { serviceKey = JSON.parse(secretKeys).default; } catch { /* handled below */ }
  }
  if (!botToken || !supabaseUrl || !serviceKey) {
    console.error("Missing required server configuration", {
      telegramToken: Boolean(botToken), supabaseUrl: Boolean(supabaseUrl), serviceKey: Boolean(serviceKey)
    });
    return json({ error: "Server is not configured" }, 503);
  }

  try {
    const body = await req.json();
    const db = createClient(supabaseUrl, serviceKey, { auth: { persistSession: false, autoRefreshToken: false } });
    let telegramId: number;

    if (body.action === "auth") {
      const verified = await validateTelegramInitData(String(body.initData || ""), botToken);
      telegramId = verified.id;
      const session = await createSession(telegramId, botToken);
      const { data: profile, error } = await db.from("profiles").select("username").eq("telegram_id", telegramId).maybeSingle();
      if (error) throw error;
      return json({ session, profile: profile ?? null });
    }

    telegramId = await verifySession(String(body.session || ""), botToken);

    if (body.action === "set_username") {
      const username = String(body.username || "");
      if (!/^[A-Za-z]{3,14}$/.test(username)) return json({ error: "Ник должен содержать 3–14 английских букв без цифр." }, 400);
      const { data, error } = await db.from("profiles")
        .upsert({ telegram_id: telegramId, username }, { onConflict: "telegram_id" })
        .select("username").single();
      if (error?.code === "23505") return json({ error: "Этот ник уже занят. Выбери другой." }, 409);
      if (error) throw error;
      return json({ profile: data });
    }

    if (body.action === "load") {
      const { data, error } = await db.from("game_saves")
        .select("map_id,x,y,direction,updated_at").eq("telegram_id", telegramId).maybeSingle();
      if (error) throw error;
      return json({ save: data ?? null });
    }

    if (body.action === "sync") {
      const { x, y, map_id = "desert", direction = "down" } = body;
      if (!Number.isFinite(x) || !Number.isFinite(y) || Math.abs(x) > 100_000 || Math.abs(y) > 100_000 ||
          map_id !== "desert" || !directions.has(direction)) {
        return json({ error: "Invalid presence data" }, 400);
      }
      const { data: profile, error: profileError } = await db.from("profiles")
        .select("username").eq("telegram_id", telegramId).single();
      if (profileError) throw profileError;
      const { error: presenceError } = await db.from("online_players").upsert({
        telegram_id: telegramId, username: profile.username, map_id, x, y, direction,
        last_seen: new Date().toISOString()
      }, { onConflict: "telegram_id" });
      if (presenceError) throw presenceError;
      const cutoff = new Date(Date.now() - 20_000).toISOString();
      const { data: players, error: playersError } = await db.from("online_players")
        .select("username,x,y,direction,last_seen")
        .eq("map_id", map_id).neq("telegram_id", telegramId).gt("last_seen", cutoff);
      if (playersError) throw playersError;
      // Удаляем давно забытые записи, чтобы таблица не разрасталась.
      await db.from("online_players").delete()
        .lt("last_seen", new Date(Date.now() - 86_400_000).toISOString());
      return json({ players: players ?? [] });
    }

    if (body.action === "save") {
      const { x, y, map_id = "desert", direction = "down" } = body;
      if (!Number.isFinite(x) || !Number.isFinite(y) || Math.abs(x) > 100_000 || Math.abs(y) > 100_000 ||
          map_id !== "desert" || !directions.has(direction)) {
        return json({ error: "Invalid save data" }, 400);
      }
      const { error } = await db.from("game_saves").upsert({
        telegram_id: telegramId, map_id, x, y, direction, updated_at: new Date().toISOString()
      }, { onConflict: "telegram_id" });
      if (error) throw error;
      return json({ saved: true });
    }

    return json({ error: "Unknown action" }, 400);
  } catch (error) {
    const message = error instanceof Error ? error.message : "Request failed";
    const status = /session|signature|initData|Telegram user/i.test(message) ? 401 : 500;
    if (status === 500) console.error("Stoicism API error:", message);
    return json({ error: status === 401 ? "Telegram authorization failed. Reopen the game from Telegram." : "Server error" }, status);
  }
});