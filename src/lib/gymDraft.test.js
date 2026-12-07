import test from "node:test"
import assert from "node:assert/strict"
import {GYM_DRAFT_KEY,readGymDraft,saveGymDraft,fieldEditsFromSessionStore,mergeHydratedFields} from "./gymDraft.js"
const storage=()=>{const m=new Map();return {getItem:k=>m.get(k)??null,setItem:(k,v)=>m.set(k,v),removeItem:k=>m.delete(k)}}
const now=1795491000000
test("recorded weight-only edit survives storage and can be hydrated",()=>{
 const s=storage();assert.equal(saveGymDraft(s,{sessions:{Mon:{press:{load:"105"}}},sessionDate:"2026-11-23",activeDay:"Mon"},"u",now),true)
 const d=readGymDraft(s,"u",now+1000);assert.equal(d.sessions.Mon.press.load,"105")
 assert.deepEqual(fieldEditsFromSessionStore(d.sessions,{Mon:["press"]}),{Mon_press:{load:"105"}})
})
test("draft belongs only to its user",()=>{
 const s=storage();saveGymDraft(s,{sessions:{Mon:{press:{load:"80"}}}},"A",now)
 assert.equal(readGymDraft(s,"B",now),null)
})
test("invalid JSON and expired snapshots are not restored",()=>{
 const s=storage();s.setItem(GYM_DRAFT_KEY,"{invalid");assert.equal(readGymDraft(s,"u",now),null)
 saveGymDraft(s,{sessions:{}},"u",now-31*86400000);assert.equal(readGymDraft(s,"u",now),null)
})
test("saved cardio, checklist, RPE and custom exercise inputs are retained",()=>{
 const s=storage();saveGymDraft(s,{sessions:{},cardioEntries:{Mon:[{duration:"35",distance:"6.2"}]},
 customExercises:{Mon:[{n:"Cable row",load:"90"}]},checkedItems:{Mon_warmup_0:true},
 sessionRPE:{Mon_ymca:7},pendingChecked:{press:true}},"u",now)
 const x=readGymDraft(s,"u",now)
 assert.equal(x.cardioEntries.Mon[0].duration,"35");assert.equal(x.customExercises.Mon[0].load,"90")
 assert.equal(x.checkedItems.Mon_warmup_0,true);assert.equal(x.sessionRPE.Mon_ymca,7)
})
test("new fields take precedence over older asynchronous session hydration",()=>{
 const current={Mon_press:{load:"105"}},old={Mon_press:{load:"80"},Tue_row:{load:"75"}}
 assert.deepEqual(mergeHydratedFields(current,old),{Mon_press:{load:"105"},Tue_row:{load:"75"}})
})
test("exercise fields are filtered by current program identity",()=>{
 const x=fieldEditsFromSessionStore({Mon:{press:{load:"80"},retired:{load:"30"}}},{Mon:["press"]})
 assert.deepEqual(x,{Mon_press:{load:"80"}})
})
test("storage failures report failure rather than falsely claiming saved",()=>{
 const s={setItem(){throw new Error("quota")}};assert.equal(saveGymDraft(s,{sessions:{}},"u",now),false)
})
test("a missing account cannot overwrite an existing user draft",()=>{
 const s=storage();saveGymDraft(s,{sessions:{Mon:{press:{load:"80"}}}},"u",now)
 assert.equal(saveGymDraft(s,{sessions:{}} ,null,now+1),false)
 assert.equal(readGymDraft(s,"u",now+1).sessions.Mon.press.load,"80")
})
