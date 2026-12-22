// Chattens server. Hemligheter: ANTHROPIC_API_KEY (läggs in i Supabase, aldrig i koden).
import { createClient } from "npm:@supabase/supabase-js@2";
import { ideas, queries, runChat } from "./core.js";
import { normalize } from "./ops.js";
const env = (k: string, d = "") => Deno.env.get(k) || d;
const PER_USER = +env("CHAT_PER_USER_DAY", "60"), TOTAL = +env("CHAT_TOTAL_DAY", "250"), MODEL = env("CHAT_MODEL", "claude-sonnet-5-6"), FAST = env("CHAT_FAST_MODEL", "claude-haiku-5-5");
const cors = { "Access-Control-Allow-Origin": env("SITE_ORIGIN", "*"), "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type", "Access-Control-Allow-Methods": "POST, OPTIONS" };
const send = (o: unknown, status = 200) => new Response(JSON.stringify(o), { status, headers: { ...cors, "Content-Type": "application/json" } });
const timeout = (ms: number) => AbortSignal.timeout(ms);

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
  if (req.method !== "POST") return send({ error: "Fel metod" }, 405);
  try {
    const t0 = Date.now(), auth = req.headers.get("Authorization") || "";
    const me = createClient(env("SUPABASE_URL"), env("SUPABASE_ANON_KEY"), { global: { headers: { Authorization: auth } }, auth: { persistSession: false } });
    const admin = createClient(env("SUPABASE_URL"), env("SUPABASE_SERVICE_ROLE_KEY"), { auth: { persistSession: false } });
    const { data: u } = await me.auth.getUser(auth.replace(/^Bearer /, ""));
    if (!u?.user) return send({ error: "Logga in igen för att använda chatten." }, 401);
    const body = await req.json(), message = String(body.message || "").trim().slice(0, 2000), id = String(body.trip_id || ""), mode = String(body.mode || "chat");
    if ((mode === "chat" && !message) || !/^[0-9a-f-]{36}$/.test(id)) return send({ error: "Skriv vad du vill ändra." }, 400);
    const { data: role } = await me.rpc("trip_role", { t: id });
    if (role !== "owner" && role !== "editor") return send({ error: "Du kan inte ändra den här resan." }, 403);
    const { data: row } = await me.from("trips").select("data,rev").eq("id", id).single();
    if (!row) return send({ error: "Hittar inte resan." }, 404);
    if (!env("ANTHROPIC_API_KEY")) return send({ error: "Chatten är inte påkopplad än." }, 503);
    const { data: ok } = await admin.rpc("take_chat", { u: u.user.id, per_user: PER_USER, total: TOTAL });
    if (!ok) return send({ error: "Dagens chattgräns är nådd. Du kan fortfarande ändra i planeraren, och chatten öppnar igen i morgon." }, 429);
    const { data: hist } = await admin.from("chat_messages").select("role,body").eq("trip_id", id).order("id", { ascending: false }).limit(8);
    const callModel = async (p: { system: string; tools: unknown[]; messages: unknown[]; fast?: boolean }) => {
      for (let i = 0; ; i++) {
        const r = await fetch("https://api.anthropic.com/v1/messages", { method: "POST", signal: timeout(Math.max(1000, t0 + 135000 - Date.now())), headers: { "x-api-key": env("ANTHROPIC_API_KEY"), "anthropic-version": "2023-06-01", "content-type": "application/json" },
          body: JSON.stringify({ model: p.fast ? FAST : MODEL, max_tokens: 12000, ...(p.fast ? { output_config: { effort: "low" } } : {}), system: [{ type: "text", text: p.system, cache_control: { type: "ephemeral" } }], tools: p.tools, messages: p.messages }) });
        if (r.ok) return await r.json();
        console.error("anthropic", r.status, (await r.text()).slice(0, 500));
        if (i >= 1 || ![429, 500, 502, 503, 529].includes(r.status)) throw new Error("MODEL");
        await new Promise((s) => setTimeout(s, 1500));
      }
    };
    if (mode === "ideas" || mode === "queries") {
      const trip = normalize(row.data);
      const o = mode === "ideas" ? await ideas({ trip, stop: body.stop || null, wish: message, seen: Array.isArray(body.seen) ? body.seen : [], callModel }) : await queries({ trip, callModel });
      await admin.rpc("add_tokens", { u: u.user.id, i: o.tin, o: o.tout });
      return send(o);
    }
    const get = async (url: string, init: RequestInit) => { const r = await fetch(url, { ...init, signal: timeout(9000) }); if (!r.ok) throw new Error(String(r.status)); return r.json(); };
    const onWish = async (w: string) => { const { error } = await admin.from("wishes").insert({ user_id: u.user.id, trip_id: id, body: w }); if (error) throw error; };
    const out = await runChat({ trip: normalize(row.data), history: (hist || []).reverse(), message, callModel, get, onWish, deadline: t0 + 85000 });
    await admin.rpc("add_tokens", { u: u.user.id, i: out.tin, o: out.tout });
    let rev = row.rev;
    if (out.changed.length) {
      const { data: r, error } = await me.rpc("save_trip", { t: id, d: out.trip, base: row.rev, note: message.slice(0, 200) });
      if (error) return send({ error: /KONFLIKT/.test(error.message) ? "Någon annan ändrade resan samtidigt. Skicka igen, så utgår jag från den nya versionen." : "Kunde inte spara ändringen. Försök igen.", reload: true }, 409);
      rev = r;
    }
    await admin.from("chat_messages").insert([{ trip_id: id, user_id: u.user.id, role: "user", body: message }, { trip_id: id, role: "assistant", body: out.text.slice(0, 4000) }]);
    return send({ text: out.text, changed: out.changed, trip: out.trip, rev });
  } catch (e) {
    console.error(e);
    return send({ error: "Chatten svarar inte just nu. Inget har ändrats. Försök igen om en stund.", reload: true }, 502);
  }
});
