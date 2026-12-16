import {deriveMissedWorkCandidates} from "./missedWorkCandidates.js"
import {scoreMissedWorkReceivingDays,AUGUST_EXERCISE_TAXONOMY,getExerciseRelationship} from "./missedWorkCompatibility.js"
const days=["Sun","Mon","Tue","Wed","Thu","Fri","Sat"]
const ms=86400000
const num=d=>Date.parse(String(d||"").slice(0,10)+"T00:00:00Z")/ms
const dateAt=n=>new Date(n*ms).toISOString().slice(0,10)
const dateOf=s=>String(s.date||s.session_date||s.logged_at||"").slice(0,10)
const ids=s=>[...(s.exercises||[]).filter(e=>e&&!e.omitted&&e.completed!==false).map(e=>e.exercise_id||e.id),...(s.tendon_work||[]).map(e=>e.id||e.exercise_id)].filter(Boolean)
const planned=p=>[...(p?.sections||[]).flatMap(s=>(s.ex||[]).map(e=>e.id)),...(p?.tendon||[]).map(e=>e.id)]
const regions=id=>AUGUST_EXERCISE_TAXONOMY[id]?.primary_regions||[]
// Joint labels remain in the injury gate, not muscle-specific scheduling overlap.
const jointLabels=new Set(["elbow","knee","knees","foot","ankle","left_foot","left_knee","patellar_tendon"])
const shared=(a,b)=>regions(a).some(r=>!jointLabels.has(r)&&regions(b).includes(r))
const major=id=>["compound","heavy_compound"].includes(AUGUST_EXERCISE_TAXONOMY[id]?.compound_class)||["high","medium"].includes(AUGUST_EXERCISE_TAXONOMY[id]?.burden)
export function rankRedistribution({sessions=[],today,currentPlan={},currentCardio={},ocState=[],readiness=null,customPlan={}}={}){
 const t=num(today)
 if(!Number.isFinite(t)||dateAt(t)!==today)return []
 const logs=sessions.filter(s=>s&&!s.deleted&&!s.excluded&&!s.is_preview&&s.finalized!==false&&s.status!=="draft"&&num(dateOf(s))<=t)
 const {candidates}=deriveMissedWorkCandidates({sessions:logs,evaluationDate:today})
 const dates=Array.from({length:7},(_,i)=>({date:dateAt(t+i),day:days[new Date((t+i)*ms).getUTCDay()]}))
 const dayIds=d=>[...planned(currentPlan[d.day]),...(customPlan[d.date]||[])]
 const unique=new Map()
 for(const c of candidates){
  const id=c.source_exercise_id
  if(!unique.has(id)||unique.get(id).source_session_date<c.source_session_date)unique.set(id,c)
 }
 return [...unique.values()].map(c=>{
  const id=c.source_exercise_id, source=logs.find(s=>String(s.session_id??s.id)===String(c.source_session_id))
  const later=logs.filter(s=>dateOf(s)>=c.source_session_date&&String(s.session_id??s.id)!==String(c.source_session_id))
  const recovered=later.some(s=>ids(s).some(x=>getExerciseRelationship(id,x)==="exact"))
  const options=scoreMissedWorkReceivingDays({candidate:c,sourceSession:source,currentPlan,currentCardio,receivingDates:dates,ocState}).map(o=>{
   const n=num(o.receiving_date), notes=[], blocks=[...o.hard_exclusions]
   let score=o.score
   if(recovered)blocks.push("matching exercise recorded after omission; verify before adding")
   if(o.action==="add"){
    if(c.confidence_class!=="high")blocks.push("omission not explicitly confirmed as time-limited")
    if(readiness!=="progress")blocks.push("readiness not clear for extra volume")
    const prior=logs.filter(s=>num(dateOf(s))>=n-1&&num(dateOf(s))<=n).flatMap(ids)
    if(prior.some(x=>shared(id,x)&&major(x)))blocks.push("overlapping recorded work within one calendar day")
    const following=dates.find(d=>num(d.date)>n&&dayIds(d).some(x=>shared(id,x)&&major(x)))
    if(following&&num(following.date)-n<=1)blocks.push("overlapping planned work tomorrow ("+following.date+")")
    else if(following&&num(following.date)-n===2){score-=10;notes.push("overlapping planned work in two calendar days")}
    if(dayIds(dates.find(d=>d.date===o.receiving_date)).some(x=>getExerciseRelationship(id,x)==="exact"))blocks.push("matching exercise already planned")
    if((customPlan[o.receiving_date]||[]).some(x=>!regions(x).length))blocks.push("unmapped custom work on receiving day")
   }
   return {...o,score,notes,hard_exclusions:blocks,action:blocks.length?"not_recommended":o.action}
  }).sort((a,b)=>(a.action==="not_recommended")-(b.action==="not_recommended")||(b.action==="use_existing_slot")-(a.action==="use_existing_slot")||b.score-a.score||a.receiving_date.localeCompare(b.receiving_date))
  const best=options.find(o=>o.action!=="not_recommended")||null
  return {id,candidate_id:c.candidate_id,source_date:c.source_session_date,recovered,best,options,decision:recovered?"verify_already_recovered":best?"review_candidate":"drop_or_defer",warning:"Independent alternatives, not a jointly optimized plan. Calendar-day spacing and provisional time budgets are heuristics. No automatic catch-up."}
 })
}
