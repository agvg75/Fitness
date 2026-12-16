// Descriptive set accounting, not a hypertrophy or recovery model.
// Direct and overlap classifications are curated for this program's stable IDs.
// No fraction of an indirect set is assumed to equal a direct set.
const profiles = {
  chinups:[["back"],["biceps"]],th10:[["back"],["biceps"]],
  chest_press_machine:[["chest"],["triceps","shoulder"]],incline_chest_press:[["chest"],["triceps","shoulder"]],
  machine_flys:[["chest"],["shoulder"]],f0:[["chest"],["shoulder"]],
  triceps_pulldown:[["triceps"],[]],triceps_overhead:[["triceps"],[]],cable_incline_pushdown:[["triceps"],[]],
  lateral_raise:[["shoulder"],[]],rear_delt_fly:[["shoulder"],["back"]],face_pull_er:[["shoulder"],["back"]],
  th5:[["biceps"],[]],th8:[["elbow flexors"],["biceps","forearm"]],th_alt:[["elbow flexors"],["biceps","forearm"]],
  th1:[["back"],["biceps"]],th2:[["back"],["biceps"]],th_sp:[["shoulder"],["triceps"]],
  th9:[["core"],["forearm"]],th11:[["core"],["hip flexors"]],
  t1:[["glutes"],["hamstrings"]],f4:[["glutes"],["hamstrings"]],
  t_abd:[["hip abductors"],[]],f2:[["hip adductors"],[]],
  t2a:[["quads","glutes"],[]],t2b:[["left quads","left glutes"],[]],
  t_hec:[["hamstrings"],[]],t6b:[["left quads"],[]],f_le:[["quads"],[]],
  f5:[["hamstrings","glutes"],["lower back"]],f5b:[["lower back"],["glutes","hamstrings"]],
  t7:[["core"],[]],t8:[["core"],["hip flexors"]],f7:[["core"],[]],
  arm_pump_curl_wed:[["biceps"],[]],arm_pump_pushdown_wed:[["triceps"],[]],
  eccentric_bicep_curl_wed:[["biceps"],[]],eccentric_biceps_curl:[["biceps"],[]],
  eccentric_lateral_raise_mon:[["shoulder"],[]],eccentric_lateral_raise:[["shoulder"],[]],
  face_pull_band_wed:[["shoulder"],["back"]],face_pull_tendon:[["shoulder"],["back"]],
  eccentric_calf_raise:[["calves"],[]],eccentric_calf_raise_wed:[["calves"],[]],eccentric_calf_lighter:[["calves"],[]],
  tibialis_raise_dorsiflexion:[["shin"],[]],tibialis_raise_wed:[["shin"],[]],tibialis_raise_primer:[["shin"],[]],
  hip_flexor_iso_wed:[["hip flexors"],[]],hip_flexor_isometric:[["hip flexors"],[]],
  tke_patellar:[["quads"],[]],tke_band_wed:[["quads"],[]],pre_run_ankle_primer:[["calves"],[]],
}
const rehabIds=new Set(["arm_pump_curl_wed","arm_pump_pushdown_wed","eccentric_bicep_curl_wed","eccentric_biceps_curl","eccentric_lateral_raise_mon","eccentric_lateral_raise","face_pull_band_wed","face_pull_tendon","eccentric_calf_raise","eccentric_calf_raise_wed","eccentric_calf_lighter","tibialis_raise_dorsiflexion","tibialis_raise_wed","tibialis_raise_primer","hip_flexor_iso_wed","hip_flexor_isometric","tke_patellar","tke_band_wed","pre_run_ankle_primer"])
const dayNum=d=> /^\d{4}-\d{2}-\d{2}$/.test(d||"") ? Date.parse(d+"T00:00:00Z")/86400000 : NaN
const sets=v=> /^\d+$/.test(String(v??"")) && Number.isSafeInteger(Number(v)) && Number(v)>0 ? Number(v):null
export function summarizeMuscleBalance({today,logged=[],plan=[]}={}){
  const target=dayNum(today), groups={}, unknown=[], seen=new Set(), recordedDates=new Set()
  if(!Number.isFinite(target)) return {groups:[],unknown:[],recordedDates:[],warning:"Invalid evaluation date"}
  const group=name=>groups[name]??=( {name,loggedDirect:0,loggedOverlap:0,loggedRehab:0,plannedDirect:0,plannedOverlap:0,plannedRehab:0,lastExposure:null,nextExposure:null,nextDirect:null} )
  const add=(e,date,kind,rehab=false)=>{
    const id=e.id, p=profiles[id], n=sets(e.sets), light=rehab||rehabIds.has(id)
    if(!p||n===null) unknown.push({date,id,name:e.name||id,kind,reason:!p?"unmapped exercise":"unknown set count"})
    if(!p)return
    for(const [i,regions] of p.entries()) for(const name of regions){
      const g=group(name)
      if(kind==="logged"){
        if(n!==null)g[light?"loggedRehab":i===0?"loggedDirect":"loggedOverlap"]+=n
        if(!g.lastExposure||date>g.lastExposure)g.lastExposure=date
      }else{
        if(n!==null)g[light?"plannedRehab":i===0?"plannedDirect":"plannedOverlap"]+=n
        if(!g.nextExposure||date<g.nextExposure)g.nextExposure=date
        if(!light&&i===0&&(!g.nextDirect||date<g.nextDirect))g.nextDirect=date
      }
    }
  }
  for(const day of logged){
    const n=dayNum(day.date)
    if(!(n>=target-6&&n<=target))continue
    for(const session of day.sessions||[]){
      const key=session.session_id!=null?day.date+":"+session.session_id:null
      if(key&&seen.has(key))continue
      if(key)seen.add(key)
      recordedDates.add(day.date)
      for(const e of session.exercises||[])add(e,day.date,"logged")
      for(const e of session.tendonDetails||[])add(e,day.date,"logged",true)
      for(const id of session.legacy_exercise_ids||[])unknown.push({date:day.date,id,kind:"logged",reason:"legacy entry; sets not verified"})
    }
  }
  for(const day of plan){
    const n=dayNum(day.date)
    if(!(n>=target&&n<target+7))continue
    for(const e of day.strength||[])add(e,day.date,"planned")
    for(const e of day.tendon||[])add(e,day.date,"planned",true)
  }
  return {today,groups:Object.values(groups).sort((a,b)=>a.name.localeCompare(b.name)),unknown,recordedDates:[...recordedDates].sort(),warning:"Past 7 calendar days including today; next 7 including today (full plan, not residual sets). Logged counts are documented sets, not effective hypertrophy volume. No log means unknown; indirect, light and unilateral work remain separate. Dates are not recovery clearance. Unknown entries may alter totals."}
}
