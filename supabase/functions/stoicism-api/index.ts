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

    const assertNearby = async (targetId: number) => {
      const { data, error } = await db.from("online_players")
        .select("telegram_id,map_id,x,y,last_seen").in("telegram_id",[telegramId,targetId]);
      if (error) throw error;
      const own=data?.find(p=>p.telegram_id===telegramId), target=data?.find(p=>p.telegram_id===targetId);
      if (!own || !target || own.last_seen < new Date(Date.now()-20_000).toISOString() ||
          target.last_seen < new Date(Date.now()-20_000).toISOString() || own.map_id!==target.map_id ||
          Math.hypot(own.x-target.x,own.y-target.y)>180) throw new Error("PLAYER_NOT_NEARBY");
    };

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

    if (body.action === "appearance_save") {
      const a = body.appearance;
      const allowed: Record<string, Set<string>> = {
        gender: new Set(["male","female"]), race: new Set(["human"]),
        skinTone: new Set(["fair","light","olive","tan","brown","dark"]),
        hairStyle: new Set(["short_01","short_02","medium_01","long_01","shaved"]),
        hairColor: new Set(["black","dark_brown","brown","blond","ginger","gray"]),
        facialHair: new Set(["none","stubble","short_beard","full_beard"]),
        facialHairColor: new Set(["black","dark_brown","brown","ginger","gray"])
      };
      if (!a || typeof a !== "object" || Array.isArray(a) ||
          Object.keys(allowed).some(key => !allowed[key].has(a[key])) ||
          (a.gender === "female" && a.facialHair !== "none")) {
        return json({ error: "Некорректные настройки внешности." }, 400);
      }
      const appearance = {
        gender:a.gender, race:a.race, skinTone:a.skinTone,
        hairStyle:a.hairStyle, hairColor:a.hairColor,
        facialHair:a.facialHair, facialHairColor:a.facialHairColor
      };
      const { error } = await db.from("character_states")
        .upsert({ telegram_id:telegramId, appearance }, { onConflict:"telegram_id" });
      if (error) throw error;
      return json({ saved:true, appearance });
    }

    if (body.action === "character_load") {
      const { data, error } = await db.from("character_states").select("inventory,equipment,health,bandages,appearance,updated_at").eq("telegram_id", telegramId).maybeSingle();
      if (error) throw error;
      return json({ character: data ?? null });
    }
    if (body.action === "character_save") {
      const { inventory, equipment, health, bandages } = body;
      const validEquipment = equipment && typeof equipment === "object" &&
        [null,"axe","pickaxe","lehas_staff"].includes(equipment.rightHand) &&
        [null,"axe","pickaxe","lehas_staff"].includes(equipment.leftHand) &&
        [null,"satchel"].includes(equipment.back ?? null) &&
        ((equipment.rightHand === "lehas_staff") === (equipment.leftHand === "lehas_staff")) &&
        ((equipment.rightHand === "pickaxe") === (equipment.leftHand === "pickaxe"));
      const ownsPersonalStaff = (Array.isArray(inventory) && inventory.some((slot:any)=>slot?.item==="lehas_staff")) ||
        equipment?.rightHand === "lehas_staff";
      const expectedSlots = 10 + (ownsPersonalStaff ? 1 : 0) + (equipment?.back === "satchel" ? 5 : 0);
      const validInventory = Array.isArray(inventory) && inventory.length === expectedSlots &&
        inventory.every(slot => slot === null || (slot && typeof slot.item === "string" &&
          /^[a-z_]{2,32}$/.test(slot.item) && Number.isInteger(slot.amount) && slot.amount >= 1 && slot.amount <= 10));
      const healthKeys = ["head","torso","leftArm","rightArm","leftLeg","rightLeg","consciousness","blood"];
      const validHealth = health && healthKeys.every(k => Number.isInteger(health[k]) && health[k] >= 0 && health[k] <= 100);
      const bandageKeys = ["torso","leftArm","rightArm","leftLeg","rightLeg"];
      const validBandages = bandages && bandageKeys.every(k => Array.isArray(bandages[k]) && bandages[k].length <= 20 && bandages[k].every(z => z && Number.isInteger(z.start) && Number.isInteger(z.end) && Number.isInteger(z.ticks) && Number.isInteger(z.maxTicks) && Number.isFinite(z.nextTickAt) && z.start >= 0 && z.end <= 100 && z.end > z.start && z.ticks >= 0 && z.maxTicks >= 1 && z.ticks <= z.maxTicks));
      if (!validInventory || !validEquipment || !validHealth || !validBandages) return json({ error: "Invalid character state" }, 400);
      const {data:previous,error:previousError}=await db.from("character_states").select("inventory,equipment").eq("telegram_id",telegramId).maybeSingle();
      if(previousError) throw previousError;
      const hadPersonalStaff=(previous?.inventory||[]).some((slot:any)=>slot?.item==="lehas_staff") ||
        previous?.equipment?.rightHand==="lehas_staff" || previous?.equipment?.leftHand==="lehas_staff";
      const keepsPersonalStaff=(inventory||[]).some((slot:any)=>slot?.item==="lehas_staff") ||
        equipment.rightHand==="lehas_staff" || equipment.leftHand==="lehas_staff";
      if(hadPersonalStaff && !keepsPersonalStaff) return json({error:"Личный предмет нельзя выбросить."},400);
      const { data, error } = await db.from("character_states").upsert({ telegram_id:telegramId, inventory, equipment, health, bandages, updated_at:new Date().toISOString() }, { onConflict:"telegram_id" }).select("updated_at").single();
      if (error) throw error;
      return json({ saved:true, updated_at:data.updated_at });
    }
    if (body.action === "admin_list_players") {
      const {data:admin,error:adminError}=await db.from("profiles").select("username").eq("telegram_id",telegramId).single();
      if(adminError) throw adminError;
      if(String(admin.username).toLowerCase()!=="zloyminet") return json({error:"Недостаточно прав."},403);
      const {data:players,error}=await db.from("profiles").select("username").not("username","is",null).order("username",{ascending:true}).limit(500);
      if(error) throw error;
      return json({players:(players||[]).filter(p=>p.username)});
    }
    if (body.action === "admin_grant_item" || body.action === "admin_heal_player") {
      const {data:admin,error:adminError}=await db.from("profiles").select("username").eq("telegram_id",telegramId).single();
      if(adminError) throw adminError;
      if(String(admin.username).toLowerCase()!=="zloyminet") return json({error:"Недостаточно прав."},403);
      const username=String(body.username||"").trim();
      if(!/^[A-Za-z]{3,14}$/.test(username)) return json({error:"Укажи ник игрока."},400);
      const {data:target,error:targetError}=await db.from("profiles").select("telegram_id,username").ilike("username",username).maybeSingle();
      if(targetError) throw targetError;
      if(!target) return json({error:"Игрок не найден."},404);
      const {data:state,error:stateError}=await db.from("character_states").select("*").eq("telegram_id",target.telegram_id).maybeSingle();
      if(stateError) throw stateError;
      const emptyHealth={head:100,torso:100,leftArm:100,rightArm:100,leftLeg:100,rightLeg:100,consciousness:100,blood:100};
      if(body.action==="admin_heal_player"){
        const {error}=await db.from("character_states").upsert({
          telegram_id:target.telegram_id,inventory:state?.inventory||Array(10).fill(null),
          equipment:state?.equipment||{rightHand:null,leftHand:null,back:null},
          health:emptyHealth,bandages:{torso:[],leftArm:[],rightArm:[],leftLeg:[],rightLeg:[]},updated_at:new Date().toISOString()
        },{onConflict:"telegram_id"});
        if(error) throw error;
        return json({healed:true,username:target.username});
      }
      const item=String(body.item||"");
      const amount=Number(body.amount||1);
      const allowed=new Set(["stone","branch","straw","rope","wood","bandage","axe","pickaxe","satchel"]);
      if(!allowed.has(item)||!Number.isInteger(amount)||amount<1||amount>50) return json({error:"Недопустимый предмет или количество."},400);
      const slots=[...(state?.inventory||Array(10).fill(null))];
      const ownsStaff=(slots||[]).some((slot:any)=>slot?.item==="lehas_staff")||state?.equipment?.rightHand==="lehas_staff";
      const capacity=10+(ownsStaff?1:0)+(state?.equipment?.back==="satchel"?5:0);
      while(slots.length<capacity) slots.push(null);
      let left=amount;
      for(const slot of slots){if(slot?.item===item&&slot.amount<10){const n=Math.min(left,10-slot.amount);slot.amount+=n;left-=n;if(!left)break;}}
      while(left>0){const index=slots.findIndex(slot=>slot===null);if(index<0)return json({error:"У игрока нет свободного места."},400);const n=Math.min(left,10);slots[index]={item,amount:n};left-=n;}
      const {error}=await db.from("character_states").upsert({
        telegram_id:target.telegram_id,inventory:slots,equipment:state?.equipment||{rightHand:null,leftHand:null,back:null},
        health:state?.health||emptyHealth,bandages:state?.bandages||{torso:[],leftArm:[],rightArm:[],leftLeg:[],rightLeg:[]},updated_at:new Date().toISOString()
      },{onConflict:"telegram_id"});
      if(error) throw error;
      return json({granted:true,username:target.username,item,amount});
    }

    if (body.action === "attack_player") {
      const username=String(body.username||"").trim(), part=String(body.part||"");
      if(!/^[A-Za-z]{3,14}$/.test(username)||!["torso","leftArm","rightArm","leftLeg","rightLeg"].includes(part)) return json({error:"Некорректная цель атаки."},400);
      const {data:target,error:targetError}=await db.from("profiles").select("telegram_id,username").ilike("username",username).maybeSingle();
      if(targetError) throw targetError;
      if(!target||target.telegram_id===telegramId) return json({error:"Игрок не найден."},404);
      const {data:result,error}=await db.rpc("stoicism_attack_player",{p_attacker:telegramId,p_target:target.telegram_id,p_part:part});
      if(error) throw error;
      return json({username:target.username,...result});
    }

    if (body.action === "inspect_player" || body.action === "inspect_health") {
      const username = String(body.username || "").trim();
      if (!/^[A-Za-z]{3,14}$/.test(username)) return json({error:"Игрок не найден."},404);
      const { data: target, error: targetError } = await db.from("profiles").select("telegram_id,username").ilike("username",username).maybeSingle();
      if (targetError) throw targetError;
      if (!target || target.telegram_id === telegramId) return json({error:"Игрок не найден."},404);
      await assertNearby(target.telegram_id);
      const { data: online, error: onlineError } = await db.from("online_players").select("map_id,last_seen").eq("telegram_id",target.telegram_id).gt("last_seen",new Date(Date.now()-20_000).toISOString()).maybeSingle();
      if (onlineError) throw onlineError;
      if (!online || online.map_id !== "desert") return json({error:"Игрок сейчас недоступен."},404);
      const { data: state, error: stateError } = await db.from("character_states").select("inventory,equipment,health").eq("telegram_id",target.telegram_id).maybeSingle();
      if (stateError) throw stateError;
      const c = state ?? {inventory:Array(10).fill(null),equipment:{rightHand:null,leftHand:null},health:{head:100,torso:100,leftArm:100,rightArm:100,leftLeg:100,rightLeg:100,consciousness:100,blood:100}};
      return json({player:{username:target.username,equipment:c.equipment,health:body.action==="inspect_health"?c.health:undefined}});
    }
    if (body.action === "heal_player") {
      const username=String(body.username||"").trim(), part=String(body.part||"");
      if(!/^[A-Za-z]{3,14}$/.test(username)||!["torso","leftArm","rightArm","leftLeg","rightLeg"].includes(part)) return json({error:"Некорректный запрос лечения."},400);
      const {data:target,error:te}=await db.from("profiles").select("telegram_id,username").ilike("username",username).maybeSingle(); if(te) throw te;
      if(!target||target.telegram_id===telegramId) return json({error:"Игрок не найден."},404);
      const {data:result,error}=await db.rpc("stoicism_heal_player",{p_healer:telegramId,p_target:target.telegram_id,p_part:part});
      if(error) throw error;
      return json({username:target.username,...result});
    }

    if (body.action === "trade_list") {
      const {data,error}=await db.from("player_trades").select("id,sender_id,receiver_id,items,sender_accepted,receiver_accepted,status,created_at,expires_at").or(`sender_id.eq.${telegramId},receiver_id.eq.${telegramId}`).eq("status","pending").gt("expires_at",new Date().toISOString()).order("created_at",{ascending:false}).limit(20);
      if(error) throw error;
      const ids=[...new Set((data||[]).map(t=>t.sender_id===telegramId?t.receiver_id:t.sender_id))];
      const {data:profiles,error:pe}=ids.length?await db.from("profiles").select("telegram_id,username").in("telegram_id",ids):{data:[],error:null}; if(pe) throw pe;
      const names=new Map((profiles||[]).map(p=>[p.telegram_id,p.username]));
      return json({trades:(data||[]).map(t=>({id:t.id,username:names.get(t.sender_id===telegramId?t.receiver_id:t.sender_id),incoming:t.receiver_id===telegramId,items:t.items,myAccepted:t.sender_id===telegramId?t.sender_accepted:t.receiver_accepted,otherAccepted:t.sender_id===telegramId?t.receiver_accepted:t.sender_accepted,expiresAt:t.expires_at}))});
    }
    if (body.action === "trade_create") {
      const username=String(body.username||"").trim(), items=body.items;
      if(!/^[A-Za-z]{3,14}$/.test(username)||!items||typeof items!=="object"||Array.isArray(items)||Object.keys(items).length<1||Object.keys(items).length>10) return json({error:"Некорректное предложение обмена."},400);
      for(const [key,amount] of Object.entries(items)) if(!/^[a-z_]{2,32}$/.test(key)||!Number.isInteger(amount)||amount<1||amount>100) return json({error:"Некорректный предмет или количество."},400);
      const {data:target,error:te}=await db.from("profiles").select("telegram_id,username").ilike("username",username).maybeSingle(); if(te) throw te;
      if(!target||target.telegram_id===telegramId) return json({error:"Игрок не найден."},404);
      await assertNearby(target.telegram_id);
      const {data:online,error:oe}=await db.from("online_players").select("map_id,last_seen").eq("telegram_id",target.telegram_id).gt("last_seen",new Date(Date.now()-20_000).toISOString()).maybeSingle(); if(oe) throw oe;
      if(!online||online.map_id!=="desert") return json({error:"Игрок сейчас недоступен."},404);
      const {data:own,error:ie}=await db.from("character_states").select("inventory").eq("telegram_id",telegramId).maybeSingle(); if(ie) throw ie;
      if(Object.prototype.hasOwnProperty.call(items,"lehas_staff")) return json({error:"Личный предмет нельзя передавать."},400);
      for(const [item,amount] of Object.entries(items)){const total=(own?.inventory||[]).reduce((sum,s)=>sum+(s?.item===item?s.amount:0),0);if(total<amount)return json({error:"В инвентаре недостаточно предметов."},400);}
      const {data:trade,error}=await db.from("player_trades").insert({sender_id:telegramId,receiver_id:target.telegram_id,items}).select("id").single(); if(error) throw error;
      return json({created:true,tradeId:trade.id});
    }
    if (body.action === "trade_respond") {
      const tradeId=String(body.tradeId||""), accept=body.accept===true;
      if(!/^[0-9a-f-]{36}$/i.test(tradeId)) return json({error:"Некорректный обмен."},400);
      const {data:trade,error:te}=await db.from("player_trades").select("*").eq("id",tradeId).maybeSingle(); if(te) throw te;
      if(!trade||trade.status!=="pending"||new Date(trade.expires_at).getTime()<Date.now()||![trade.sender_id,trade.receiver_id].includes(telegramId)) return json({error:"Предложение больше недоступно."},404);
      if(!accept){const {error}=await db.from("player_trades").update({status:"cancelled"}).eq("id",tradeId).eq("status","pending");if(error)throw error;return json({cancelled:true});}
      const patch=trade.sender_id===telegramId?{sender_accepted:true}:{receiver_accepted:true};
      const {error:ae}=await db.from("player_trades").update(patch).eq("id",tradeId).eq("status","pending");if(ae)throw ae;
      const {data:accepted,error:re}=await db.from("player_trades").select("sender_accepted,receiver_accepted").eq("id",tradeId).single();if(re)throw re;
      if(accepted.sender_accepted&&accepted.receiver_accepted){const {data:completion,error:ce}=await db.rpc("stoicism_transfer_trade",{p_trade_id:tradeId,p_actor:telegramId});if(ce)throw ce;return json({accepted:true,...completion});}
      return json({accepted:true,completed:false});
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
    const status = /session|signature|initData|Telegram user/i.test(message) ? 401 : /PLAYER_NOT_NEARBY|NO_BANDAGES|NO_INJURY|TRADE_ITEMS_UNAVAILABLE|TRADE_RECEIVER_INVENTORY_FULL|TRADE_EXPIRED|ATTACK_COOLDOWN|INVALID_ATTACK/i.test(message) ? 400 : 500;
    if (status === 500) console.error("Stoicism API error:", message);
    return json({ error: status === 401 ? "Telegram authorization failed. Reopen the game from Telegram." : status === 400 ? "Игрок слишком далеко, нет бинтов или обмен уже недоступен." : "Server error" }, status);
  }
});