// A prospective desk travels through the optional questions without changing
// the saved desk. The URL fragment stays in the browser. The same path carries
// measurements forward when the browser doesn't allow local storage.
import { deskOk } from './desk.js';
import { readAnswers } from './answers.js';

export function planHash(plan){
  var params = new URLSearchParams({ plan: plan.mode, w: plan.w, d: plan.d, unit: plan.unit });
  Object.keys(plan.answers).forEach(function(k){
    if (plan.answers[k]) params.set(k, plan.answers[k]);
  });
  return '#' + params;
}

export function readPlan(hash){
  if (!hash.startsWith('#plan=') || hash.length > 256) return null;
  var params = new URLSearchParams(hash.slice(1));
  var plan = {
    mode: params.get('plan'), w: Number(params.get('w')), d: Number(params.get('d')),
    unit: params.get('unit'), answers: readAnswers(function(k){ return params.get(k); })
  };
  if (plan.mode !== 'trial' && plan.mode !== 'temporary') return null;
  if (!deskOk(plan) || (plan.unit !== 'cm' && plan.unit !== 'in')) return null;
  return plan;
}
