import React, { useState, useEffect, useRef } from 'react';
import axios from 'axios';
import { 
  Search, Database, Beaker, FileText, User, MapPin, Send, Bot, 
  ExternalLink, Activity, ChevronRight, ClipboardList, Layers, 
  Sparkles, ShieldCheck, Globe, History, Clock, Lock, LogOut, ShieldAlert,
  PlusCircle, BookOpen, ArrowLeft, UserPlus, Eye, EyeOff, CheckCircle2, AlertTriangle,
  Plus
} from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';

const API_BASE = import.meta.env.VITE_API_URL || '/api';

// Hiding default browser eye icons
const globalStyles = `
  input::-ms-reveal,
  input::-ms-clear {
    display: none !important;
  }
`;

function App() {
  const [view, setView] = useState(() => localStorage.getItem('view') || 'landing'); 
  const [authMode, setAuthMode] = useState('login'); 
  const [physicianId, setPhysicianId] = useState(() => localStorage.getItem('physicianId') || '');
  const [accessPin, setAccessPin] = useState(() => localStorage.getItem('accessPin') || '');
  const [showPin, setShowPin] = useState(false);
  const [authStatus, setAuthStatus] = useState({ type: '', msg: '' }); 
  const [showLogoutConfirm, setShowLogoutConfirm] = useState(false);
  const [currentResearchId, setCurrentResearchId] = useState(() => localStorage.getItem('currentResearchId') || null);
  
  const [showWizard, setShowWizard] = useState(false);
  const [activeTab, setActiveTab] = useState('pubs');
  const [patientData, setPatientData] = useState({ name: '', disease: '', query: '', location: '' });
  const [messages, setMessages] = useState([]);
  const [results, setResults] = useState(null);
  const [history, setHistory] = useState([]);
  const [loading, setLoading] = useState(false);
  const [inputValue, setInputValue] = useState('');
  const scrollRef = useRef(null);

  useEffect(() => {
    localStorage.setItem('view', view);
    localStorage.setItem('physicianId', physicianId);
    localStorage.setItem('accessPin', accessPin);
    if (currentResearchId) localStorage.setItem('currentResearchId', currentResearchId);
    else localStorage.removeItem('currentResearchId');
  }, [view, physicianId, accessPin, currentResearchId]);

  useEffect(() => {
    if (scrollRef.current) scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
  }, [messages]);

  useEffect(() => {
    if (view === 'dashboard' && physicianId) {
        fetchHistory();
        if (currentResearchId) resumeSession(currentResearchId);
    }
  }, [view, physicianId]);

  const resumeSession = async (id) => {
    try {
        const res = await axios.get(`${API_BASE}/research/thread/${id}`);
        loadThreadData(res.data);
    } catch (e) { setCurrentResearchId(null); }
  };

  const fetchHistory = async () => {
    try {
      const res = await axios.get(`${API_BASE}/research/history/${physicianId}`);
      setHistory(res.data);
    } catch (err) { console.error('History fetch error'); }
  };

  const handleAuth = async (e) => {
    e.preventDefault();
    setAuthStatus({ type: '', msg: '' });
    try {
        const endpoint = authMode === 'login' ? '/auth/login' : '/auth/register';
        const res = await axios.post(`${API_BASE}${endpoint}`, { physicianId, pin: accessPin });
        
        if (authMode === 'register') {
            setAuthStatus({ type: 'success', msg: 'Registration successful! Access units active.' });
            setTimeout(() => setAuthMode('login'), 2000);
        } else {
            setView('dashboard');
        }
    } catch (err) {
        setAuthStatus({ type: 'error', msg: err.response?.data?.error || "Clinical verification failed" });
    }
  };

  const executeLogout = () => {
    // Clear auth state
    setView('login'); 
    setPhysicianId(''); 
    setAccessPin(''); 
    setCurrentResearchId(null); 
    setShowLogoutConfirm(false);
    // Clear all research state so re-login shows fresh welcome screen
    setMessages([]);
    setResults(null);
    setPatientData({ name: '', disease: '', query: '', location: '' });
    setShowWizard(false);
    setHistory([]);
    setInputValue('');
    localStorage.clear();
  };

  const loadThreadData = (thread) => {
    setCurrentResearchId(thread._id);
    setPatientData({
      name: thread.patientName,
      disease: thread.disease,
      location: thread.location || '',
      query: thread.initialQuery
    });
    setResults({
      summary: thread.summary,
      publications: thread.publications,
      trials: thread.trials
    });
    setMessages(thread.chatHistory);
    setShowWizard(false);
  };

  const loadFromHistory = async (item) => {
    try {
      const res = await axios.get(`${API_BASE}/research/thread/${item._id}`);
      loadThreadData(res.data);
    } catch (err) { console.error("Archive load error"); }
  };

  const resetForNewSearch = () => {
    setCurrentResearchId(null);
    setPatientData({ name: '', disease: '', query: '', location: '' });
    setMessages([]);
    setResults(null);
    setShowWizard(true);
  };

  const openWizardForEdit = () => {
    setShowWizard(true);
  };

  const handleSearch = async (forcedData = null, isInitial = false) => {
    const data = forcedData || patientData;
    if (!data.disease) return;

    setLoading(true);
    const userQuery = inputValue || data.query;
    const userMsg = isInitial ? `Primary Search: ${data.query} (Locale: ${data.location})` : userQuery;
    
    // Only show the message if it's new
    if (isInitial || userQuery) {
        setMessages(prev => [...prev, { role: 'user', content: userMsg }]);
    }
    
    try {
      const res = await axios.post(`${API_BASE}/research/search`, {
        physicianId,
        researchId: currentResearchId,
        isInitial,  // tells backend to re-fetch evidence when wizard submits
        ...data,
        query: userQuery,
        history: messages.slice(-6) 
      });
      
      setCurrentResearchId(res.data.researchId);
      setResults(res.data);
      setMessages(prev => [...prev, { role: 'bot', content: res.data.summary }]);
      fetchHistory(); 
    } catch (err) {
      setMessages(prev => [...prev, { role: 'bot', content: "Gateway connection failure." }]);
    } finally {
      setLoading(false);
      setInputValue('');
      if (isInitial) setShowWizard(false);
    }
  };

  if (view === 'landing') {
    return (
      <div className="min-h-screen py-12 bg-white text-slate-900 flex flex-col items-center justify-center relative overflow-x-hidden font-sans">
        <style>{globalStyles}</style>
        <div className="absolute top-[-10%] left-[-10%] w-[40%] h-[40%] bg-blue-50 blur-[120px] rounded-full" />
        <div className="absolute bottom-[-10%] right-[-10%] w-[40%] h-[40%] bg-indigo-50 blur-[120px] rounded-full" />
        <motion.div initial={{ opacity: 0, scale: 0.95 }} animate={{ opacity: 1, scale: 1 }} className="z-10 text-center max-w-4xl px-6">
          <div className="flex items-center justify-center gap-3 mb-8">
            <div className="p-3 bg-blue-600 rounded-2xl shadow-xl shadow-blue-500/20"><Activity className="w-8 h-8 text-white" /></div>
            <span className="text-3xl font-black text-blue-900 tracking-tighter uppercase">CuraLink</span>
          </div>
          <h1 className="text-6xl md:text-7xl font-black tracking-tighter mb-8 leading-[1.1]">Unified Medical <br /><span className="text-blue-600">Intelligence Console</span></h1>
          <button onClick={() => setView('login')} className="px-12 py-5 bg-blue-600 text-white font-black text-xl rounded-full shadow-2xl hover:bg-blue-700 transition-all hover:scale-105 active:scale-95 flex items-center gap-3 mx-auto uppercase tracking-widest leading-none cursor-pointer">Launch Environment <ChevronRight className="w-6 h-6" /></button>
          
          <div className="mt-20 grid grid-cols-1 md:grid-cols-3 gap-8 text-center pt-8 border-t border-slate-100">
            {[
              { icon: ShieldCheck, title: "Verified Evidence", desc: "PubMed & NIH Clinical Data" },
              { icon: Sparkles, title: "Intelligent Threads", desc: "ChatGPT Patient Records" },
              { icon: Globe, title: "International Scale", desc: "Global Medical Data Lake" }
            ].map((feature, i) => (
              <div key={i} className="p-6 rounded-3xl bg-slate-50 border border-slate-100">
                <feature.icon className="w-6 h-6 text-blue-500 mb-3 mx-auto" />
                <h3 className="font-bold text-slate-900 text-lg mb-1 uppercase tracking-tight">{feature.title}</h3>
                <p className="text-xs text-slate-500 font-medium">{feature.desc}</p>
              </div>
            ))}
          </div>
        </motion.div>
      </div>
    );
  }

  if (view === 'login') {
    return (
      <div className="min-h-screen py-12 bg-slate-50 flex flex-col items-center justify-center p-6 font-sans">
        <style>{globalStyles}</style>
        <button onClick={() => setView('landing')} className="mb-8 flex items-center gap-2 text-slate-400 font-bold hover:text-blue-600 transition-colors uppercase text-[10px] tracking-widest leading-none cursor-pointer">
            <ArrowLeft className="w-4 h-4" /> Back to Home
        </button>
        <motion.div initial={{ opacity: 0, scale: 0.9 }} animate={{ opacity: 1, scale: 1 }} className="w-full max-w-sm bg-white p-12 rounded-[48px] shadow-2xl border border-white text-center">
          <div className="w-20 h-20 bg-blue-600 rounded-3xl flex items-center justify-center mx-auto mb-6 shadow-2xl text-white">
            {authMode === 'login' ? <Lock className="w-9 h-9" /> : <UserPlus className="w-9 h-9" />}
          </div>
          
          <div className="flex bg-slate-100 p-1.5 rounded-2xl mb-8">
            <button onClick={() => { setAuthMode('login'); setAuthStatus({type:'',msg:''}); }} className={`flex-1 py-3 rounded-xl text-xs font-black transition-all cursor-pointer ${authMode === 'login' ? 'bg-white shadow text-blue-600 font-black' : 'text-slate-400'}`}>LOGIN</button>
            <button onClick={() => { setAuthMode('register'); setAuthStatus({type:'',msg:''}); }} className={`flex-1 py-3 rounded-xl text-xs font-black transition-all cursor-pointer ${authMode === 'register' ? 'bg-white shadow text-blue-600' : 'text-slate-400'}`}>REGISTER</button>
          </div>

          <h3 className="text-xl font-black text-slate-900 mb-8 uppercase tracking-tighter">{authMode === 'login' ? 'Clinician Entry' : 'System Enrollment'}</h3>
          
          <form onSubmit={handleAuth} className="space-y-6 text-left">
            <div className="space-y-1"><label className="text-[10px] font-bold text-slate-400 uppercase ml-1">ID</label><input autoFocus type="text" className="w-full bg-slate-50 border-2 border-slate-100 rounded-2xl px-6 py-4 text-sm font-bold focus:border-blue-500 outline-none transition-all" placeholder="Dr. Identity" value={physicianId} onChange={e => setPhysicianId(e.target.value)} /></div>
            
            <div className="space-y-1 relative">
                <label className="text-[10px] font-bold text-slate-400 uppercase ml-1">Secure PIN</label>
                <input type={showPin ? "text" : "password"} className="w-full bg-slate-50 border-2 border-slate-100 rounded-2xl px-6 py-4 text-sm font-bold focus:border-blue-500 outline-none transition-all" placeholder="Secret Key" value={accessPin} onChange={e => setAccessPin(e.target.value)} />
                <button type="button" onClick={() => setShowPin(!showPin)} className="absolute right-5 bottom-4 text-slate-400 hover:text-blue-600 transition-colors cursor-pointer">
                    {showPin ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
            </div>

            {authStatus.msg && (
                <div className={`p-4 rounded-xl text-xs font-bold mb-4 flex items-center gap-2 ${authStatus.type === 'success' ? 'bg-green-50 text-green-600' : 'bg-red-50 text-red-600'}`}>
                    {authStatus.type === 'success' ? <CheckCircle2 className="w-4 h-4" /> : <ShieldAlert className="w-4 h-4" />}
                    {authStatus.msg}
                </div>
            )}
            
            <button className="w-full py-5 bg-blue-600 text-white font-black rounded-2xl shadow-xl hover:bg-blue-700 active:scale-95 transition-all uppercase tracking-widest leading-none cursor-pointer">{authMode === 'login' ? 'Verify & Enter' : 'Complete Enrollment'}</button>
          </form>
        </motion.div>
      </div>
    );
  }

  return (
    <div className="flex h-screen bg-[#f8fafc] text-slate-800 overflow-hidden font-sans text-xs">
      <style>{globalStyles}</style>
      {/* Sidebar */}
      <div className="w-80 h-full border-r border-slate-200 bg-white flex flex-col shadow-lg z-20">
        <div className="p-5 border-b border-slate-100 flex items-center justify-between bg-blue-600 text-white shadow-md">
          <div className="flex items-center gap-3"><Activity className="w-5 h-5 font-bold" /><h1 className="text-lg font-black tracking-tight uppercase">CuraLink</h1></div>
          <button onClick={() => setShowLogoutConfirm(true)} className="hover:text-blue-200 cursor-pointer transition-colors p-1.5 hover:bg-white/10 rounded-lg"><LogOut className="w-4 h-4" /></button>
        </div>
        
        <div className="flex-1 overflow-y-auto p-4 space-y-6 scrollbar-hide">
          <div className="flex flex-col gap-2">
            <button onClick={resetForNewSearch} className="w-full py-4 bg-blue-600 text-white font-black rounded-2xl shadow-lg hover:shadow-blue-500/20 active:scale-95 transition-all flex items-center justify-center gap-2 uppercase tracking-widest text-[10px] cursor-pointer">
                <Plus className="w-4 h-4" /> Launch New Case
            </button>
            <div className="bg-slate-50 p-4 rounded-2xl border border-slate-100 shadow-sm relative">
                <h3 className="text-[10px] font-bold text-slate-400 uppercase tracking-widest mb-3 italic">Verified Session: {physicianId}</h3>
                <div className="space-y-2">
                <div className="flex items-center gap-2 font-black text-slate-800 truncate leading-none uppercase text-[9px]"><User className="w-3 h-3 text-blue-500" /> {patientData.name || 'Anonymous Subject'}</div>
                <div className="flex items-center gap-2 font-black text-blue-600 truncate leading-none uppercase text-[9px]"><Activity className="w-3 h-3" /> {patientData.disease || 'General Condition'}</div>
                <button onClick={openWizardForEdit} className="w-full mt-3 py-3 border-2 border-blue-600 text-blue-600 font-black rounded-xl text-[9px] tracking-widest active:scale-95 transition-all leading-none uppercase cursor-pointer hover:bg-blue-50">Update Case Data</button>
                </div>
            </div>
          </div>

          <div className="space-y-3">
             <h3 className="text-[10px] font-bold text-slate-400 uppercase tracking-widest flex items-center gap-2"><History className="w-3 h-3" /> Historical Archive</h3>
             <div className="space-y-2">
                {history.map((item, idx) => (
                  <button key={idx} onClick={() => loadFromHistory(item)} className={`w-full text-left p-3 rounded-xl border transition-all cursor-pointer ${currentResearchId === item._id ? 'border-blue-500 bg-blue-50 shadow-sm border-l-4' : 'border-slate-50 bg-white hover:bg-slate-50'}`}>
                    <div className="font-bold text-slate-700 truncate">{item.patientName}</div>
                    <div className="text-[9px] text-slate-400 font-bold uppercase mt-1 truncate">{item.disease} ({item.location})</div>
                  </button>
                ))}
             </div>
          </div>

          {currentResearchId && (
            <div className="pt-4 border-t border-slate-50 space-y-3 animate-in fade-in duration-500">
                <div className="flex bg-slate-100 p-1 rounded-xl">
                    <button onClick={() => setActiveTab('pubs')} className={`flex-1 flex justify-center py-2 rounded-lg text-[9px] font-black cursor-pointer ${activeTab === 'pubs' ? 'bg-white shadow text-blue-600' : 'text-slate-500'}`}>PUBLICATIONS</button>
                    <button onClick={() => setActiveTab('trials')} className={`flex-1 flex justify-center py-2 rounded-lg text-[9px] font-black cursor-pointer ${activeTab === 'trials' ? 'bg-white shadow text-blue-600' : 'text-slate-500'}`}>CLINICAL TRIALS</button>
                </div>
                {activeTab === 'pubs' ? results?.publications?.map((pub, idx) => (
                    <div key={idx} className="p-3 bg-white border border-slate-100 rounded-xl shadow-sm text-[10px] space-y-1.5">
                        <div className="flex justify-between font-bold uppercase text-[8px]">
                          <span className="bg-blue-100 text-blue-700 px-2 py-0.5 rounded-full">{pub.source}</span>
                          <span className="text-slate-400">{pub.year}</span>
                        </div>
                        <h4 className="font-bold leading-tight line-clamp-2 text-slate-800">{pub.title}</h4>
                        {pub.authors && <p className="text-[9px] text-slate-500 font-medium truncate">✍ {pub.authors}</p>}
                        {pub.snippet && <p className="text-[9px] text-slate-500 line-clamp-2 leading-relaxed border-l-2 border-blue-200 pl-2">{pub.snippet}</p>}
                        <a href={pub.url} target="_blank" rel="noreferrer" className="mt-1 inline-block text-blue-500 font-bold hover:underline cursor-pointer text-[9px]">Full Report →</a>
                    </div>
                )) : results?.trials?.map((trial, idx) => (
                    <div key={idx} className="p-3 bg-blue-50 border border-blue-100 rounded-xl shadow-sm text-[10px] space-y-1.5">
                        <div className="flex justify-between items-center">
                          <span className={`text-[8px] font-black px-2 py-0.5 rounded-full uppercase ${
                            trial.status === 'RECRUITING' ? 'bg-green-100 text-green-700' :
                            trial.status === 'COMPLETED' ? 'bg-slate-100 text-slate-600' :
                            'bg-yellow-100 text-yellow-700'
                          }`}>{trial.status}</span>
                          {trial.phase && trial.phase !== 'N/A' && <span className="text-[8px] font-bold text-blue-600 bg-blue-100 px-2 py-0.5 rounded-full">{trial.phase}</span>}
                        </div>
                        <h4 className="font-bold leading-tight line-clamp-2 text-slate-800">{trial.title}</h4>
                        {trial.location && trial.location !== 'N/A' && <p className="text-[9px] text-slate-500 font-medium">📍 {trial.location}</p>}
                        {trial.eligibilityCriteria && trial.eligibilityCriteria !== 'See trial page' && (
                          <p className="text-[9px] text-slate-500 line-clamp-2 leading-relaxed border-l-2 border-blue-200 pl-2">📋 {trial.eligibilityCriteria}</p>
                        )}
                        {trial.contactName && trial.contactName !== 'N/A' && (
                          <p className="text-[9px] text-slate-500 font-medium">📞 {trial.contactName}{trial.contactEmail && trial.contactEmail !== 'N/A' ? ` · ${trial.contactEmail}` : ''}</p>
                        )}
                        <a href={trial.url} target="_blank" rel="noreferrer" className="inline-block text-blue-500 font-bold hover:underline cursor-pointer text-[9px]">View Trial →</a>
                    </div>
                ))}
            </div>
          )}
        </div>
      </div>

      <div className="flex-1 flex flex-col bg-white">
        <div className="h-16 border-b border-slate-100 flex items-center justify-between px-8 z-10 text-sm">
           <div className="flex items-center gap-2 font-black uppercase text-blue-900 tracking-tighter"><Bot className="w-5 h-5 text-blue-600" /> Research Intelligence Interface</div>
        </div>
        <div ref={scrollRef} className="flex-1 overflow-y-auto p-8 space-y-6 scrollbar-hide text-[13px] bg-slate-50/50 uppercase text-[10px] tracking-tight">
          <AnimatePresence>
            {!currentResearchId && messages.length === 0 ? (
                <motion.div initial={{ opacity: 0, scale: 0.9 }} animate={{ opacity: 1, scale: 1 }} className="flex flex-col items-center justify-center h-full text-center space-y-10 max-w-lg mx-auto">
                    <div className="w-28 h-28 bg-blue-600 flex items-center justify-center rounded-[48px] shadow-2xl text-white shadow-blue-500/30"><Bot className="w-14 h-14" /></div>
                    <div className="space-y-2 px-4">
                        <h2 className="text-4xl font-black text-slate-900 tracking-tighter leading-tight uppercase font-sans">Active, {physicianId}</h2>
                        <p className="text-slate-500 font-bold text-xs uppercase tracking-[0.2em] leading-relaxed">Identity Verified. Hospital Information System Synchronized. Awaiting Input.</p>
                    </div>
                    <button onClick={() => setShowWizard(true)} className="flex items-center justify-center gap-4 px-10 py-5 bg-blue-600 text-white rounded-full font-black text-lg shadow-2xl hover:bg-blue-700 transition-all hover:scale-105 active:scale-95 shadow-blue-500/30 leading-none uppercase tracking-widest cursor-pointer"><PlusCircle className="w-6 h-6" /> Start Clinical Case</button>
                </motion.div>
            ) : messages.map((msg, idx) => (
              <div key={idx} className={`flex gap-4 ${msg.role === 'user' ? 'flex-row-reverse' : ''}`}>
                <div className={`w-10 h-10 rounded-xl flex-shrink-0 flex items-center justify-center ${msg.role === 'user' ? 'bg-white border' : 'bg-blue-600 text-white shadow-lg shadow-blue-500/20'}`}><User className="w-5 h-5" /></div>
                <div className={`max-w-xl px-5 py-3 rounded-2xl shadow-sm ${msg.role === 'user' ? 'bg-blue-600 text-white' : 'bg-white border border-slate-100'} whitespace-pre-wrap not-italic text-[13px] tracking-normal lowercase normal-case`}>{msg.content}</div>
              </div>
            ))}
          </AnimatePresence>
          {loading && <div className="text-[10px] text-slate-400 font-bold uppercase animate-pulse flex items-center gap-2"><div className="w-2 h-2 bg-blue-600 rounded-full animate-bounce"/> Pulling Intelligence Thread...</div>}
        </div>
        {currentResearchId && (
            <div className="p-6 border-t border-slate-100 bg-white">
                <div className="max-w-2xl mx-auto flex gap-3">
                    <input type="text" value={inputValue} onChange={(e) => setInputValue(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && handleSearch()} placeholder="Ask a clinical follow-up..." className="flex-1 bg-slate-50 border-2 border-slate-100 rounded-full px-6 py-4 text-sm focus:border-blue-400 transition-all font-medium outline-none" />
                    <button onClick={() => handleSearch()} disabled={loading} className="w-14 h-14 bg-blue-600 text-white rounded-full flex items-center justify-center shadow-xl active:scale-90 transition-all cursor-pointer"><Send className="w-6 h-6" /></button>
                </div>
            </div>
        )}
      </div>

      {/* MODALS */}
      <AnimatePresence>
        {showWizard && (
          <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-md z-[100] flex items-center justify-center p-4">
            <motion.div initial={{ scale: 0.9, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} className="bg-white rounded-[48px] w-full max-w-sm shadow-2xl overflow-hidden px-10 py-12 relative flex flex-col font-sans">
              <button onClick={() => setShowWizard(false)} className="absolute top-8 left-8 text-slate-300 hover:text-red-500 transition-colors cursor-pointer"><ArrowLeft className="w-6 h-6" /></button>
              <div className="text-center mb-10"><h2 className="text-2xl font-black text-blue-600 uppercase">Onboarding</h2><p className="text-[10px] text-slate-400 font-bold uppercase tracking-[0.2em] mt-1">Diagnostic Intelligence Unit</p></div>
              <div className="space-y-5">
                <div className="space-y-1"><label className="text-[10px] font-bold text-slate-400 uppercase ml-2">Patient Name</label><input autoFocus className="w-full bg-slate-100 border-2 border-slate-50 rounded-2xl px-5 py-3.5 text-xs font-bold outline-none focus:border-blue-400 focus:bg-white transition-all shadow-inner" placeholder="Subject Identity..." value={patientData.name} onChange={e => setPatientData({...patientData, name: e.target.value})} /></div>
                <div className="space-y-1"><label className="text-[10px] font-bold text-slate-400 uppercase ml-2">Diagnosis</label><input className="w-full bg-slate-100 border-2 border-slate-50 rounded-2xl px-5 py-3.5 text-xs font-bold outline-none focus:border-blue-400 focus:bg-white transition-all shadow-inner" placeholder="Medical Condition..." value={patientData.disease} onChange={e => setPatientData({...patientData, disease: e.target.value})} /></div>
                <div className="space-y-1"><label className="text-[10px] font-bold text-slate-400 uppercase ml-2">Search Case</label><input className="w-full bg-slate-100 border-2 border-slate-50 rounded-2xl px-5 py-3.5 text-xs font-bold outline-none focus:border-blue-400 focus:bg-white transition-all shadow-inner" placeholder="Research Goal..." value={patientData.query} onChange={e => setPatientData({...patientData, query: e.target.value})} /></div>
                <div className="space-y-1"><label className="text-[10px] font-bold text-slate-400 uppercase ml-2">Locale</label><input className="w-full bg-slate-100 border-2 border-slate-50 rounded-2xl px-5 py-3.5 text-xs font-bold outline-none focus:border-blue-400 focus:bg-white transition-all shadow-inner" placeholder="Region..." value={patientData.location} onChange={e => setPatientData({...patientData, location: e.target.value})} /></div>
                <button onClick={() => handleSearch(patientData, true)} disabled={!patientData.disease} className="w-full py-5 bg-blue-600 text-white text-[10px] font-black rounded-3xl mt-4 uppercase tracking-widest active:scale-95 transition-all leading-none shadow-xl shadow-blue-500/20 cursor-pointer">Initialize Analysis</button>
              </div>
            </motion.div>
          </div>
        )}

        {showLogoutConfirm && (
            <div className="fixed inset-0 bg-slate-900/40 backdrop-blur-lg z-[200] flex items-center justify-center p-4" onClick={() => setShowLogoutConfirm(false)}>
                <motion.div initial={{ scale: 0.95, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} className="bg-white rounded-[40px] w-full max-w-sm shadow-2xl p-10 text-center relative" onClick={e => e.stopPropagation()}>
                    <div className="w-20 h-20 bg-red-50 text-red-600 rounded-3xl flex items-center justify-center mx-auto mb-6">
                        <AlertTriangle className="w-10 h-10" />
                    </div>
                    <h2 className="text-2xl font-black text-slate-900 mb-2 uppercase tracking-tighter">Confirm Logout</h2>
                    <p className="text-slate-500 font-bold text-[10px] uppercase tracking-widest leading-relaxed mb-8">Are you sure you want to end this clinical session and lock the terminal?</p>
                    <div className="flex flex-col gap-3">
                        <button onClick={executeLogout} className="w-full py-4 bg-red-600 text-white font-black rounded-2xl shadow-xl shadow-red-500/20 hover:bg-red-700 active:scale-95 transition-all uppercase tracking-widest text-[10px] cursor-pointer">Terminate Session</button>
                        <button onClick={() => setShowLogoutConfirm(false)} className="w-full py-4 bg-slate-100 text-slate-600 font-black rounded-2xl hover:bg-slate-200 active:scale-95 transition-all uppercase tracking-widest text-[10px] cursor-pointer">Stay Logged In</button>
                    </div>
                </motion.div>
            </div>
        )}
      </AnimatePresence>
    </div>
  );
}

export default App;
