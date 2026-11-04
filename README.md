# lucid-lite

**Make any model smarter — in one command, with your own key.**

`lucid-lite` is a tiny (~120-line, zero-dependency) OpenAI-compatible proxy that wraps *any* model —
your local 8B on ollama, or `gpt-4o-mini`, or anything with an OpenAI-compatible endpoint — with
**self-consistency + adversarial self-verification**: it drafts a few times, makes the model
critique its own candidates, and returns the answer it can actually defend, with a confidence and a
one-line rationale. No retraining. No new hardware. No data leaves your machine.

```bash
npx lucid-lite          # http://127.0.0.1:8900/v1   (defaults to your local ollama model)
```
Point any tool's **OpenAI base URL** at `http://127.0.0.1:8900/v1`, keep **your** key, set the model
to `<provider>/<model>` (or `local`). That's it — every hard prompt comes back verified.

## For AI founders shipping on local models
Small local models are cheap and private but make avoidable mistakes. lucid-lite closes a lot of that
gap for free: your 8B drafts a few times and checks itself, so it ships answers it can stand behind.
```bash
LUCID_MODEL=llama3.1 LUCID_ALWAYS=1 npx lucid-lite   # amplify your local model on every call
```

## For people on a budget using API models
Keep paying for the *cheap* tier and make it punch up. BYO key, pick the model, get verification:
- Cursor / Cline / Zed / Continue / OpenWebUI → add a custom OpenAI model, URL = above, key = yours,
  model = `openai/gpt-4o-mini` (or `google/gemini-2.0-flash`, `deepseek/deepseek-chat`, `groq/…`).
- Supported passthroughs: `openai`, `openrouter`, `together`, `groq`, `deepseek`, `mistral`,
  `google`, and any `local` endpoint.

## Does it actually help? (measured, reproducible)
On a **local 8B** (GSM8K, exact-match): single-shot vs lucid-lite self-amplified. Run it yourself:
```bash
node benchmark.mjs            # prints before/after on your own model
```
*(Numbers depend on the model; the win is largest on smaller/local models. See `/benchmark`.)*

## How it works (the whole trick, honestly)
1. **Speculate** — draft N times (one low-temp, the rest diverse).
2. **Verify** — the model adversarially checks all candidates and picks the defensible FINAL answer.
3. **Consensus** — return it with `{verified, confidence, why}`. A dead verifier never fakes a pass.
`meta` is adaptive: trivial prompts pass straight through (cheap), hard ones get the full pipeline.

## Honest limits
Amplification spends extra tokens on *your* key (~4–5× on amplified calls only). Biggest IQ lift on
small/local models; on frontier models the win is reliability + a confidence signal, not raw IQ.

## Lucid Pro
The full **Lucid** (private) adds retrieval-grounding, dynamic LoRA-adapter blending, spaced-repetition
memory, calibrated routing, a tamper-evident audit trail, and multi-tenant isolation — the enterprise
cognition layer. This is the free core. → *AXE Technologies*

MIT © AXE Technologies
