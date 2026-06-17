import { useState, useEffect, useCallback } from "react";
import { ComposedChart, LineChart, BarChart, Line, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, ReferenceLine, Area, AreaChart } from "recharts";

const PRESETS = [
  { label: "トヨタ",      symbol: "7203.T",  market: "JP", name: "トヨタ自動車" },
  { label: "ソニー",      symbol: "6758.T",  market: "JP", name: "ソニーグループ" },
  { label: "任天堂",      symbol: "7974.T",  market: "JP", name: "任天堂" },
  { label: "三菱UFJ",    symbol: "8306.T",  market: "JP", name: "三菱UFJフィナンシャル" },
  { label: "キオクシア",  symbol: "285A.T",  market: "JP", name: "キオクシアHD" },
  { label: "Apple",      symbol: "AAPL",    market: "US", name: "Apple Inc." },
  { label: "NVIDIA",     symbol: "NVDA",    market: "US", name: "NVIDIA Corporation" },
  { label: "Tesla",      symbol: "TSLA",    market: "US", name: "Tesla, Inc." },
  { label: "Microsoft",  symbol: "MSFT",    market: "US", name: "Microsoft Corporation" },
  { label: "Amazon",     symbol: "AMZN",    market: "US", name: "Amazon.com, Inc." },
];

const PERIODS = [
  { label: "1ヶ月", value: "1mo" },
  { label: "3ヶ月", value: "3mo" },
  { label: "6ヶ月", value: "6mo" },
  { label: "1年",   value: "1y"  },
];

const PANELS = [
  { key: "macd",  label: "MACD",             color: "#3b82f6" },
  { key: "bb",    label: "ボリンジャー",      color: "#8b5cf6" },
  { key: "vol",   label: "出来高",            color: "#10b981" },
  { key: "stoch", label: "ストキャスティクス", color: "#f97316" },
  { key: "rsi",   label: "RSI",               color: "#06b6d4" },
];

function calcMA(data, n) {
  return data.map((d,i) => ({ ...d, [`ma${n}`]: i<n-1?null:parseFloat((data.slice(i-n+1,i+1).reduce((s,x)=>s+x.close,0)/n).toFixed(2)) }));
}
function calcBB(data, n=20) {
  return data.map((d,i) => {
    if(i<n-1) return {...d,bbUpper:null,bbLower:null,bbMid:null};
    const sl=data.slice(i-n+1,i+1).map(x=>x.close), mean=sl.reduce((s,v)=>s+v,0)/n;
    const std=Math.sqrt(sl.reduce((s,v)=>s+(v-mean)**2,0)/n);
    return {...d,bbUpper:parseFloat((mean+2*std).toFixed(2)),bbLower:parseFloat((mean-2*std).toFixed(2)),bbMid:parseFloat(mean.toFixed(2))};
  });
}
function calcMACD(data,fast=12,slow=26,sig=9) {
  function ema(arr,n){const k=2/(n+1);let e=arr[0];return arr.map((v,i)=>{if(i===0)return e;e=v*k+e*(1-k);return e;});}
  const c=data.map(d=>d.close),ef=ema(c,fast),es=ema(c,slow),ml=ef.map((v,i)=>v-es[i]),sg=ema(ml,sig);
  return data.map((d,i)=>({...d,macd:i<slow-1?null:parseFloat(ml[i].toFixed(3)),macdSig:i<slow+sig-2?null:parseFloat(sg[i].toFixed(3)),macdHist:i<slow+sig-2?null:parseFloat((ml[i]-sg[i]).toFixed(3))}));
}
function calcRSI(data,n=14) {
  return data.map((d,i)=>{
    if(i<n)return{...d,rsi:null};
    let g=0,l=0;for(let j=i-n+1;j<=i;j++){const diff=data[j].close-data[j-1].close;if(diff>0)g+=diff;else l-=diff;}
    return{...d,rsi:parseFloat((100-100/(1+(l===0?100:g/l))).toFixed(1))};
  });
}
function calcStoch(data,k=14,d=3) {
  return data.map((d2,i)=>{
    if(i<k-1)return{...d2,stochK:null,stochD:null};
    const sl=data.slice(i-k+1,i+1),hh=Math.max(...sl.map(x=>x.high)),ll=Math.min(...sl.map(x=>x.low));
    const kVal=hh===ll?50:parseFloat(((d2.close-ll)/(hh-ll)*100).toFixed(1));
    const ds=[];for(let j=Math.max(k-1,i-d+1);j<=i;j++){const s2=data.slice(j-k+1,j+1),h2=Math.max(...s2.map(x=>x.high)),l2=Math.min(...s2.map(x=>x.low));ds.push(h2===l2?50:(data[j].close-l2)/(h2-l2)*100);}
    return{...d2,stochK:kVal,stochD:ds.length?parseFloat((ds.reduce((s,v)=>s+v,0)/ds.length).toFixed(1)):null};
  });
}
function applyIndicators(data){let d=calcMA(calcMA(data,5),25);d=calcBB(d);d=calcMACD(d);d=calcRSI(d);d=calcStoch(d);return d;}
function fp(v,market){if(v==null)return"―";return market==="JP"?`¥${Math.round(v).toLocaleString()}`:`$${v.toFixed(2)}`;}
function fmtD(str){if(!str)return"";const d=new Date(str);return`${d.getMonth()+1}/${d.getDate()}`;}

const TT=({active,payload,label,market})=>{
  if(!active||!payload?.length)return null;
  return(<div style={{background:"#1e293b",border:"1px solid #334155",borderRadius:8,padding:"8px 12px",fontSize:11}}>
    <div style={{color:"#94a3b8",marginBottom:4}}>{label}</div>
    {payload.map((p,i)=>p.value!=null&&<div key={i} style={{color:p.color||"#e2e8f0",fontWeight:600}}>{p.name}: {p.value>10&&market?fp(p.value,market):p.value}</div>)}
  </div>);
};

function Signal({label,value,type}){
  const c={buy:"#22c55e",sell:"#ef4444",neutral:"#94a3b8"}[type];
  return(<div style={{background:c+"22",border:`1px solid ${c}`,borderRadius:8,padding:"8px 10px",textAlign:"center"}}>
    <div style={{fontSize:10,color:"#64748b",marginBottom:3}}>{label}</div>
    <div style={{fontSize:11,fontWeight:700,color:c}}>{value}</div>
  </div>);
}

// ── スキャナー ──────────────────────────────────────────
function Scanner({onSelect}){
  const [stocks,  setStocks]  = useState([]);
  const [loading, setLoading] = useState(false);
  const [error,   setError]   = useState("");
  const [period,  setPeriod]  = useState("day");
  const [thresh,  setThresh]  = useState(3);
  const [scanned, setScanned] = useState(false);

  async function runScan(){
    setLoading(true);setError("");setStocks([]);
    try{
      const res=await fetch("/api/scan");
      const json=await res.json();
      if(json.error)throw new Error(json.error);
      setStocks(json.stocks);setScanned(true);
    }catch(e){setError("スキャン失敗。時間をおいて再試行してください。");}
    finally{setLoading(false);}
  }

  const key={day:"changeDay",week:"changeWeek",month:"changeMonth"}[period];
  const plabel={day:"当日",week:"1週間",month:"1ヶ月"}[period];
  const filtered=stocks.filter(s=>Math.abs(s[key])>=thresh).sort((a,b)=>Math.abs(b[key])-Math.abs(a[key]));
  const risers=filtered.filter(s=>s[key]>0);
  const fallers=filtered.filter(s=>s[key]<0);

  return(
    <div style={{padding:"14px 20px"}}>
      <div style={{background:"#1e293b",borderRadius:10,padding:14,marginBottom:12}}>
        <div style={{fontSize:13,fontWeight:700,color:"#f1f5f9",marginBottom:6}}>⚡ 注目銘柄スキャナー</div>
        <div style={{fontSize:11,color:"#64748b",marginBottom:10}}>日経225主要30銘柄を一括スキャンして大きく動いた銘柄をピックアップします</div>
        <div style={{display:"flex",gap:5,marginBottom:8,flexWrap:"wrap"}}>
          {[["day","当日"],["week","1週間"],["month","1ヶ月"]].map(([k,lb])=>(
            <button key={k} onClick={()=>setPeriod(k)}
              style={{background:period===k?"#3b82f6":"#0f172a",border:`1px solid ${period===k?"#3b82f6":"#334155"}`,borderRadius:6,padding:"5px 14px",color:period===k?"#fff":"#94a3b8",fontSize:12,cursor:"pointer",fontWeight:600}}>{lb}</button>
          ))}
        </div>
        <div style={{display:"flex",alignItems:"center",gap:8,marginBottom:12,flexWrap:"wrap"}}>
          <span style={{fontSize:11,color:"#64748b"}}>閾値:</span>
          {[2,3,5,10].map(v=>(
            <button key={v} onClick={()=>setThresh(v)}
              style={{background:thresh===v?"#f59e0b22":"#0f172a",border:`1px solid ${thresh===v?"#f59e0b":"#334155"}`,borderRadius:6,padding:"3px 10px",color:thresh===v?"#f59e0b":"#64748b",fontSize:11,cursor:"pointer",fontWeight:700}}>±{v}%</button>
          ))}
        </div>
        <button onClick={runScan} disabled={loading}
          style={{width:"100%",background:loading?"#334155":"#3b82f6",border:"none",borderRadius:8,padding:"10px 0",color:loading?"#64748b":"#fff",fontSize:14,fontWeight:700,cursor:loading?"default":"pointer"}}>
          {loading?"スキャン中... (30秒ほどかかります)":"🔍 スキャン開始"}
        </button>
      </div>

      {error&&<div style={{background:"#450a0a",border:"1px solid #ef4444",borderRadius:8,padding:12,color:"#fca5a5",fontSize:13,marginBottom:12}}>{error}</div>}

      {scanned&&!loading&&(
        <>
          <div style={{fontSize:12,color:"#64748b",marginBottom:10}}>
            {plabel}に±{thresh}%以上: <span style={{color:"#f1f5f9",fontWeight:700}}>{filtered.length}件</span>
          </div>
          {risers.length>0&&(
            <div style={{marginBottom:14}}>
              <div style={{fontSize:12,fontWeight:700,color:"#22c55e",marginBottom:8}}>📈 上昇銘柄 ({risers.length}件)</div>
              {risers.map(s=>(
                <button key={s.symbol} onClick={()=>onSelect(s)}
                  style={{width:"100%",background:"#0f172a",border:"1px solid #22c55e33",borderRadius:8,padding:"10px 14px",cursor:"pointer",textAlign:"left",display:"flex",justifyContent:"space-between",alignItems:"center",marginBottom:6}}>
                  <div>
                    <div style={{fontSize:13,fontWeight:700,color:"#f1f5f9"}}>{s.name}</div>
                    <div style={{fontSize:11,color:"#64748b",marginTop:2}}>{s.symbol} · ¥{Math.round(s.current).toLocaleString()}</div>
                  </div>
                  <div style={{textAlign:"right"}}>
                    <div style={{fontSize:16,fontWeight:700,color:"#22c55e"}}>▲{s[key].toFixed(2)}%</div>
                    <div style={{fontSize:10,color:"#64748b"}}>{plabel}</div>
                  </div>
                </button>
              ))}
            </div>
          )}
          {fallers.length>0&&(
            <div>
              <div style={{fontSize:12,fontWeight:700,color:"#ef4444",marginBottom:8}}>📉 下落銘柄 ({fallers.length}件)</div>
              {fallers.map(s=>(
                <button key={s.symbol} onClick={()=>onSelect(s)}
                  style={{width:"100%",background:"#0f172a",border:"1px solid #ef444433",borderRadius:8,padding:"10px 14px",cursor:"pointer",textAlign:"left",display:"flex",justifyContent:"space-between",alignItems:"center",marginBottom:6}}>
                  <div>
                    <div style={{fontSize:13,fontWeight:700,color:"#f1f5f9"}}>{s.name}</div>
                    <div style={{fontSize:11,color:"#64748b",marginTop:2}}>{s.symbol} · ¥{Math.round(s.current).toLocaleString()}</div>
                  </div>
                  <div style={{textAlign:"right"}}>
                    <div style={{fontSize:16,fontWeight:700,color:"#ef4444"}}>▼{Math.abs(s[key]).toFixed(2)}%</div>
                    <div style={{fontSize:10,color:"#64748b"}}>{plabel}</div>
                  </div>
                </button>
              ))}
            </div>
          )}
          {filtered.length===0&&<div style={{textAlign:"center",color:"#475569",padding:40,fontSize:13}}>±{thresh}%以上動いた銘柄はありませんでした</div>}
        </>
      )}
    </div>
  );
}

// ── メイン ──────────────────────────────────────────────
export default function App() {
  const [tab,        setTab]       = useState("chart");
  const [selected,   setSelected]  = useState(null);
  const [periodIdx,  setPeriodIdx] = useState(1);
  const [rawData,    setRawData]   = useState([]);
  const [metaInfo,   setMetaInfo]  = useState(null);
  const [loading,    setLoading]   = useState(false);
  const [error,      setError]     = useState("");
  const [showMA5,    setShowMA5]   = useState(true);
  const [showMA25,   setShowMA25]  = useState(true);
  const [showBB,     setShowBB]    = useState(false);
  const [panels,     setPanels]    = useState({macd:true,bb:false,vol:true,stoch:false,rsi:false});
  const [customInput,setCustomInput]=useState("");

  const period=PERIODS[periodIdx];

  const fetchStock=useCallback(async(preset)=>{
    if(!preset)return;
    setLoading(true);setError("");setRawData([]);setMetaInfo(null);
    try{
      const res=await fetch(`/api/stock?symbol=${preset.symbol}&period=${period.value}`);
      const json=await res.json();
      if(json.error)throw new Error(json.error);
      setRawData(json.rows);setMetaInfo(json.meta);
    }catch(e){setError("データ取得失敗。時間をおいて再試行してください。");}
    finally{setLoading(false);}
  },[period]);

  useEffect(()=>{if(selected)fetchStock(selected);},[selected,periodIdx]);

  const data=applyIndicators(rawData);
  const first=data[0]?.close,last=data[data.length-1]?.close;
  const change=first&&last?((last-first)/first*100):null;
  const isUp=(change??0)>=0;
  const minY=data.length?Math.min(...data.map(d=>d.bbLower??d.low))*0.995:0;
  const maxY=data.length?Math.max(...data.map(d=>d.bbUpper??d.high))*1.005:0;
  const lr=data[data.length-1];
  const rsiSig=lr?.rsi>70?{v:"買われすぎ",t:"sell"}:lr?.rsi<30?{v:"売られすぎ",t:"buy"}:{v:"中立",t:"neutral"};
  const macdSig=lr?.macd>lr?.macdSig?{v:"上昇",t:"buy"}:{v:"下降",t:"sell"};
  const stochSig=lr?.stochK>80?{v:"買われすぎ",t:"sell"}:lr?.stochK<20?{v:"売られすぎ",t:"buy"}:{v:"中立",t:"neutral"};
  const trendSig=isUp?{v:"上昇",t:"buy"}:{v:"下降",t:"sell"};
  const togglePanel=key=>setPanels(p=>({...p,[key]:!p[key]}));

  function selectStock(s){
    const market=s.symbol?.endsWith(".T")?"JP":"US";
    setSelected({...s,market:s.market||market});
    setTab("chart");
  }
  function searchCustom(){
    if(!customInput.trim())return;
    const sym=customInput.trim().toUpperCase();
    const market=sym.endsWith(".T")?"JP":"US";
    setSelected({label:sym,symbol:sym,market,name:sym});
    setCustomInput("");
  }

  return(
    <div style={{minHeight:"100vh",background:"#0f172a",color:"#e2e8f0",fontFamily:"'Hiragino Sans','Meiryo',sans-serif"}}>

      {/* ヘッダー */}
      <div style={{background:"#1e293b",borderBottom:"1px solid #334155",padding:"14px 20px"}}>
        <div style={{fontSize:17,fontWeight:700,color:"#f1f5f9"}}>📈 株価テクニカル分析</div>
        <div style={{fontSize:10,color:"#94a3b8",marginTop:2}}>日本株・米国株対応 / 投資助言ではありません</div>
        <div style={{display:"flex",gap:6,marginTop:10}}>
          {[["chart","📊 チャート"],["scanner","⚡ スキャナー"]].map(([k,lb])=>(
            <button key={k} onClick={()=>setTab(k)}
              style={{background:tab===k?"#3b82f6":"transparent",border:`1px solid ${tab===k?"#3b82f6":"#334155"}`,borderRadius:7,padding:"5px 16px",color:tab===k?"#fff":"#64748b",fontSize:12,cursor:"pointer",fontWeight:700}}>{lb}</button>
          ))}
        </div>
      </div>

      {/* スキャナータブ */}
      {tab==="scanner"&&<Scanner onSelect={selectStock}/>}

      {/* チャートタブ */}
      {tab==="chart"&&(
        <>
          <div style={{padding:"12px 20px",borderBottom:"1px solid #1e293b"}}>
            <div style={{display:"flex",gap:6,marginBottom:10}}>
              <input value={customInput} onChange={e=>setCustomInput(e.target.value)} onKeyDown={e=>e.key==="Enter"&&searchCustom()}
                placeholder="例: 7203.T / AAPL"
                style={{flex:1,background:"#0f172a",border:"1px solid #334155",borderRadius:7,padding:"7px 10px",color:"#f1f5f9",fontSize:13,outline:"none"}}/>
              <button onClick={searchCustom} style={{background:"#3b82f6",border:"none",borderRadius:7,padding:"7px 16px",color:"#fff",fontWeight:700,fontSize:13,cursor:"pointer"}}>検索</button>
            </div>
            <div style={{fontSize:10,color:"#64748b",marginBottom:6}}>🇯🇵 日本株</div>
            <div style={{display:"flex",gap:5,flexWrap:"wrap",marginBottom:8}}>
              {PRESETS.filter(p=>p.market==="JP").map(p=>(
                <button key={p.symbol} onClick={()=>selectStock(p)}
                  style={{background:selected?.symbol===p.symbol?"#3b82f6":"#1e293b",border:"1px solid #334155",borderRadius:6,padding:"5px 11px",color:selected?.symbol===p.symbol?"#fff":"#94a3b8",fontSize:12,cursor:"pointer",fontWeight:600}}>{p.label}</button>
              ))}
            </div>
            <div style={{fontSize:10,color:"#64748b",marginBottom:6}}>🇺🇸 米国株</div>
            <div style={{display:"flex",gap:5,flexWrap:"wrap"}}>
              {PRESETS.filter(p=>p.market==="US").map(p=>(
                <button key={p.symbol} onClick={()=>selectStock(p)}
                  style={{background:selected?.symbol===p.symbol?"#3b82f6":"#1e293b",border:"1px solid #334155",borderRadius:6,padding:"5px 11px",color:selected?.symbol===p.symbol?"#fff":"#94a3b8",fontSize:12,cursor:"pointer",fontWeight:600}}>{p.label}</button>
              ))}
            </div>
          </div>

          {!selected&&!loading&&<div style={{textAlign:"center",color:"#475569",marginTop:60,fontSize:14}}><div style={{fontSize:40}}>📈</div><div style={{marginTop:12}}>銘柄を選んでください</div></div>}
          {loading&&<div style={{textAlign:"center",color:"#64748b",padding:60,fontSize:14}}>データ取得中...</div>}
          {error&&<div style={{margin:"16px 20px",background:"#450a0a",border:"1px solid #ef4444",borderRadius:10,padding:14,color:"#fca5a5",fontSize:13}}>{error}</div>}

          {data.length>0&&!loading&&(
            <div style={{padding:"14px 20px"}}>
              <div style={{marginBottom:12}}>
                <div style={{display:"flex",alignItems:"baseline",gap:8,flexWrap:"wrap"}}>
                  <span style={{fontSize:17,fontWeight:700}}>{metaInfo?.name||selected?.name}</span>
                  <span style={{fontSize:11,color:"#64748b"}}>{selected?.symbol}</span>
                </div>
                <div style={{display:"flex",alignItems:"baseline",gap:10,marginTop:4}}>
                  <span style={{fontSize:26,fontWeight:700}}>{fp(last,selected?.market)}</span>
                  {change!==null&&<span style={{fontSize:14,fontWeight:700,color:isUp?"#22c55e":"#ef4444"}}>{isUp?"▲":"▼"} {Math.abs(change).toFixed(2)}%（{period.label}）</span>}
                </div>
                <div style={{fontSize:11,color:"#64748b",marginTop:4}}>高値 {fp(Math.max(...data.map(d=>d.high)),selected?.market)} ／ 安値 {fp(Math.min(...data.map(d=>d.low)),selected?.market)}</div>
              </div>

              <div style={{display:"grid",gridTemplateColumns:"repeat(4,1fr)",gap:6,marginBottom:14}}>
                <Signal label="トレンド" value={trendSig.v} type={trendSig.t}/>
                <Signal label="MACD" value={macdSig.v} type={macdSig.t}/>
                <Signal label="RSI" value={rsiSig.v} type={rsiSig.t}/>
                <Signal label="ストキャス" value={stochSig.v} type={stochSig.t}/>
              </div>

              <div style={{display:"flex",gap:5,marginBottom:10,flexWrap:"wrap"}}>
                {PERIODS.map((p,i)=><button key={p.label} onClick={()=>setPeriodIdx(i)} style={{background:periodIdx===i?"#3b82f6":"#1e293b",border:"1px solid #334155",borderRadius:6,padding:"4px 12px",color:periodIdx===i?"#fff":"#94a3b8",fontSize:12,cursor:"pointer",fontWeight:600}}>{p.label}</button>)}
              </div>

              <div style={{display:"flex",gap:6,marginBottom:8,flexWrap:"wrap"}}>
                {[["MA5",showMA5,setShowMA5,"#f59e0b"],["MA25",showMA25,setShowMA25,"#8b5cf6"],["BB",showBB,setShowBB,"#a855f7"]].map(([lb,val,setter,color])=>(
                  <button key={lb} onClick={()=>setter(!val)} style={{background:val?color+"33":"#1e293b",border:`1px solid ${val?color:"#334155"}`,borderRadius:6,padding:"3px 10px",color:val?color:"#64748b",fontSize:11,cursor:"pointer",fontWeight:700}}>{lb}</button>
                ))}
              </div>

              <div style={{background:"#1e293b",borderRadius:10,padding:"12px 6px 6px",marginBottom:8}}>
                <div style={{fontSize:11,color:"#64748b",marginLeft:8,marginBottom:4}}>価格チャート（終値）</div>
                <ResponsiveContainer width="100%" height={260}>
                  <ComposedChart data={data} margin={{top:4,right:14,left:0,bottom:4}}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#334155"/>
                    <XAxis dataKey="date" tickFormatter={fmtD} tick={{fill:"#64748b",fontSize:10}} interval="preserveStartEnd"/>
                    <YAxis domain={[minY,maxY]} tick={{fill:"#64748b",fontSize:10}} width={70} tickFormatter={v=>selected?.market==="JP"?`¥${Math.round(v).toLocaleString()}`:`$${v.toFixed(0)}`}/>
                    <Tooltip content={<TT market={selected?.market}/>}/>
                    {showBB&&<><Area type="monotone" dataKey="bbUpper" stroke="#a855f7" strokeWidth={1} fill="#a855f733" name="BB上限" dot={false}/><Area type="monotone" dataKey="bbLower" stroke="#a855f7" strokeWidth={1} fill="#0f172a" name="BB下限" dot={false}/><Line type="monotone" dataKey="bbMid" stroke="#a855f7" strokeWidth={1} strokeDasharray="3 2" dot={false} name="BB中央"/></>}
                    <Line type="monotone" dataKey="close" stroke={isUp?"#22c55e":"#ef4444"} strokeWidth={2} dot={false} name="終値"/>
                    {showMA5&&<Line type="monotone" dataKey="ma5" stroke="#f59e0b" strokeWidth={1.5} dot={false} strokeDasharray="4 2" name="MA5"/>}
                    {showMA25&&<Line type="monotone" dataKey="ma25" stroke="#8b5cf6" strokeWidth={1.5} dot={false} strokeDasharray="4 2" name="MA25"/>}
                  </ComposedChart>
                </ResponsiveContainer>
              </div>

              <div style={{display:"flex",gap:5,marginBottom:8,flexWrap:"wrap"}}>
                {PANELS.map(p=><button key={p.key} onClick={()=>togglePanel(p.key)} style={{background:panels[p.key]?p.color+"33":"#1e293b",border:`1px solid ${panels[p.key]?p.color:"#334155"}`,borderRadius:6,padding:"3px 10px",color:panels[p.key]?p.color:"#64748b",fontSize:11,cursor:"pointer",fontWeight:700}}>{p.label}</button>)}
              </div>

              {panels.macd&&<div style={{background:"#1e293b",borderRadius:10,padding:"12px 6px 6px",marginBottom:8}}>
                <div style={{fontSize:11,color:"#3b82f6",marginLeft:8,marginBottom:4,fontWeight:700}}>MACD (12,26,9)</div>
                <ResponsiveContainer width="100%" height={110}><ComposedChart data={data} margin={{top:4,right:14,left:0,bottom:4}}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#334155"/><XAxis dataKey="date" tickFormatter={fmtD} tick={{fill:"#64748b",fontSize:9}} interval="preserveStartEnd"/>
                  <YAxis tick={{fill:"#64748b",fontSize:9}} width={36}/><Tooltip content={<TT/>}/><ReferenceLine y={0} stroke="#475569"/>
                  <Bar dataKey="macdHist" name="ヒストグラム" fill="#3b82f6" opacity={0.7}/>
                  <Line type="monotone" dataKey="macd" stroke="#f59e0b" strokeWidth={1.5} dot={false} name="MACD"/>
                  <Line type="monotone" dataKey="macdSig" stroke="#ef4444" strokeWidth={1.5} dot={false} name="シグナル"/>
                </ComposedChart></ResponsiveContainer>
              </div>}

              {panels.bb&&<div style={{background:"#1e293b",borderRadius:10,padding:"12px 6px 6px",marginBottom:8}}>
                <div style={{fontSize:11,color:"#8b5cf6",marginLeft:8,marginBottom:4,fontWeight:700}}>ボリンジャーバンド（±2σ）</div>
                <ResponsiveContainer width="100%" height={110}><AreaChart data={data} margin={{top:4,right:14,left:0,bottom:4}}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#334155"/><XAxis dataKey="date" tickFormatter={fmtD} tick={{fill:"#64748b",fontSize:9}} interval="preserveStartEnd"/>
                  <YAxis tick={{fill:"#64748b",fontSize:9}} width={70} tickFormatter={v=>selected?.market==="JP"?`¥${Math.round(v).toLocaleString()}`:`$${v.toFixed(0)}`}/>
                  <Tooltip content={<TT market={selected?.market}/>}/>
                  <Area type="monotone" dataKey="bbUpper" stroke="#a855f7" fill="#a855f722" strokeWidth={1.5} name="上限"/>
                  <Area type="monotone" dataKey="bbLower" stroke="#a855f7" fill="#0f172a" strokeWidth={1.5} name="下限"/>
                  <Line type="monotone" dataKey="close" stroke="#e2e8f0" strokeWidth={1} dot={false} name="終値"/>
                </AreaChart></ResponsiveContainer>
              </div>}

              {panels.vol&&<div style={{background:"#1e293b",borderRadius:10,padding:"12px 6px 6px",marginBottom:8}}>
                <div style={{fontSize:11,color:"#10b981",marginLeft:8,marginBottom:4,fontWeight:700}}>出来高</div>
                <ResponsiveContainer width="100%" height={90}><BarChart data={data} margin={{top:4,right:14,left:0,bottom:4}}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#334155"/><XAxis dataKey="date" tickFormatter={fmtD} tick={{fill:"#64748b",fontSize:9}} interval="preserveStartEnd"/>
                  <YAxis tick={{fill:"#64748b",fontSize:9}} width={40} tickFormatter={v=>`${(v/1000000).toFixed(0)}M`}/>
                  <Tooltip content={<TT/>}/><Bar dataKey="volume" name="出来高" fill="#10b981" opacity={0.7}/>
                </BarChart></ResponsiveContainer>
              </div>}

              {panels.stoch&&<div style={{background:"#1e293b",borderRadius:10,padding:"12px 6px 6px",marginBottom:8}}>
                <div style={{fontSize:11,color:"#f97316",marginLeft:8,marginBottom:4,fontWeight:700}}>ストキャスティクス (14,3)</div>
                <ResponsiveContainer width="100%" height={100}><LineChart data={data} margin={{top:4,right:14,left:0,bottom:4}}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#334155"/><XAxis dataKey="date" tickFormatter={fmtD} tick={{fill:"#64748b",fontSize:9}} interval="preserveStartEnd"/>
                  <YAxis domain={[0,100]} tick={{fill:"#64748b",fontSize:9}} width={28}/><Tooltip content={<TT/>}/>
                  <ReferenceLine y={80} stroke="#ef4444" strokeDasharray="3 3"/><ReferenceLine y={20} stroke="#22c55e" strokeDasharray="3 3"/>
                  <Line type="monotone" dataKey="stochK" stroke="#f97316" strokeWidth={1.5} dot={false} name="%K"/>
                  <Line type="monotone" dataKey="stochD" stroke="#fbbf24" strokeWidth={1.5} dot={false} name="%D" strokeDasharray="3 2"/>
                </LineChart></ResponsiveContainer>
              </div>}

              {panels.rsi&&<div style={{background:"#1e293b",borderRadius:10,padding:"12px 6px 6px",marginBottom:8}}>
                <div style={{fontSize:11,color:"#06b6d4",marginLeft:8,marginBottom:4,fontWeight:700}}>RSI (14)</div>
                <ResponsiveContainer width="100%" height={100}><LineChart data={data} margin={{top:4,right:14,left:0,bottom:4}}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#334155"/><XAxis dataKey="date" tickFormatter={fmtD} tick={{fill:"#64748b",fontSize:9}} interval="preserveStartEnd"/>
                  <YAxis domain={[0,100]} tick={{fill:"#64748b",fontSize:9}} width={28}/><Tooltip content={<TT/>}/>
                  <ReferenceLine y={70} stroke="#ef4444" strokeDasharray="3 3"/><ReferenceLine y={30} stroke="#22c55e" strokeDasharray="3 3"/>
                  <Line type="monotone" dataKey="rsi" stroke="#06b6d4" strokeWidth={1.5} dot={false} name="RSI"/>
                </LineChart></ResponsiveContainer>
              </div>}

              <div style={{background:"#1e293b",borderRadius:10,padding:14}}>
                <p style={{fontSize:12,color:"#475569",margin:0}}>AI総合分析はAnthropicのAPIキーが必要です。</p>
                <div style={{marginTop:8,padding:"6px 10px",background:"#0f172a",borderRadius:6,fontSize:10,color:"#475569"}}>⚠️ 参考情報のみ。投資判断はご自身の責任で。</div>
              </div>
            </div>
          )}
        </>
      )}
    </div>
  );
}
