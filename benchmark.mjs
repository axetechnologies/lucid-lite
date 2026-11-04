#!/usr/bin/env node
// Before/after on YOUR model: single-shot vs lucid-lite self-amplified (GSM8K exact-match).
//   BASE=http://127.0.0.1:11434/v1 MODEL=llama3.1 N_ITEMS=15 node benchmark.mjs
const BASE=(process.env.BASE||"http://127.0.0.1:11434/v1").replace(/\/$/,""), MODEL=process.env.MODEL||"llama3.1";
const KEY=process.env.KEY||"none", N=+(process.env.N_ITEMS||15), DRAFTS=+(process.env.DRAFTS||3);
const ask=async(ms,t=0.7)=>(await(await fetch(BASE+"/chat/completions",{method:"POST",headers:{"Content-Type":"application/json",Authorization:`Bearer ${KEY}`},body:JSON.stringify({model:MODEL,messages:ms,temperature:t,max_tokens:1024})})).json()).choices?.[0]?.message?.content??"";
const num=s=>{const m=(String(s??"").match(/-?[0-9][0-9,]*/g)||[]);return m.length?m[m.length-1].replace(/,/g,""):null;};
const tryAsk=async(ms,t)=>{try{return await ask(ms,t);}catch{return "";}};
async function amp(q){const sys="Solve step by step, then end with: FINAL: <number>.";const d=[];for(let i=0;i<DRAFTS;i++)d.push(await ask([{role:"system",content:sys},{role:"user",content:q}],i?0.8:0.3));const vp=`Problem:\n${q}\n\nCandidates:\n${d.map((x,i)=>`[${i+1}] ${x}`).join("\n\n")}\n\nPick the correct FINAL number. JSON only: {"final":"<n>"}`;try{return JSON.parse((await ask([{role:"user",content:vp}],0)).match(/\{[\s\S]*\}/)[0]).final;}catch{return d[0];}}
const data=(await(await fetch("https://raw.githubusercontent.com/openai/grade-school-math/master/grade_school_math/data/test.jsonl")).text()).trim().split("\n").slice(0,N).map(JSON.parse);
let raw=0,amped=0;for(const{question,answer}of data){const g=answer.match(/####\s*(-?[\d,]+)/)[1].replace(/,/g,"");
  const r=num(await ask([{role:"user",content:question+"\nEnd with: FINAL: <number>."}],0.3));if(r===g)raw++;
  const a=num(await amp(question));if(a===g)amped++;}
console.log(`${MODEL} on GSM8K (n=${N}):  single-shot ${(raw/N*100).toFixed(0)}%  ->  lucid-lite ${(amped/N*100).toFixed(0)}%`);
