#!/usr/bin/env node
// lucid-lite — make any model smarter. A tiny OpenAI-compatible proxy that wraps your model
// with self-consistency + verification: draft a few times, have the model adversarially check
// its own candidates, return the one it can defend. No retraining, no deps, ~120 lines.
//
//   npx lucid-lite                      # starts on http://127.0.0.1:8900/v1
//   point any tool's base_url there, keep YOUR key, model = "<provider>/<model>" or "local"
//
// MIT. (c) AXE Technologies. The full Lucid adds grounding, adapter-blend, memory, audit &
// multi-tenancy — github.com/axetechnologies/lucid-lite
import http from "node:http";

const PORT = +(process.env.LUCID_PORT || 8900);
const LOCAL = process.env.LUCID_LOCAL_BASE || "http://127.0.0.1:11434/v1"; // ollama by default
const MODEL = process.env.LUCID_MODEL || "llama3.1";
const N = +(process.env.LUCID_DRAFTS || 3);
const ALWAYS = process.env.LUCID_ALWAYS === "1";
const PROVIDERS = { openai:"https://api.openai.com/v1", openrouter:"https://openrouter.ai/api/v1",
  together:"https://api.together.xyz/v1", groq:"https://api.groq.com/openai/v1",
  deepseek:"https://api.deepseek.com/v1", mistral:"https://api.mistral.ai/v1",
  google:"https://generativelanguage.googleapis.com/v1beta/openai", local:null };
const HARD = ["?","why","how","prove","calculate","solve","code","debug","step","plan","compare","explain"];
const worthIt = p => ALWAYS || (p.length >= 80 && HARD.some(h => p.toLowerCase().includes(h)));

// route: "<provider>/<model>" picks the upstream; your own Authorization key is passed through.
function route(model, auth) {
  const key = (auth||"").replace(/^Bearer /,"").trim() || process.env.LUCID_KEY || "none";
  if (model.includes("/") && PROVIDERS[model.split("/")[0]] !== undefined) {
    const [p, ...m] = model.split("/"); return { base: PROVIDERS[p] || LOCAL, model: m.join("/"), key };
  }
  return { base: LOCAL, model: model === "lucid" ? MODEL : model, key };
}
const ask = async (u, messages, temperature=0.7, max_tokens=1024) =>
  (await (await fetch(u.base.replace(/\/$/,"")+"/chat/completions", { method:"POST",
    headers:{ "Content-Type":"application/json", Authorization:`Bearer ${u.key}` },
    body: JSON.stringify({ model:u.model, messages, temperature, max_tokens, stream:false }) })).json())
    .choices?.[0]?.message?.content ?? "";

async function amplify(prompt, m) {
  const sys = "Answer. Think step by step, then end with exactly: FINAL: <answer>.";
  const drafts = [];
  for (let i=0;i<N;i++) try { drafts.push(await ask(m, [{role:"system",content:sys},{role:"user",content:prompt}], i?0.8:0.3)); } catch(e){ drafts.push(`[error ${e}]`); }
  const cand = drafts.map((d,i)=>`[Candidate ${i+1}]\n${d}`).join("\n\n");
  const vp = `Problem:\n${prompt}\n\nCandidates:\n${cand}\n\nYou are an adversarial verifier. Choose the single correct FINAL answer the candidates best support; check reasoning for errors. Respond as strict JSON only:\n{"final":"<answer>","verified":true|false,"confidence":0.0-1.0,"why":"<one line>"}`;
  let o = { final: drafts[0], verified:null, confidence:null };
  try { o = { ...o, ...JSON.parse((await ask(m, [{role:"user",content:vp}], 0, 512)).match(/\{[\s\S]*\}/)?.[0] || "{}") }; } catch {}
  return o;
}
const send = (res, c, b) => { const s=JSON.stringify(b); res.writeHead(c,{ "Content-Type":"application/json","Content-Length":Buffer.byteLength(s) }); res.end(s); };
const oai = (model, content, lucid) => ({ id:`lucid-${Date.now()}`, object:"chat.completion", created:(Date.now()/1e3)|0, model:`lucid/${model}`, choices:[{ index:0, message:{ role:"assistant", content }, finish_reason:"stop" }], usage:{}, lucid });

http.createServer((req,res)=>{
  if (req.method==="GET") return send(res,200,{ ok:true, object:"list", data:[{ id:`lucid/${MODEL}`, object:"model" }] });
  if (!req.url.replace(/\/$/,"").endsWith("/chat/completions")) return send(res,404,{ error:"only /v1/chat/completions" });
  let body=""; req.on("data",c=>body+=c); req.on("end", async ()=>{
    let r; try { r=JSON.parse(body||"{}"); } catch { return send(res,400,{ error:"bad json" }); }
    const prompt=(r.messages||[]).filter(m=>m.role==="user").map(m=>m.content).join("\n");
    const u=route(r.model||MODEL, req.headers.authorization);
    try {
      if (worthIt(prompt)) { const a=await amplify(prompt,u); send(res,200,oai(u.model,String(a.final??""),{ amplified:true, verified:a.verified, confidence:a.confidence, why:a.why })); }
      else send(res,200,oai(u.model, await ask(u, r.messages, r.temperature??0.3, r.max_tokens??1024), { amplified:false }));
    } catch(e){ send(res,200,oai(u.model,`[lucid degraded: ${e}]`,{ amplified:false, verified:null, degraded:true })); }
  });
}).listen(PORT,"127.0.0.1",()=>console.log(`lucid-lite up · http://127.0.0.1:${PORT}/v1 · local=${MODEL} · amplify ${ALWAYS?"always":"adaptive"}`));
