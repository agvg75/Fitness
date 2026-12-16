import test from "node:test"
import assert from "node:assert/strict"
import { summarizeMuscleBalance } from "./muscleBalance.js"
const today="2026-12-16"
const exercise=(id,sets)=>({id,sets})
const session=(id,exercises,tendonDetails=[])=>({session_id:id,exercises,tendonDetails})
test("direct, compound overlap, rehab and future exposure remain distinct",()=>{
 const result=summarizeMuscleBalance({today,logged:[{date:"2026-12-15",sessions:[session("a",[exercise("th5",3),exercise("th1",4)],[exercise("eccentric_bicep_curl_wed",2)])]}],plan:[{date:"2026-12-18",strength:[exercise("th5",3)]},{date:"2026-12-17",strength:[exercise("th1",2)]}]})
 const b=result.groups.find(g=>g.name==="biceps")
 assert.equal(b.loggedDirect,3);assert.equal(b.loggedOverlap,4);assert.equal(b.loggedRehab,2)
 assert.equal(b.plannedDirect,3);assert.equal(b.nextExposure,"2026-12-17");assert.equal(b.nextDirect,"2026-12-18")
})
test("windows exclude older and future logged data; duplicate session counted once",()=>{
 const a=session("a",[exercise("th5",3)])
 const result=summarizeMuscleBalance({today,logged:[{date:"2026-12-09",sessions:[a]},{date:"2026-12-10",sessions:[a,a]},{date:"2026-12-17",sessions:[a]}],plan:[{date:"2026-12-23",strength:[exercise("th5",9)]}]})
 assert.equal(result.groups[0].loggedDirect,3);assert.equal(result.groups[0].plannedDirect,0)
 assert.deepEqual(result.recordedDates,["2026-12-10"])
})
test("unknown custom and missing set counts are visible, not imputed",()=>{
 const r=summarizeMuscleBalance({today,logged:[{date:today,sessions:[session("a",[exercise("custom",3),exercise("th5",null)])]}]})
 assert.equal(r.unknown.length,2);assert.equal(r.groups[0].loggedDirect,0)
 assert.match(r.warning,/No log means unknown/)
})
test("unilateral work does not become bilateral sets",()=>{
 const r=summarizeMuscleBalance({today,plan:[{date:today,strength:[exercise("t6b",2)]}]})
 assert.equal(r.groups.find(g=>g.name==="left quads").plannedDirect,2)
 assert.equal(r.groups.find(g=>g.name==="quads"),undefined)
})
