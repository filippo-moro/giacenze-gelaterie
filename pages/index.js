import { useState, useEffect, useRef, useCallback } from 'react';
import Head from 'next/head';

const STORES = [
  { id: 'dolcecrema', name: 'Dolcecrema', accent: '#1d4ed8' },
  { id: 'camelia_sassuolo', name: 'Camelia Sassuolo', accent: '#047857' },
  { id: 'camelia_castelnuovo', name: 'Camelia Castelnuovo', accent: '#b45309' },
];

const NUM_WEEKS = 5;

/* ── Helpers ── */
const todayStr = () => {
  const d = new Date();
  return `${String(d.getDate()).padStart(2,'0')}/${String(d.getMonth()+1).padStart(2,'0')}/${d.getFullYear()}`;
};

const api = async (url, opts) => {
  const r = await fetch(url, opts);
  return r.json();
};

/* ══════════════════════════════════
   MAIN APP
   ══════════════════════════════════ */
export default function Home() {
  const [screen, setScreen] = useState('home');
  const [store, setStore] = useState(null);
  const [tabs, setTabs] = useState([]);
  const [tab, setTab] = useState(null);
  const [sheetData, setSheetData] = useState(null);
  const [toast, setToast] = useState(null);
  const [loading, setLoading] = useState(false);

  const flash = (msg, ok=true) => { setToast({msg,ok}); setTimeout(()=>setToast(null), 2800); };

  // Load tabs for a store
  const loadTabs = async (storeId) => {
    setLoading(true);
    try {
      const data = await api(`/api/tabs?store=${storeId}`);
      setTabs(data.tabs || []);
    } catch { flash('Errore di connessione', false); }
    setLoading(false);
  };

  // Load sheet data for a specific tab
  const loadSheet = async (storeId, tabName) => {
    setLoading(true);
    try {
      const data = await api(`/api/read?store=${storeId}&tab=${encodeURIComponent(tabName)}`);
      setSheetData(data.sheets?.[tabName] || []);
    } catch { flash('Errore di connessione', false); }
    setLoading(false);
  };

  /* ── HOME ── */
  if (screen === 'home') return (
    <Shell toast={toast}>
      <Header icon="🍦" title="Gestione Giacenze" sub="Seleziona il tuo punto vendita" />
      <div style={col}>
        {STORES.map(s => (
          <CardBtn key={s.id} onClick={() => { setStore(s); loadTabs(s.id); setScreen('suppliers'); }}
            style={{borderLeft:`5px solid ${s.accent}`}}>
            <span style={{flex:1,fontWeight:700,fontSize:16}}>{s.name}</span>
            <Arrow/>
          </CardBtn>
        ))}
      </div>
      <Sep/>
      <CardBtn onClick={() => setScreen('admin')} dark>
        <span style={{flex:1}}>📊 Dashboard (vedi tutti i negozi)</span><Arrow/>
      </CardBtn>
    </Shell>
  );

  /* ── SUPPLIERS ── */
  if (screen === 'suppliers') return (
    <Shell toast={toast}>
      <BackBtn onClick={() => { setScreen('home'); setStore(null); }} />
      <Header icon={<Dot c={store.accent}/>} title={store.name} sub="Seleziona fornitore" />
      {loading ? <Loading/> : (
        <div style={col}>
          {tabs.map(t => (
            <CardBtn key={t} onClick={() => { setTab(t); loadSheet(store.id, t); setScreen('form'); }}>
              <span style={{flex:1,fontWeight:600,fontSize:15}}>{t}</span>
              <Arrow/>
            </CardBtn>
          ))}
        </div>
      )}
    </Shell>
  );

  /* ── FORM ── */
  if (screen === 'form') return (
    <FormScreen store={store} tab={tab} sheetData={sheetData} loading={loading}
      onBack={() => { setTab(null); setSheetData(null); setScreen('suppliers'); }}
      flash={flash} toast={toast} />
  );

  /* ── ADMIN ── */
  if (screen === 'admin') return (
    <AdminScreen onBack={() => setScreen('home')} flash={flash} toast={toast} />
  );

  return null;
}

/* ══════════════════════════════════
   FORM SCREEN
   ══════════════════════════════════ */
function FormScreen({ store, tab, sheetData, loading, onBack, flash, toast }) {
  const [products, setProducts] = useState([]);
  const [giac, setGiac] = useState({});
  const [ord, setOrd] = useState({});
  const [weekCol, setWeekCol] = useState(0);
  const [saving, setSaving] = useState(false);
  const [dateHeaders, setDateHeaders] = useState([]);
  const giacRefs = useRef({});
  const ordRefs = useRef({});

  useEffect(() => {
    if (!sheetData || sheetData.length < 5) return;

    // Row 3 (index 2) = date headers, Row 4 (index 3) = GIACENZA/ORDINE headers
    // Row 5+ (index 4+) = products
    const dateRow = sheetData[2] || [];
    const prods = [];
    const initG = {};
    const initO = {};
    const dates = [];

    // Find date headers (every 2 columns starting from col B = index 1)
    for (let w = 0; w < NUM_WEEKS; w++) {
      const colIdx = 1 + w * 2;
      dates.push(dateRow[colIdx] || '');
    }
    setDateHeaders(dates);

    // Find first empty week column (no date set yet)
    let firstEmpty = 0;
    for (let w = 0; w < NUM_WEEKS; w++) {
      const colIdx = 1 + w * 2;
      const dateVal = dateRow[colIdx] || '';
      if (!dateVal || dateVal === 'DATA: ___/___/______') {
        firstEmpty = w;
        break;
      }
      firstEmpty = w; // default to last filled
    }
    setWeekCol(firstEmpty);

    // Parse products from row 5 onward
    for (let r = 4; r < sheetData.length; r++) {
      const row = sheetData[r] || [];
      const name = row[0];
      if (!name || name.trim() === '') continue;
      prods.push(name);

      // Load existing data for current week column
      const gColIdx = 1 + firstEmpty * 2;
      const oColIdx = 2 + firstEmpty * 2;
      initG[name] = row[gColIdx] || '';
      initO[name] = row[oColIdx] || '';
    }

    setProducts(prods);
    setGiac(initG);
    setOrd(initO);
  }, [sheetData]);

  // When weekCol changes, reload data for that column
  useEffect(() => {
    if (!sheetData || sheetData.length < 5) return;
    const initG = {};
    const initO = {};
    for (let r = 4; r < sheetData.length; r++) {
      const row = sheetData[r] || [];
      const name = row[0];
      if (!name || name.trim() === '') continue;
      const gColIdx = 1 + weekCol * 2;
      const oColIdx = 2 + weekCol * 2;
      initG[name] = row[gColIdx] || '';
      initO[name] = row[oColIdx] || '';
    }
    setGiac(initG);
    setOrd(initO);
  }, [weekCol, sheetData]);

  const updG = (p, v) => setGiac(prev => ({...prev, [p]: v.replace(/[^0-9.,]/g,'')}));
  const updO = (p, v) => setOrd(prev => ({...prev, [p]: v.replace(/[^0-9.,]/g,'')}));

  const focusNext = (refs, p) => {
    const i = products.indexOf(p);
    if (i < products.length - 1) refs.current[products[i+1]]?.focus();
  };

  const save = async () => {
    setSaving(true);
    try {
      const giacArr = products.map(p => giac[p] || '');
      const ordArr = products.map(p => ord[p] || '');
      const result = await api('/api/save', {
        method: 'POST',
        headers: {'Content-Type':'application/json'},
        body: JSON.stringify({
          store: store.id,
          tab,
          weekCol,
          date: todayStr(),
          giacenze: giacArr,
          ordini: ordArr,
        }),
      });
      flash(result.success ? 'Salvato!' : 'Errore nel salvataggio', !!result.success);
    } catch { flash('Errore di connessione', false); }
    setSaving(false);
  };

  if (loading) return <Shell toast={toast}><BackBtn onClick={onBack}/><Loading/></Shell>;

  return (
    <Shell toast={toast}>
      <BackBtn onClick={onBack}/>
      <Header icon={<Dot c={store.accent}/>}
        title={<>{store.name} <span style={{color:'#94a3b8',fontWeight:400}}>·</span> {tab}</>}
        sub="Compila giacenze e ordine" />

      {/* Week selector */}
      <div style={{display:'flex',gap:6,marginBottom:16,flexWrap:'wrap'}}>
        {Array.from({length: NUM_WEEKS}, (_,i) => (
          <button key={i} onClick={() => setWeekCol(i)} style={{
            padding:'8px 14px', borderRadius:8, border: weekCol===i ? '2px solid #1d4ed8' : '1px solid #cbd5e1',
            background: weekCol===i ? '#dbeafe' : '#fff', cursor:'pointer',
            fontFamily:'inherit', fontSize:12, fontWeight: weekCol===i ? 700 : 500,
            color: weekCol===i ? '#1d4ed8' : '#64748b',
          }}>
            {dateHeaders[i] && dateHeaders[i] !== 'DATA: ___/___/______'
              ? dateHeaders[i].replace('DATA: ','')
              : `Sett. ${i+1}`}
          </button>
        ))}
      </div>

      {/* Table */}
      <div style={card}>
        <div style={{display:'flex',padding:'8px 14px',background:'#f1f5f9',borderBottom:'2px solid #e2e8f0'}}>
          <span style={{flex:1,...headerLabel}}>PRODOTTO</span>
          <span style={{width:80,textAlign:'center',...headerLabel,color:'#1d4ed8'}}>GIAC.</span>
          <span style={{width:12}}/>
          <span style={{width:80,textAlign:'center',...headerLabel,color:'#059669'}}>ORDINE</span>
        </div>
        {products.map((p,i) => (
          <div key={p} style={{display:'flex',alignItems:'center',padding:'10px 14px',gap:10,
            borderBottom:'1px solid #f1f5f9', background: i%2===0?'#fff':'#f8fafc'}}>
            <span style={{flex:1,fontSize:14,fontWeight:600,color:'#1e293b'}}>{p}</span>
            <input ref={el=>giacRefs.current[p]=el}
              type="text" inputMode="decimal" placeholder="—"
              value={giac[p]??''} onChange={e=>updG(p,e.target.value)}
              onKeyDown={e=>e.key==='Enter'&&focusNext(giacRefs,p)}
              style={{...inp, borderColor:'#93c5fd'}} />
            <span style={{width:12}}/>
            <input ref={el=>ordRefs.current[p]=el}
              type="text" inputMode="decimal" placeholder="—"
              value={ord[p]??''} onChange={e=>updO(p,e.target.value)}
              onKeyDown={e=>e.key==='Enter'&&focusNext(ordRefs,p)}
              style={{...inp, borderColor:'#6ee7b7'}} />
          </div>
        ))}
      </div>

      <div style={stickyBar}>
        <button onClick={save} disabled={saving}
          style={{...greenBtn, opacity:saving?.5:1}}>
          {saving ? 'Salvataggio…' : '💾 Salva Giacenze + Ordine'}
        </button>
      </div>
      <div style={{height:80}}/>
    </Shell>
  );
}

/* ══════════════════════════════════
   ADMIN SCREEN
   ══════════════════════════════════ */
function AdminScreen({ onBack, flash, toast }) {
  const [selStore, setSelStore] = useState('all');
  const [selTab, setSelTab] = useState('');
  const [tabs, setTabs] = useState([]);
  const [allData, setAllData] = useState({});
  const [loading, setLoading] = useState(false);

  // Load tabs from first store
  useEffect(() => {
    (async () => {
      const data = await api(`/api/tabs?store=dolcecrema`);
      setTabs(data.tabs || []);
      if (data.tabs?.length > 0) setSelTab(data.tabs[0]);
    })();
  }, []);

  // Load data when tab changes
  const loadAll = useCallback(async () => {
    if (!selTab) return;
    setLoading(true);
    const d = {};
    const storesToLoad = selStore === 'all' ? STORES : STORES.filter(s => s.id === selStore);
    for (const st of storesToLoad) {
      try {
        const data = await api(`/api/read?store=${st.id}&tab=${encodeURIComponent(selTab)}`);
        d[st.id] = data.sheets?.[selTab] || [];
      } catch { d[st.id] = []; }
    }
    setAllData(d);
    setLoading(false);
  }, [selTab, selStore]);

  useEffect(() => { loadAll(); }, [loadAll]);

  const visibleStores = selStore === 'all' ? STORES : STORES.filter(s => s.id === selStore);

  // Parse products and data from sheets
  const getProducts = () => {
    for (const st of STORES) {
      const rows = allData[st.id];
      if (rows && rows.length > 4) {
        return rows.slice(4).map(r => r?.[0]).filter(Boolean);
      }
    }
    return [];
  };

  const products = getProducts();

  // Find which week columns have data
  const getWeekHeaders = () => {
    for (const st of STORES) {
      const rows = allData[st.id];
      if (rows && rows.length > 2) {
        const dateRow = rows[2] || [];
        const headers = [];
        for (let w = 0; w < NUM_WEEKS; w++) {
          const v = dateRow[1 + w * 2] || '';
          headers.push(v && v !== 'DATA: ___/___/______' ? v.replace('DATA: ', '') : '');
        }
        return headers;
      }
    }
    return Array(NUM_WEEKS).fill('');
  };

  const weekHeaders = getWeekHeaders();
  // Show latest week that has data
  const latestWeek = weekHeaders.reduce((acc, h, i) => h ? i : acc, 0);
  const [viewWeek, setViewWeek] = useState(0);
  useEffect(() => { setViewWeek(latestWeek); }, [latestWeek]);

  return (
    <Shell toast={toast}>
      <BackBtn onClick={onBack}/>
      <Header icon="📊" title="Dashboard Ordini" sub="Confronta tutti i negozi" />

      <div style={{display:'flex',gap:10,flexWrap:'wrap',marginBottom:16}}>
        <Sel label="Fornitore" value={selTab} onChange={setSelTab}
          opts={tabs.map(t => ({v:t,l:t}))} />
        <Sel label="Punto vendita" value={selStore} onChange={setSelStore}
          opts={[{v:'all',l:'Tutti'},...STORES.map(s=>({v:s.id,l:s.name}))]} />
      </div>

      {/* Week tabs */}
      <div style={{display:'flex',gap:6,marginBottom:14,flexWrap:'wrap'}}>
        {weekHeaders.map((h,i) => h ? (
          <button key={i} onClick={()=>setViewWeek(i)} style={{
            padding:'6px 12px',borderRadius:6,fontSize:12,fontWeight:viewWeek===i?700:500,
            border:viewWeek===i?'2px solid #1d4ed8':'1px solid #cbd5e1',
            background:viewWeek===i?'#dbeafe':'#fff',color:viewWeek===i?'#1d4ed8':'#64748b',
            cursor:'pointer',fontFamily:'inherit'
          }}>{h}</button>
        ) : null)}
      </div>

      {loading ? <Loading/> : (
        <div style={{...card, overflowX:'auto'}}>
          <table style={{width:'100%',borderCollapse:'collapse',fontSize:13}}>
            <thead>
              <tr>
                <th rowSpan={2} style={{...th,verticalAlign:'bottom'}}>Prodotto</th>
                {visibleStores.map(st => (
                  <th key={st.id} colSpan={2} style={{...th,textAlign:'center',borderBottom:`3px solid ${st.accent}`,padding:'8px 6px'}}>
                    {st.name}
                  </th>
                ))}
              </tr>
              <tr>
                {visibleStores.map(st => (
                  <React.Fragment key={st.id}>
                    <th style={{...th,textAlign:'center',minWidth:55,fontSize:9,padding:'4px 6px',color:'#1d4ed8',background:'#eff6ff'}}>GIAC.</th>
                    <th style={{...th,textAlign:'center',minWidth:55,fontSize:9,padding:'4px 6px',color:'#059669',background:'#ecfdf5'}}>ORD.</th>
                  </React.Fragment>
                ))}
              </tr>
            </thead>
            <tbody>
              {products.map((p,i) => (
                <tr key={p} style={{background:i%2===0?'#fff':'#f8fafc'}}>
                  <td style={tdName}>{p}</td>
                  {visibleStores.map(st => {
                    const rows = allData[st.id] || [];
                    const prodRow = rows[4 + i] || [];
                    const gIdx = 1 + viewWeek * 2;
                    const oIdx = 2 + viewWeek * 2;
                    const g = prodRow[gIdx] || '';
                    const o = prodRow[oIdx] || '';
                    return (
                      <React.Fragment key={st.id}>
                        <td style={tdVal}>{g || <span style={{color:'#cbd5e1'}}>—</span>}</td>
                        <td style={{...tdVal,color:o?'#059669':'#cbd5e1',fontWeight:o?700:400}}>
                          {o || '—'}
                        </td>
                      </React.Fragment>
                    );
                  })}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </Shell>
  );
}

/* ══════════════════════════════════
   UI ATOMS
   ══════════════════════════════════ */
function Shell({children,toast}) {
  return (
    <>
      <Head>
        <title>Giacenze Gelaterie</title>
        <meta name="viewport" content="width=device-width, initial-scale=1, maximum-scale=1" />
        <link rel="icon" href="data:image/svg+xml,<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 100 100'><text y='.9em' font-size='90'>🍦</text></svg>" />
      </Head>
      <div style={{maxWidth:920,margin:'0 auto',padding:16,minHeight:'100vh'}}>
        {toast && (
          <div style={{position:'fixed',top:14,left:'50%',transform:'translateX(-50%)',
            padding:'10px 28px',borderRadius:10,color:'#fff',fontWeight:800,fontSize:14,
            zIndex:9999,boxShadow:'0 6px 24px rgba(0,0,0,.2)',
            background:toast.ok?'#059669':'#ef4444',animation:'toastIn .25s ease',fontFamily:'inherit'}}>
            {toast.ok?'✓':'⚠'} {toast.msg}
          </div>
        )}
        {children}
      </div>
    </>
  );
}

function Header({icon,title,sub}) {
  return (
    <div style={{marginBottom:20}}>
      <div style={{display:'flex',alignItems:'center',gap:10,marginBottom:2}}>
        {typeof icon==='string'?<span style={{fontSize:26}}>{icon}</span>:icon}
        <h1 style={{fontSize:21,fontWeight:800,color:'#0f172a',letterSpacing:'-.3px'}}>{title}</h1>
      </div>
      {sub&&<p style={{fontSize:13,color:'#64748b',marginLeft:36}}>{sub}</p>}
    </div>
  );
}

function BackBtn({onClick}) {
  return <button onClick={onClick} style={{background:'none',border:'none',color:'#2563eb',cursor:'pointer',fontFamily:'inherit',fontSize:14,fontWeight:700,padding:'6px 0',marginBottom:10}}>← Indietro</button>;
}

function Dot({c}) { return <div style={{width:14,height:14,borderRadius:4,background:c,flexShrink:0}}/>; }
function Arrow() { return <span style={{fontSize:20,color:'#94a3b8',fontWeight:300,lineHeight:1}}>›</span>; }
function Sep() { return <div style={{height:1,background:'#e2e8f0',margin:'20px 0'}}/>; }
function Loading() { return <p style={{textAlign:'center',padding:40,color:'#94a3b8'}}>Caricamento…</p>; }

function CardBtn({children,onClick,dark,style:sx}) {
  return (
    <button onClick={onClick} style={{
      display:'flex',alignItems:'center',gap:12,padding:'15px 18px',
      background:dark?'#1e293b':'#fff',color:dark?'#fff':'#1e293b',
      borderRadius:10,border:dark?'none':'1px solid #e2e8f0',
      cursor:'pointer',fontFamily:'inherit',fontSize:15,width:'100%',textAlign:'left',
      transition:'all .12s',...sx
    }}>{children}</button>
  );
}

function Sel({label,value,onChange,opts}) {
  return (
    <div style={{display:'flex',flexDirection:'column',gap:4,minWidth:130}}>
      <span style={{fontSize:10,fontWeight:800,color:'#64748b',textTransform:'uppercase',letterSpacing:'.7px'}}>{label}</span>
      <select value={value} onChange={e=>onChange(e.target.value)}
        style={{padding:'9px 12px',borderRadius:8,border:'1.5px solid #cbd5e1',fontFamily:'inherit',fontSize:14,background:'#fff',color:'#0f172a'}}>
        {opts.map(o=><option key={o.v} value={o.v}>{o.l}</option>)}
      </select>
    </div>
  );
}

/* ── Styles ── */
const col = {display:'flex',flexDirection:'column',gap:8};
const card = {borderRadius:10,overflow:'hidden',border:'1px solid #e2e8f0',background:'#fff'};
const inp = {width:80,padding:'9px 10px',borderRadius:8,border:'1.5px solid #cbd5e1',fontFamily:'inherit',fontSize:16,fontWeight:700,textAlign:'center',color:'#0f172a',background:'#fff'};
const headerLabel = {fontSize:11,fontWeight:800,textTransform:'uppercase',letterSpacing:'.5px'};
const stickyBar = {position:'fixed',bottom:0,left:0,right:0,padding:'12px 16px',background:'rgba(241,245,249,.95)',backdropFilter:'blur(8px)',borderTop:'1px solid #e2e8f0',display:'flex',justifyContent:'center',zIndex:50};
const greenBtn = {width:'100%',maxWidth:420,padding:'14px',background:'#059669',color:'#fff',borderRadius:10,border:'none',cursor:'pointer',fontFamily:'inherit',fontSize:16,fontWeight:800,letterSpacing:'.2px'};
const th = {padding:'10px 12px',textAlign:'left',fontSize:11,fontWeight:800,color:'#475569',textTransform:'uppercase',letterSpacing:'.5px',background:'#f8fafc',borderBottom:'1px solid #e2e8f0',whiteSpace:'nowrap'};
const tdName = {padding:'9px 12px',fontWeight:600,color:'#1e293b',fontSize:13};
const tdVal = {padding:'9px 12px',textAlign:'center',fontSize:14,fontWeight:600,color:'#334155'};

import React from 'react';
