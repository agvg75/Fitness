import test from "node:test"
import assert from "node:assert/strict"
import { inferLoadBasis, makeLoadMetadata, effectiveEnteredLoad, volumeLoad, latestBodyweight, performedReps, recordedSetCount, validLoadEntry, exerciseCheckKey, buildLogSelection } from "./strengthLoad.js"

const ex = (basis,extra={})=>({...makeLoadMetadata(basis),...extra})
const tonnage = (exercise,raw,reps,sets,legacy=Number(raw)) => volumeLoad(exercise,effectiveEnteredLoad(exercise,raw,legacy))*reps*sets

test("old records are never doubled even when exercise names imply dumbbells",()=>{
  assert.equal(tonnage({exercise_name:"Dumbbell curl"},"25",10,3),750)
  assert.equal(tonnage(ex("per_hand"),"25",10,3),1500)
  assert.equal(tonnage(ex("per_side"),"25",10,3),1500)
  assert.equal(tonnage(ex("one_side"),"25",10,3),750)
  assert.equal(tonnage(ex("one_dumbbell"),"25",10,3),750)
  assert.equal(tonnage(ex("total"),"25",10,3),750)
})
test("basis is determined from explicit equipment when possible",()=>{
  assert.equal(inferLoadBasis("Hammer Curl","DB alternating",60),"per_hand")
  assert.equal(inferLoadBasis("Biceps Curl","DB or barbell",80),"unknown")
  assert.equal(inferLoadBasis("Cable Row — Single Arm","Cable",200),"per_side")
  assert.equal(inferLoadBasis("Leg Press — Left Only","Machine",80),"one_side")
  assert.equal(inferLoadBasis("Lat Pulldown","Machine or cable",180),"total")
  assert.equal(inferLoadBasis("Pallof Press","Cable",30),"per_side")
  assert.equal(inferLoadBasis("Weighted pull-up","",25),"added")
  assert.equal(inferLoadBasis("Assisted pull-up","",40),"assisted")
  assert.equal(inferLoadBasis("Pull-ups","Neutral grip","BW"),"bodyweight")
})
test("bodyweight snapshots are dated and never use a future measurement",()=>{
  const bw=latestBodyweight([{date:"2026-12-12",weight_lb:150},{date:"2026-12-17",weight_lb:152},{date:"2026-12-19",weight_lb:160}],"2026-12-18")
  assert.deepEqual(bw,{value:152,date:"2026-12-17"})
  const weighted={...makeLoadMetadata("added",bw),exercise_name:"Pull-up"}
  const assisted={...makeLoadMetadata("assisted",bw),exercise_name:"Pull-up"}
  assert.equal(effectiveEnteredLoad(weighted,"25",25),177)
  assert.equal(effectiveEnteredLoad(assisted,"40",40),112)
  assert.equal(effectiveEnteredLoad(ex("added"),"25",25),null)
  assert.equal(effectiveEnteredLoad({...makeLoadMetadata("bodyweight",bw),exercise_name:"Pull-up"},"BW",160),152)
  assert.equal(effectiveEnteredLoad({...makeLoadMetadata("bodyweight",bw),exercise_name:"Plank"},"BW",160),null)
  assert.equal(validLoadEntry({...assisted,actual:{load:200}}),false)
})
test("performed rep and set counts reject times, ranges, and invalid values",()=>{
  assert.equal(performedReps("8e"),8)
  assert.equal(performedReps("8 each arm"),8)
  assert.equal(performedReps("60s"),null)
  assert.equal(performedReps("2 laps"),null)
  assert.equal(performedReps("8-12"),null)
  assert.equal(recordedSetCount(ex("total",{actual:{sets:"4"}})),4)
  assert.equal(recordedSetCount(ex("total",{actual:{sets:"0"}})),null)
  assert.equal(recordedSetCount({actual:{sets:"4"}},1),1)
  assert.equal(validLoadEntry(ex("unknown",{actual:{load:"25"}})),false)
})
test("review uses actual completion marks, excludes already logged exercises, and is date scoped",()=>{
  const rows=[{id:"a"},{id:"b"},{id:"c"},{id:"d"},{id:"e",venue:"KNR"}]
  const selection=buildLogSelection(rows,{selected:id=>id!=="d",completed:id=>id!=="b",logged:id=>id==="c",completionMode:true,venue:"ymca"})
  assert.deepEqual(selection,{a:true,b:false,c:false,d:false,e:false})
  assert.deepEqual(buildLogSelection(rows,{selected:id=>id!=="d",completed:()=>false,logged:id=>id==="c",completionMode:false,venue:"ymca"}),{a:true,b:true,c:false,d:false,e:false})
  assert.notEqual(exerciseCheckKey("2026-12-17","Thu","completed","a"),exerciseCheckKey("2026-12-24","Thu","completed","a"))
})
