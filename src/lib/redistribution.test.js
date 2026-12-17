import test from "node:test"
import assert from "node:assert/strict"
import {rankRedistribution} from "./redistribution.js"
const today="2026-12-16"
const plan={Wed:{topNote:"training"},Thu:{sections:[{ex:[{id:"triceps_pulldown"}]}]},Fri:{sections:[{ex:[{id:"th5"}]}]},Sat:{topNote:"rest"},Sun:{topNote:"rest"}}
const source={session_id:"s1",date:"2026-12-15",day:"Tue",finalized:true,exercises:[],prescription_context:{session_date:"2026-12-15",day:"Tue",prescribed_strength_ids:["th5","triceps_pulldown"]},omission_dispositions:{th5:{reason:"time"},triceps_pulldown:{reason:"time"}}}
const run=(sessions=[source],extra={})=>rankRedistribution({today,sessions,currentPlan:plan,readiness:"progress",...extra})
test("tomorrow overlap blocks addition, two-day gap remains an alternative",()=>{
 const results=run()
 const b=results.find(x=>x.id==="th5"),tr=results.find(x=>x.id==="triceps_pulldown")
 assert.equal(b.options.find(x=>x.receiving_date===today).action,"add")
 assert.equal(tr.options.find(x=>x.receiving_date===today).action,"not_recommended")
 assert.match(tr.options.find(x=>x.receiving_date===today).hard_exclusions.join(" "),/tomorrow/)
 assert.equal(tr.best.action,"use_existing_slot")
})
test("later matching logged exercise blocks repeat catch-up",()=>{
 const r=run([source,{session_id:"s2",date:today,exercises:[{exercise_id:"th5"}]}]).find(x=>x.id==="th5")
 assert.equal(r.recovered,true);assert.equal(r.best,null)
})
test("unknown omissions and unclear readiness cannot authorize addition",()=>{
 const uncertain={...source,omission_dispositions:{}}
 assert.equal(run([uncertain]).find(x=>x.id==="th5").options.find(x=>x.receiving_date===today).action,"not_recommended")
 assert.equal(run([source],{readiness:"hold"}).find(x=>x.id==="th5").options.find(x=>x.receiving_date===today).action,"not_recommended")
})
test("missing record, excluded source and intentional omission do not generate candidates",()=>{
 assert.deepEqual(run([]),[])
 assert.deepEqual(run([{...source,deleted:true}]),[])
 assert.deepEqual(run([{...source,omission_dispositions:{th5:{reason:"intentional"},triceps_pulldown:{reason:"oc_blocked"}}}]),[])
})
