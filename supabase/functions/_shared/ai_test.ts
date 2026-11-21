// Run: deno run --allow-env supabase/functions/_shared/ai_test.ts  (fakes the provider APIs; no key or network needed)
import { extractRecipeWithAi } from './ai.ts';
let captured: { url: string; init: RequestInit } | null = null;
let reply: unknown;
let status = 200;
globalThis.fetch = (async (url: string, init: RequestInit) => {
  captured = { url, init };
  return new Response(JSON.stringify(reply), { status });
}) as typeof fetch;
const draft = { isRecipe: true, title: 'Soup', ingredients: ['water'], instructions: 'Boil', prepTime: null, difficulty: 'Easy',
  confidence: { title: 'high', ingredients: 'low', instructions: 'high', prepTime: 'low' } };
const assert = (c: unknown, m: string) => { if (!c) throw new Error(m); console.log('ok -', m); };

Deno.env.delete('OPENAI_API_KEY'); Deno.env.delete('GEMINI_API_KEY');
try { await extractRecipeWithAi({ hint: 'h' }); assert(false, 'no key'); } catch (e) { assert((e as {code:string}).code === 'ai_not_configured', 'no key -> ai_not_configured'); }

Deno.env.set('GEMINI_API_KEY', 'test-key');
reply = { candidates: [{ finishReason: 'STOP', content: { parts: [{ text: 'thinking...', thought: true }, { text: JSON.stringify(draft) }] } }] };
const out = await extractRecipeWithAi({ hint: 'read this', images: [{ mimeType: 'image/jpeg', base64: 'AAAA' }] });
assert(out.title === 'Soup' && out.confidence.ingredients === 'low', 'parses answer and skips thought parts');
const body = JSON.parse(String(captured!.init.body));
assert(captured!.url.endsWith('/models/gemini-3.8-flash:generateContent'), 'default model endpoint');
assert((captured!.init.headers as Record<string,string>)['x-goog-api-key'] === 'test-key', 'key sent in header, not URL');
assert(!captured!.url.includes('test-key'), 'key not in URL');
assert(body.contents[0].parts[1].inlineData.mimeType === 'image/jpeg', 'image sent inline');
assert(body.generationConfig.responseFormat.text.mimeType === 'APPLICATION_JSON', 'structured output requested');
assert(body.systemInstruction.parts[0].text.includes('cookbook'), 'system prompt sent');

reply = { promptFeedback: { blockReason: 'SAFETY' } };
try { await extractRecipeWithAi({ hint: 'h' }); } catch (e) { assert((e as {code:string}).code === 'not_a_recipe', 'blocked prompt -> not_a_recipe'); }
status = 429; reply = { error: {} };
const tried: string[] = [];
const realFetch = globalThis.fetch;
globalThis.fetch = (async (url: string, init: RequestInit) => { tried.push(url.split('/models/')[1]?.split(':')[0]); return realFetch(url, init); }) as typeof fetch;
try { await extractRecipeWithAi({ hint: 'h' }); } catch (e) { assert((e as {code:string}).code === 'ai_busy', 'all models busy -> ai_busy'); }
assert(tried.join(',') === 'gemini-3.8-flash,gemini-3.5-flash-lite,gemini-3.6-flash', 'busy model falls through to the next ones');
globalThis.fetch = realFetch;
// First model overloaded (503), second answers.
let calls = 0;
globalThis.fetch = (async () => (++calls === 1
  ? new Response('{"error":{"code":503}}', { status: 503 })
  : new Response(JSON.stringify({ candidates: [{ content: { parts: [{ text: JSON.stringify(draft) }] } }] }), { status: 200 }))) as typeof fetch;
const recovered = await extractRecipeWithAi({ hint: 'h' });
assert(recovered.title === 'Soup' && calls === 2, '503 on first model, second model answers');
// A bad request (400) is not retried.
calls = 0;
globalThis.fetch = (async () => { calls++; return new Response('{}', { status: 400 }); }) as typeof fetch;
try { await extractRecipeWithAi({ hint: 'h' }); } catch (e) { assert((e as {code:string}).code === 'ai_failed' && calls === 1, '400 -> ai_failed without retrying'); }
globalThis.fetch = realFetch;
status = 200;
reply = { candidates: [{ content: { parts: [{ text: 'not json' }] } }] };
try { await extractRecipeWithAi({ hint: 'h' }); } catch (e) { assert((e as {code:string}).code === 'ai_failed', 'bad JSON -> ai_failed'); }

Deno.env.delete('GEMINI_API_KEY'); Deno.env.set('OPENAI_API_KEY', 'sk-test');
reply = { choices: [{ message: { content: JSON.stringify(draft) } }] };
const viaOpenAi = await extractRecipeWithAi({ hint: 'h' });
assert(viaOpenAi.title === 'Soup' && captured!.url.includes('openai.com'), 'falls back to OpenAI when only its key is set');
