import React, { useState, useMemo, useRef } from 'react'

const COLORS = {
  bg:"#F6F4FB", card:"#FFFFFF", primary:"#8B7FD6", primarySoft:"#EDEAFA",
  accent:"#7CA8E0", text:"#3E3B4D", muted:"#8B879B", border:"#E9E6F2", star:"#F4B740",
};

const LOCATIONS = ["מצח","רקה ימין","רקה שמאל","עורף","מאחורי העיניים","כל הראש","אחר"];
const HELPED = ["מנוחה","שינה","שתיית מים","אוכל","חושך","שקט","הליכה","מקלחת","תרופה","קפה","אחר"];
const HELP_LABELS = ["","לא עזר","עזר מעט","עזר במידה בינונית","עזר מאוד","פתר כמעט לגמרי"];
const DAY_NAMES = ["ראשון","שני","שלישי","רביעי","חמישי","שישי","שבת"];
const PARTS_ORDER = ["בבוקר","בצהריים","בערב","בלילה"];
const KEY = "headache-journal-entries-v1";

const todayISO = () => new Date().toISOString().slice(0,10);
const loadEntries = () => { try { const r = localStorage.getItem(KEY); return r ? JSON.parse(r) : []; } catch(e){ return []; } };

const emptyEntry = () => ({
  id:null, date:todayISO(), startTime:"", endTime:"", intensity:5,
  locations:[], otherLocation:"", cause:"", helped:[], otherHelped:"", helpAmount:0, notes:"",
});

const intensityColor = (v) => { if(v<=3) return "#7BC79A"; if(v<=6) return "#F4B740"; return "#E8806B"; };
const formatDate = (iso) => new Date(iso+"T00:00:00").toLocaleDateString("he-IL",{day:"numeric",month:"long",year:"numeric"});
const partOfDay = (time) => { if(!time) return null; const h=parseInt(time.split(":")[0],10); if(h>=6&&h<12) return "בבוקר"; if(h>=12&&h<17) return "בצהריים"; if(h>=17&&h<21) return "בערב"; return "בלילה"; };
const fmtDuration = (mins) => { if(mins==null) return "—"; const h=Math.floor(mins/60), m=mins%60; if(h&&m) return `${h} שע׳ ${m} דק׳`; if(h) return `${h} שע׳`; return `${m} דק׳`; };

// --- self-contained SVG trend chart (no external chart library) ---
function TrendChart({ data }) {
  const W=320, H=180, padL=26, padR=10, padT=12, padB=24;
  const innerW=W-padL-padR, innerH=H-padT-padB;
  const n=data.length;
  const x=(i)=> n<=1 ? padL+innerW/2 : padL+(i/(n-1))*innerW;
  const y=(v)=> padT+innerH-(v/10)*innerH;
  const pts=data.map((d,i)=>`${x(i).toFixed(1)},${y(d.value).toFixed(1)}`).join(" ");
  const grid=[0,2,4,6,8,10];
  const labelIdx = n<=1 ? [0] : [...new Set([0, Math.floor((n-1)/2), n-1])];
  return (
    <svg viewBox={`0 0 ${W} ${H}`} width="100%" style={{display:"block"}}>
      {grid.map(g=>(
        <g key={g}>
          <line x1={padL} y1={y(g)} x2={W-padR} y2={y(g)} stroke={COLORS.border} strokeDasharray="3 3" />
          <text x={padL-5} y={y(g)+3} fontSize="10" fill={COLORS.muted} textAnchor="end">{g}</text>
        </g>
      ))}
      <polyline points={pts} fill="none" stroke={COLORS.primary} strokeWidth="2.5" strokeLinejoin="round" strokeLinecap="round" />
      {data.map((d,i)=>(<circle key={i} cx={x(i)} cy={y(d.value)} r="3" fill={COLORS.primary} />))}
      {labelIdx.map(i=>(<text key={i} x={x(i)} y={H-7} fontSize="10" fill={COLORS.muted} textAnchor="middle">{data[i].label}</text>))}
    </svg>
  );
}

export default function App(){
  const [entries,setEntries]=useState(loadEntries);
  const [view,setView]=useState("form");
  const [draft,setDraft]=useState(emptyEntry());
  const [editingId,setEditingId]=useState(null);
  const fileRef=useRef(null);

  const persist=(next)=>{ setEntries(next); try{ localStorage.setItem(KEY,JSON.stringify(next)); }catch(e){ console.error(e); } };

  const sorted=useMemo(()=>[...entries].sort((a,b)=>(b.date+(b.startTime||"00:00")).localeCompare(a.date+(a.startTime||"00:00"))),[entries]);

  const update=(k,v)=>setDraft(d=>({...d,[k]:v}));
  const toggle=(k,val)=>setDraft(d=>({...d,[k]: d[k].includes(val)? d[k].filter(x=>x!==val):[...d[k],val]}));

  const startNew=()=>{ setDraft(emptyEntry()); setEditingId(null); setView("form"); };
  const editEntry=(e)=>{ setDraft({...e}); setEditingId(e.id); setView("form"); };
  const save=()=>{
    if(editingId) persist(entries.map(e=>e.id===editingId?{...draft,id:editingId}:e));
    else persist([...entries,{...draft,id:Date.now()}]);
    setEditingId(null); setView("saved");
  };
  const deleteEntry=(id)=>{ if(window.confirm("למחוק את הדיווח הזה?")) persist(entries.filter(e=>e.id!==id)); };

  // --- גיבוי ושחזור נתונים ---
  const exportData=()=>{
    if(entries.length===0){ alert("אין עדיין דיווחים לגיבוי."); return; }
    const blob=new Blob([JSON.stringify(entries,null,2)],{type:"application/json"});
    const url=URL.createObjectURL(blob);
    const a=document.createElement("a");
    a.href=url; a.download=`גיבוי-יומן-כאבי-ראש-${todayISO()}.json`;
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(()=>URL.revokeObjectURL(url),1000);
  };
  const importData=(file)=>{
    const reader=new FileReader();
    reader.onload=()=>{
      try{
        const data=JSON.parse(reader.result);
        if(!Array.isArray(data)) throw new Error("bad format");
        if(entries.length && !window.confirm("שחזור מקובץ גיבוי יחליף את כל הדיווחים הקיימים. להמשיך?")) return;
        const clean=data.map(e=>({...emptyEntry(),...e,id:e.id||Date.now()+Math.floor(Math.random()*1000)}));
        persist(clean);
        setView("history");
        alert(`הנתונים שוחזרו בהצלחה ✅ (${clean.length} דיווחים)`);
      }catch(err){ alert("הקובץ אינו תקין. ודאי שזהו קובץ גיבוי שיוצא מהאפליקציה."); }
    };
    reader.readAsText(file);
  };

  const stats=useMemo(()=>{
    const n=entries.length; if(n===0) return null;
    const durations=[];
    entries.forEach(e=>{ if(e.startTime&&e.endTime){ const[sh,sm]=e.startTime.split(":").map(Number); const[eh,em]=e.endTime.split(":").map(Number); let mins=eh*60+em-(sh*60+sm); if(mins<0) mins+=1440; durations.push(mins);} });
    const avgDuration=durations.length?Math.round(durations.reduce((a,b)=>a+b,0)/durations.length):null;
    const intensities=entries.map(e=>Number(e.intensity||0));
    const avgIntensity=(intensities.reduce((a,b)=>a+b,0)/n).toFixed(1);
    const maxIntensity=Math.max(...intensities), minIntensity=Math.min(...intensities);
    const causeCount={}; entries.forEach(e=>{const c=(e.cause||"").trim(); if(c) causeCount[c]=(causeCount[c]||0)+1;});
    const recurringCauses=Object.entries(causeCount).filter(([,c])=>c>=2).sort((a,b)=>b[1]-a[1]).slice(0,4);
    const helpStat={};
    entries.forEach(e=>(e.helped||[]).forEach(h=>{ const lab=h==="אחר"&&e.otherHelped?e.otherHelped:h; if(!helpStat[lab]) helpStat[lab]={count:0,sum:0,rated:0}; helpStat[lab].count++; if(e.helpAmount>0){helpStat[lab].sum+=e.helpAmount; helpStat[lab].rated++;} }));
    const helpArr=Object.entries(helpStat).map(([lab,s])=>({lab,count:s.count,avg:s.rated?s.sum/s.rated:0,rated:s.rated}));
    const topHelp=[...helpArr].sort((a,b)=>b.count-a.count).slice(0,4);
    const barelyHelped=helpArr.filter(x=>x.rated>0&&x.avg<=2).sort((a,b)=>a.avg-b.avg).slice(0,4);
    const dayCount=Array(7).fill(0); entries.forEach(e=>{ if(e.date) dayCount[new Date(e.date+"T00:00:00").getDay()]++; });
    const partCount={בבוקר:0,בצהריים:0,בערב:0,בלילה:0}; entries.forEach(e=>{const p=partOfDay(e.startTime); if(p) partCount[p]++;});
    const chrono=[...entries].sort((a,b)=>(a.date+(a.startTime||"00:00")).localeCompare(b.date+(b.startTime||"00:00")));
    const trendData=chrono.map((e,i)=>{const d=new Date(e.date+"T00:00:00"); return {idx:i+1,label:`${d.getDate()}.${d.getMonth()+1}`,value:Number(e.intensity||0)};});
    let trendDir=null;
    if(trendData.length>=4){ const half=Math.floor(trendData.length/2); const fa=trendData.slice(0,half).reduce((s,p)=>s+p.value,0)/half; const sa=trendData.slice(-half).reduce((s,p)=>s+p.value,0)/half; const diff=sa-fa; trendDir=diff>=1?"rise":diff<=-1?"fall":"stable"; }
    const patterns=[];
    if(n>=5){
      const partArr=Object.entries(partCount).filter(([,c])=>c>0).sort((a,b)=>b[1]-a[1]);
      const totalParts=partArr.reduce((s,[,c])=>s+c,0);
      if(partArr.length&&totalParts&&partArr[0][1]/totalParts>=0.4) patterns.push(`רוב כאבי הראש החלו ${partArr[0][0]}.`);
      const maxDay=Math.max(...dayCount);
      if(maxDay>=2&&maxDay/n>=0.3) patterns.push(`כאבי ראש רבים החלו ביום ${DAY_NAMES[dayCount.indexOf(maxDay)]}.`);
      if(recurringCauses.length&&recurringCauses[0][1]>=3) patterns.push(`"${recurringCauses[0][0]}" הוזכר/ה פעמים רבות כסיבה משוערת.`);
      if(topHelp.length&&topHelp[0].count>=3) patterns.push(`${topHelp[0].lab} היה הדבר שעזר בתדירות הגבוהה ביותר.`);
      if(Number(avgIntensity)>=7) patterns.push(`עוצמת הכאב הממוצעת גבוהה יחסית (${avgIntensity} מתוך 10).`);
    }
    const now=new Date(); const ym=`${now.getFullYear()}-${String(now.getMonth()+1).padStart(2,"0")}`;
    const thisMonth=entries.filter(e=>e.date&&e.date.startsWith(ym)).length;
    return {n,avgDuration,avgIntensity,maxIntensity,minIntensity,recurringCauses,topHelp,barelyHelped,dayCount,partCount,patterns,thisMonth,trendData,trendDir};
  },[entries]);

  const wrap={direction:"rtl",fontFamily:"'Rubik','Heebo',sans-serif",background:COLORS.bg,color:COLORS.text,minHeight:"100vh",maxWidth:480,margin:"0 auto",padding:"0 0 90px"};
  const card={background:COLORS.card,borderRadius:20,padding:18,marginBottom:16,boxShadow:"0 4px 18px rgba(139,127,214,0.08)"};
  const label={fontSize:15,fontWeight:500,marginBottom:10,color:COLORS.text};
  const sub={fontSize:13,color:COLORS.muted,marginBottom:12,fontWeight:400};
  const sectionTitle={fontSize:16.5,fontWeight:600,margin:"20px 2px 12px",color:COLORS.text};
  const chip=(active)=>({padding:"9px 16px",borderRadius:14,border:`1.5px solid ${active?COLORS.primary:COLORS.border}`,background:active?COLORS.primary:"#fff",color:active?"#fff":COLORS.text,fontSize:14,cursor:"pointer",fontFamily:"inherit"});
  const input={width:"100%",padding:"12px 14px",borderRadius:14,border:`1.5px solid ${COLORS.border}`,fontSize:15,fontFamily:"inherit",color:COLORS.text,background:"#FCFBFE",boxSizing:"border-box",outline:"none"};

  const Header=()=>(
    <div style={{padding:"26px 18px 14px",textAlign:"center"}}>
      <div style={{fontSize:30,marginBottom:4}}>🌙</div>
      <h1 style={{fontSize:24,fontWeight:600,margin:0,color:COLORS.text}}>יומן כאבי ראש</h1>
      <p style={{fontSize:13.5,color:COLORS.muted,marginTop:6,lineHeight:1.5}}>מרחב עדין לעקוב, להבין ולזהות מה עוזר לך</p>
    </div>
  );

  const Nav=()=>{
    const items=[{k:"form",icon:"➕",t:"דיווח"},{k:"history",icon:"📖",t:"היסטוריה"},{k:"insights",icon:"✨",t:"תובנות"}];
    return (
      <div style={{position:"fixed",bottom:0,left:0,right:0,maxWidth:480,margin:"0 auto",background:"#fff",borderTop:`1px solid ${COLORS.border}`,display:"flex",padding:"8px 0 12px",boxShadow:"0 -3px 16px rgba(139,127,214,0.06)"}}>
        {items.map(it=>{ const active=view===it.k||(view==="saved"&&it.k==="form");
          return (<button key={it.k} onClick={()=>it.k==="form"?startNew():setView(it.k)} style={{flex:1,border:"none",background:"none",cursor:"pointer",fontFamily:"inherit",color:active?COLORS.primary:COLORS.muted,fontWeight:active?600:400,fontSize:12,display:"flex",flexDirection:"column",gap:3,alignItems:"center"}}>
            <span style={{fontSize:20,opacity:active?1:0.55}}>{it.icon}</span>{it.t}
          </button>); })}
      </div>
    );
  };

  const ReportEntry=()=>(
    <div style={{padding:"0 16px"}}>
      <h2 style={{fontSize:19,fontWeight:600,margin:"4px 0 16px"}}>{editingId?"עריכת דיווח":"דיווח חדש על כאב ראש"}</h2>
      <div style={card}>
        <div style={label}>📅 תאריך</div>
        <input type="date" style={input} value={draft.date} onChange={e=>update("date",e.target.value)} />
        <div style={{display:"flex",gap:12,marginTop:14}}>
          <div style={{flex:1}}><div style={label}>🕐 שעת התחלה</div><input type="time" style={input} value={draft.startTime} onChange={e=>update("startTime",e.target.value)} /></div>
          <div style={{flex:1}}><div style={label}>🕑 שעת סיום</div><input type="time" style={input} value={draft.endTime} onChange={e=>update("endTime",e.target.value)} /></div>
        </div>
      </div>
      <div style={{...card,background:"linear-gradient(135deg,#fff,#FBFAFF)"}}>
        <div style={label}>📈 עוצמת הכאב</div>
        <div style={sub}>דרגי את עוצמת הכאב מ־0 עד 10</div>
        <div style={{textAlign:"center",marginBottom:10}}>
          <span style={{fontSize:46,fontWeight:600,color:intensityColor(draft.intensity)}}>{draft.intensity}</span>
          <span style={{fontSize:18,color:COLORS.muted}}> / 10</span>
        </div>
        <input type="range" min="0" max="10" value={draft.intensity} onChange={e=>update("intensity",Number(e.target.value))} style={{width:"100%",background:`linear-gradient(to left, ${intensityColor(draft.intensity)} ${draft.intensity*10}%, ${COLORS.border} ${draft.intensity*10}%)`}} />
        <div style={{display:"flex",justifyContent:"space-between",fontSize:11,color:COLORS.muted,marginTop:4}}><span>קל</span><span>חזק מאוד</span></div>
      </div>
      <div style={card}>
        <div style={label}>מיקום הכאב</div>
        <div style={{display:"flex",flexWrap:"wrap",gap:8}}>
          {LOCATIONS.map(loc=>(<button key={loc} onClick={()=>toggle("locations",loc)} style={chip(draft.locations.includes(loc))}>{loc}</button>))}
        </div>
        {draft.locations.includes("אחר")&&(<input style={{...input,marginTop:12}} placeholder="פרטי מיקום אחר…" value={draft.otherLocation} onChange={e=>update("otherLocation",e.target.value)} />)}
      </div>
      <div style={card}>
        <div style={label}>✍️ סיבה משוערת</div>
        <div style={sub}>מה לדעתך גרם או תרם לכאב הראש?</div>
        <textarea style={{...input,minHeight:70,resize:"vertical"}} value={draft.cause} onChange={e=>update("cause",e.target.value)} placeholder="לדוגמה: מעט שינה, מתח, מסך…" />
      </div>
      <div style={card}>
        <div style={label}>מה עזר היום?</div>
        <div style={sub}>ניתן לבחור אחת או יותר</div>
        <div style={{display:"flex",flexWrap:"wrap",gap:8}}>
          {HELPED.map(h=>(<button key={h} onClick={()=>toggle("helped",h)} style={chip(draft.helped.includes(h))}>{h}</button>))}
        </div>
        {draft.helped.includes("אחר")&&(<input style={{...input,marginTop:12}} placeholder="מה עוד עזר?" value={draft.otherHelped} onChange={e=>update("otherHelped",e.target.value)} />)}
      </div>
      <div style={card}>
        <div style={label}>כמה זה עזר?</div>
        <div style={{display:"flex",gap:6,justifyContent:"center",marginBottom:6}}>
          {[1,2,3,4,5].map(s=>(<span key={s} onClick={()=>update("helpAmount",s)} style={{fontSize:32,cursor:"pointer",opacity:s<=draft.helpAmount?1:0.28}}>⭐</span>))}
        </div>
        <div style={{textAlign:"center",fontSize:13.5,color:COLORS.primary,fontWeight:500,minHeight:18}}>{HELP_LABELS[draft.helpAmount]}</div>
      </div>
      <div style={card}>
        <div style={label}>📝 הערות</div>
        <textarea style={{...input,minHeight:60,resize:"vertical"}} value={draft.notes} onChange={e=>update("notes",e.target.value)} placeholder="הערות חופשיות…" />
      </div>
      <button onClick={save} style={{width:"100%",padding:"15px",borderRadius:16,border:"none",background:COLORS.primary,color:"#fff",fontSize:16.5,fontWeight:600,fontFamily:"inherit",cursor:"pointer",boxShadow:"0 6px 16px rgba(139,127,214,0.3)"}}>{editingId?"💾 עדכון הדיווח":"💾 שמירת הדיווח"}</button>
    </div>
  );

  const Saved=()=>(
    <div style={{padding:"40px 24px",textAlign:"center"}}>
      <div style={{width:78,height:78,borderRadius:"50%",background:"#E5F6EE",display:"flex",alignItems:"center",justifyContent:"center",fontSize:40,margin:"0 auto 18px"}}>✅</div>
      <h2 style={{fontSize:21,fontWeight:600,margin:"0 0 8px"}}>הדיווח נשמר בהצלחה</h2>
      <p style={{color:COLORS.muted,fontSize:14.5,marginBottom:28,lineHeight:1.6}}>כל הכבוד על העקביות 💜 כל דיווח עוזר לך לראות את התמונה הגדולה.</p>
      <button onClick={startNew} style={{width:"100%",padding:14,borderRadius:16,border:"none",background:COLORS.primary,color:"#fff",fontSize:15.5,fontWeight:600,fontFamily:"inherit",cursor:"pointer",marginBottom:12}}>➕ דיווח נוסף</button>
      <button onClick={()=>setView("history")} style={{width:"100%",padding:14,borderRadius:16,border:`1.5px solid ${COLORS.primary}`,background:"#fff",color:COLORS.primary,fontSize:15.5,fontWeight:600,fontFamily:"inherit",cursor:"pointer"}}>📖 צפייה בהיסטוריה</button>
    </div>
  );

  const History=()=>(
    <div style={{padding:"0 16px"}}>
      <h2 style={{fontSize:19,fontWeight:600,margin:"4px 0 16px"}}>היסטוריית דיווחים</h2>
      <input ref={fileRef} type="file" accept="application/json,.json" style={{display:"none"}} onChange={e=>{ if(e.target.files&&e.target.files[0]) importData(e.target.files[0]); e.target.value=""; }} />
      <div style={{display:"flex",gap:10,marginBottom:16}}>
        <button onClick={exportData} style={{flex:1,padding:"11px",borderRadius:14,border:`1.5px solid ${COLORS.primary}`,background:COLORS.primarySoft,color:COLORS.primary,fontFamily:"inherit",fontSize:13.5,fontWeight:600,cursor:"pointer"}}>⬇️ גיבוי לקובץ</button>
        <button onClick={()=>fileRef.current&&fileRef.current.click()} style={{flex:1,padding:"11px",borderRadius:14,border:`1.5px solid ${COLORS.border}`,background:"#fff",color:COLORS.text,fontFamily:"inherit",fontSize:13.5,fontWeight:600,cursor:"pointer"}}>⬆️ שחזור מקובץ</button>
      </div>
      {sorted.length===0 ? (
        <div style={{...card,textAlign:"center",padding:36,color:COLORS.muted}}><div style={{fontSize:34,marginBottom:10}}>🗂️</div>עדיין אין דיווחים. הדיווח הראשון שלך יופיע כאן.</div>
      ) : sorted.map(e=>{
        const locs=e.locations.map(l=>l==="אחר"&&e.otherLocation?e.otherLocation:l).join(", ");
        return (
          <div key={e.id} style={card}>
            <div style={{display:"flex",justifyContent:"space-between",alignItems:"center",marginBottom:8}}>
              <span style={{fontSize:14.5,fontWeight:600}}>{formatDate(e.date)}</span>
              <span style={{background:intensityColor(e.intensity),color:"#fff",borderRadius:12,padding:"3px 12px",fontSize:13,fontWeight:600}}>עוצמה {e.intensity}</span>
            </div>
            {(e.startTime||e.endTime)&&(<div style={{fontSize:13,color:COLORS.muted,marginBottom:6}}>🕐 {e.startTime||"—"} {e.endTime?`– ${e.endTime}`:""}</div>)}
            {locs&&<div style={{fontSize:13.5,marginBottom:4}}>📍 {locs}</div>}
            {e.cause&&<div style={{fontSize:13.5,marginBottom:4,color:COLORS.text}}>✍️ {e.cause}</div>}
            {e.helped.length>0&&(<div style={{fontSize:13.5,marginBottom:4}}>🌿 {e.helped.map(h=>h==="אחר"&&e.otherHelped?e.otherHelped:h).join(", ")}{e.helpAmount>0&&<span style={{color:COLORS.star}}> {"⭐".repeat(e.helpAmount)}</span>}</div>)}
            {e.notes&&<div style={{fontSize:13,color:COLORS.muted,marginTop:6}}>📝 {e.notes}</div>}
            <div style={{display:"flex",gap:10,marginTop:12}}>
              <button onClick={()=>editEntry(e)} style={{flex:1,padding:"9px",borderRadius:12,border:`1.5px solid ${COLORS.border}`,background:COLORS.primarySoft,color:COLORS.primary,fontFamily:"inherit",fontSize:13.5,fontWeight:500,cursor:"pointer"}}>✏️ עריכה</button>
              <button onClick={()=>deleteEntry(e.id)} style={{padding:"9px 14px",borderRadius:12,border:`1.5px solid ${COLORS.border}`,background:"#fff",color:COLORS.muted,fontFamily:"inherit",fontSize:13.5,cursor:"pointer"}}>🗑️</button>
            </div>
          </div>
        );
      })}
    </div>
  );

  const StatCard=({value,unit,title,color})=>(
    <div style={{background:"#fff",borderRadius:18,padding:"16px 12px",textAlign:"center",boxShadow:"0 4px 14px rgba(139,127,214,0.07)"}}>
      <div style={{fontSize:26,fontWeight:600,color:color||COLORS.primary,lineHeight:1.1}}>{value}{unit&&<span style={{fontSize:13,color:COLORS.muted,fontWeight:400}}> {unit}</span>}</div>
      <div style={{fontSize:12,color:COLORS.muted,marginTop:5}}>{title}</div>
    </div>
  );

  const BarRow=({name,value,max,color})=>(
    <div style={{display:"flex",alignItems:"center",gap:10,marginBottom:8}}>
      <span style={{width:56,fontSize:13,color:COLORS.text,textAlign:"right",flexShrink:0}}>{name}</span>
      <div style={{flex:1,background:COLORS.primarySoft,borderRadius:8,height:16,overflow:"hidden"}}>
        <div style={{width:max?`${(value/max)*100}%`:0,height:"100%",background:color||COLORS.primary,borderRadius:8,transition:"width .4s"}} />
      </div>
      <span style={{width:22,fontSize:12.5,color:COLORS.muted,flexShrink:0}}>{value}</span>
    </div>
  );

  const Insights=()=>{
    if(!stats){
      return (
        <div style={{padding:"0 16px"}}>
          <h2 style={{fontSize:19,fontWeight:600,margin:"4px 0 6px"}}>✨ תובנות</h2>
          <div style={{...card,textAlign:"center",padding:34,color:COLORS.muted}}>
            <div style={{fontSize:34,marginBottom:12}}>🌱</div>
            <p style={{lineHeight:1.6,margin:0}}>עדיין אין נתונים לניתוח.<br/>לאחר הדיווח הראשון תופיע כאן תמונת מצב מתעדכנת.</p>
          </div>
        </div>
      );
    }
    const maxDay=Math.max(...stats.dayCount,1);
    const maxPart=Math.max(...PARTS_ORDER.map(p=>stats.partCount[p]),1);
    return (
      <div style={{padding:"0 16px"}}>
        <h2 style={{fontSize:19,fontWeight:600,margin:"4px 0 4px"}}>✨ תובנות</h2>
        <p style={{fontSize:12.5,color:COLORS.muted,marginBottom:6,lineHeight:1.5}}>מתעדכן אוטומטית בכל פתיחה, על בסיס {stats.n} הדיווחים שלך. סיכום דפוסים בלבד — לא אבחנה או המלצה רפואית.</p>

        <div style={sectionTitle}>תמונת מצב</div>
        <div style={{display:"grid",gridTemplateColumns:"1fr 1fr",gap:10,marginBottom:6}}>
          <StatCard value={stats.n} title="כאבי ראש שתועדו" />
          <StatCard value={fmtDuration(stats.avgDuration)} title="אורך כאב ממוצע" color={COLORS.accent} />
          <StatCard value={stats.avgIntensity} unit="/ 10" title="עוצמה ממוצעת" color={intensityColor(stats.avgIntensity)} />
          <StatCard value={stats.thisMonth} title="אירועים החודש" />
          <StatCard value={stats.maxIntensity} unit="/ 10" title="הכאב החזק ביותר" color={intensityColor(stats.maxIntensity)} />
          <StatCard value={stats.minIntensity} unit="/ 10" title="הכאב הקל ביותר" color={intensityColor(stats.minIntensity)} />
        </div>

        {stats.trendData.length>=2&&(
          <React.Fragment>
            <div style={sectionTitle}>מגמת עוצמה לאורך זמן</div>
            <div style={card}>
              {stats.trendDir&&(
                <div style={{fontSize:13.5,color:COLORS.muted,marginBottom:10,lineHeight:1.5}}>
                  {stats.trendDir==="rise"&&"במבט כללי, עוצמת הכאב נוטה לעלות לאורך הזמן."}
                  {stats.trendDir==="fall"&&"במבט כללי, עוצמת הכאב נוטה לרדת לאורך הזמן."}
                  {stats.trendDir==="stable"&&"עוצמת הכאב נשארת יחסית יציבה לאורך הזמן."}
                </div>
              )}
              <TrendChart data={stats.trendData} />
              <div style={{fontSize:11.5,color:COLORS.muted,textAlign:"center",marginTop:6}}>לפי סדר הדיווחים · עוצמה 0–10</div>
            </div>
          </React.Fragment>
        )}

        <div style={sectionTitle}>מה חזר על עצמו?</div>
        <div style={card}>
          <div style={{fontSize:14,fontWeight:600,marginBottom:8}}>✍️ סיבות משוערות חוזרות</div>
          {stats.recurringCauses.length? stats.recurringCauses.map(([c,n])=>(<div key={c} style={{fontSize:14,marginBottom:4}}>• {c} <span style={{color:COLORS.muted}}>({n})</span></div>)) : <div style={{fontSize:13.5,color:COLORS.muted}}>עדיין אין סיבה שחזרה יותר מפעם אחת.</div>}
        </div>
        <div style={card}>
          <div style={{fontSize:14,fontWeight:600,marginBottom:8}}>🌿 הדברים שעזרו הכי הרבה</div>
          {stats.topHelp.length? stats.topHelp.map(h=>(<div key={h.lab} style={{fontSize:14,marginBottom:4}}>• {h.lab} <span style={{color:COLORS.muted}}>({h.count})</span>{h.avg>0&&<span style={{color:COLORS.star}}> {"⭐".repeat(Math.round(h.avg))}</span>}</div>)) : <div style={{fontSize:13.5,color:COLORS.muted}}>טרם נרשם מה שעזר.</div>}
        </div>
        {stats.barelyHelped.length>0&&(
          <div style={card}>
            <div style={{fontSize:14,fontWeight:600,marginBottom:8}}>💤 דברים שכמעט לא עזרו</div>
            {stats.barelyHelped.map(h=>(<div key={h.lab} style={{fontSize:14,marginBottom:4}}>• {h.lab} <span style={{color:COLORS.muted}}>(דירוג ממוצע {h.avg.toFixed(1)})</span></div>))}
          </div>
        )}

        <div style={sectionTitle}>מתי זה קרה?</div>
        <div style={card}>
          <div style={{fontSize:14,fontWeight:600,marginBottom:12}}>📆 לפי ימי השבוע</div>
          {DAY_NAMES.map((d,i)=>(<BarRow key={d} name={d} value={stats.dayCount[i]} max={maxDay} />))}
        </div>
        <div style={card}>
          <div style={{fontSize:14,fontWeight:600,marginBottom:12}}>🕐 לפי שעות היום</div>
          {PARTS_ORDER.map(p=>(<BarRow key={p} name={p} value={stats.partCount[p]} max={maxPart} color={COLORS.accent} />))}
        </div>

        {stats.patterns.length>0&&(
          <React.Fragment>
            <div style={sectionTitle}>דפוסים שעולים מהנתונים</div>
            <div style={{...card,background:COLORS.primarySoft,border:"none"}}>
              {stats.patterns.map((p,i)=>(<div key={i} style={{fontSize:14.5,marginBottom:8,lineHeight:1.55,color:COLORS.text}}>🔎 {p}</div>))}
            </div>
          </React.Fragment>
        )}

        <div style={{...card,background:"#fff",textAlign:"center",fontSize:12.5,color:COLORS.muted,lineHeight:1.6}}>💜 הסיכום נועד לעזור לך לזהות דפוסים לאורך זמן בלבד. הוא אינו אבחנה ואינו המלצה רפואית. אם כאבי הראש מטרידים, כדאי לשתף את הנתונים עם איש מקצוע רפואי.</div>
      </div>
    );
  };

  return (
    <div style={wrap}>
      {Header()}
      {view==="form"&&ReportEntry()}
      {view==="saved"&&Saved()}
      {view==="history"&&History()}
      {view==="insights"&&Insights()}
      {Nav()}
    </div>
  );
}
