import React, { useState, useEffect, useRef } from 'react';
import axios from 'axios';
import ForceGraph2D from 'react-force-graph-2d';
import {
  BarChart3,
  Network,
  ChevronRight,
  ChevronDown,
  Search,
  PlusCircle,
  X,
  Loader2,
  CheckCircle2,
  Globe,
  Database,
  FileText,
  ExternalLink,
  Upload,
  Link as LinkIcon,
  Bot,
  Filter,
  Eye,
  Calendar,
  Newspaper,
  BookOpen,
  Mic2,
  Clock,
  Tag as TagIcon,
  Send,
  Activity,
  Briefcase
} from 'lucide-react';

// API Configuration
const API_BASE_URL = import.meta.env.VITE_API_BASE_URL || '';
axios.defaults.baseURL = API_BASE_URL;

function App() {
  const [activeView, setActiveView] = useState('Overview');
  const [stats, setStats] = useState({ total_crawls: 0, total_chunks: 0, total_discovered_urls: 0, active_jobs: 0, completed_jobs: 0 });
  const [recent, setRecent] = useState([]);
  const [sitemaps, setSitemaps] = useState([]);
  const [resources, setResources] = useState([]);
  const [jobs, setJobs] = useState([]);

  const [isPaneOpen, setIsPaneOpen] = useState(false);
  const [isIngestOpen, setIsIngestOpen] = useState(false);
  const [modalTab, setModalTab] = useState('Ingest');
  const [expandedSitemap, setExpandedSitemap] = useState(null);
  const [expandedCategory, setExpandedCategory] = useState(null);
  const [sitemapUrls, setSitemapUrls] = useState([]);
  const [discoveredLinks, setDiscoveredLinks] = useState([]);
  const [selectedLinks, setSelectedLinks] = useState([]);

  const [searchUrl, setSearchUrl] = useState('');
  const [globalSearch, setGlobalSearch] = useState('');
  const [localSearch, setLocalSearch] = useState({});
  const [domainSearch, setDomainSearch] = useState({});
  const [loading, setLoading] = useState(false);

  // Chat states
  const [chatMessages, setChatMessages] = useState([
    { role: 'assistant', content: 'Hello! I\'m your Ameilon research assistant. Ask me anything about climate finance, ESG, or your ingested knowledge base.' }
  ]);
  const [chatInput, setChatInput] = useState('');
  const [chatLoading, setChatLoading] = useState(false);
  const chatEndRef = useRef(null);

  // Form states
  const [crawlUrl, setCrawlUrl] = useState('');
  const [tagInput, setTagInput] = useState('');
  const [tags, setTags] = useState(['News']);
  const [isDragging, setIsDragging] = useState(false);

  const fetchData = async () => {
    try {
      const s = await axios.get('/stats'); setStats(s.data);
      const r = await axios.get('/recent'); setRecent(r.data);
      const sm = await axios.get('/sitemaps'); if (sm.data?.length > 0) setSitemaps(sm.data);
      const rs = await axios.get('/resources'); setResources(rs.data || []);
      const jb = await axios.get('/jobs'); setJobs(jb.data || []);
    } catch (e) { console.warn("Sync failed"); }
  };

  useEffect(() => {
    fetchData();
    const inv = setInterval(fetchData, 15000);
    return () => clearInterval(inv);
  }, []);

  useEffect(() => {
    chatEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [chatMessages]);

  const dResources = resources.length > 0 ? resources : [
    { title: 'Global Carbon Report 2024', url: 'https://climate.ai/reports/carbon-24.pdf', tags: ['PDF Intelligence', 'Stable'], date: '2024-03-29' },
    { title: 'UN Climate Summit Highlights', url: 'https://un.org/news/cop28-outcomes', tags: ['News', 'Live'], date: '2024-03-30' }
  ];

  const categories = ['News', 'Web Page', 'Blog', 'Conference', 'PDF Intelligence', 'Datasets & CSVs', 'Uploaded'];

  const getIcon = (cat) => {
    if (cat.includes('News')) return <Newspaper size={18} color="#f97316" />;
    if (cat.includes('Web')) return <Globe size={18} color="#10b981" />;
    if (cat.includes('Blog')) return <BookOpen size={18} color="#0ea5e9" />;
    if (cat.includes('Conference')) return <Mic2 size={18} color="#a855f7" />;
    if (cat.includes('PDF')) return <FileText size={18} color="#ef4444" />;
    if (cat.includes('Dataset')) return <Database size={18} color="#eab308" />;
    return <TagIcon size={18} color="#444" />;
  };

  const filterResources = (cat) => {
    return dResources.filter(r => {
      const rTags = r.tags || [];
      const inCat = rTags.includes(cat) || (cat === 'Uploaded' && r.url.startsWith('file://'));
      const matchesGlobal = (r.title || '').toLowerCase().includes(globalSearch.toLowerCase()) ||
        r.url.toLowerCase().includes(globalSearch.toLowerCase());
      const matchesLocal = !localSearch[cat] || (r.title || '').toLowerCase().includes(localSearch[cat].toLowerCase());
      return inCat && matchesGlobal && matchesLocal;
    });
  };

  const handleDiscover = async () => {
    setLoading(true);
    try {
      const res = await axios.post('/discover', { url: crawlUrl, pattern: '/news/' });
      setDiscoveredLinks(res.data.links || []);
      setSelectedLinks([]);
    } catch (e) { console.error(e); }
    setLoading(false);
  };

  const handleBulkIngest = async () => {
    setLoading(true);
    try {
      for (const url of selectedLinks) {
        await axios.post('/crawl', { url, tags });
      }
      setIsIngestOpen(false);
      setDiscoveredLinks([]);
      fetchData();
    } catch (e) { console.error(e); }
    setLoading(false);
  };

  const handleSingleIngest = async () => {
    setLoading(true);
    try {
      await axios.post('/crawl', { url: crawlUrl, tags });
      setIsIngestOpen(false);
      fetchData();
    } catch (e) { console.error(e); }
    setLoading(false);
  };

  const addTag = () => { if (tagInput && !tags.includes(tagInput)) { setTags([...tags, tagInput]); setTagInput(''); } };
  const removeTag = (t) => setTags(tags.filter(tag => tag !== t));

  const safeHostname = (url) => { try { return new URL(url).hostname; } catch (e) { return url; } };

  const sendChat = async () => {
    if (!chatInput.trim() || chatLoading) return;
    const userMsg = { role: 'user', content: chatInput.trim() };
    const newHistory = [...chatMessages, userMsg];
    setChatMessages(newHistory);
    setChatInput('');
    setChatLoading(true);
    try {
      const historyPayload = newHistory.slice(1).map(m => ({ role: m.role, content: m.content }));
      const res = await axios.post('/chat', { message: userMsg.content, history: historyPayload.slice(0, -1) });
      setChatMessages(prev => [...prev, { role: 'assistant', content: res.data.reply }]);
    } catch (e) {
      setChatMessages(prev => [...prev, { role: 'assistant', content: 'Sorry, I encountered an error. Please try again.' }]);
    }
    setChatLoading(false);
  };

  return (
    <div className="ameilon-suite">
      <div className={`pane-overlay ${isPaneOpen || isIngestOpen ? 'open' : ''}`} onClick={() => { setIsPaneOpen(false); setIsIngestOpen(false); }} />

      <aside className="sidebar">
        <div className="logo-link"><span className="logo-text">AMEILON</span></div>
        <ul className="sidebar-nav">
          <li><a href="#" className={activeView === 'Overview' ? 'active' : ''} onClick={(e) => { e.preventDefault(); setActiveView('Overview'); }}><BarChart3 size={16} /> Overview</a></li>
          <li><a href="#" className={activeView === 'Knowledge' ? 'active' : ''} onClick={(e) => { e.preventDefault(); setActiveView('Knowledge'); }}><Network size={16} /> Knowledge</a></li>
        </ul>
        <div className="sidebar-cta-container">
          <button className="nav-cta" style={{ width: '100%', border: 'none' }} onClick={() => { setModalTab('Ingest'); setIsIngestOpen(true); }}><PlusCircle size={14} /> INGEST DATA</button>
        </div>
      </aside>

      <main className="main-content">
        {activeView === 'Overview' ? (
          <section className="hero" style={{ height: 'auto', minHeight: '100vh', alignItems: 'flex-start', paddingTop: '80px' }}>
            <div style={{ width: '100%', maxWidth: '1200px', margin: '0 auto' }}>
              <div className="card-badge" style={{ marginBottom: '20px' }}>Ameilon v1.8</div>
              <h1 className="hero-title" style={{ marginBottom: '60px' }}>Neural <span className="accent">Climate</span> Hub</h1>

              {/* --- REAL STAT CARDS --- */}
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: '20px', marginBottom: '50px' }}>

                {/* Documents */}
                <div className="collection-card" style={{ padding: '28px', display: 'flex', flexDirection: 'column', gap: '12px' }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                    <FileText size={20} color="#f97316" />
                    <span style={{ fontSize: '9px', color: '#f97316', border: '1px solid #f97316', padding: '2px 8px', borderRadius: '10px', letterSpacing: '1px' }}>LIVE</span>
                  </div>
                  <div style={{ fontSize: '42px', fontWeight: '900', lineHeight: 1 }}>{stats.total_crawls || 0}</div>
                  <div style={{ fontSize: '11px', color: '#666', textTransform: 'uppercase', letterSpacing: '2px' }}>Documents</div>
                  <div style={{ fontSize: '10px', color: '#444' }}>{stats.total_chunks || 0} chunks indexed</div>
                </div>

                {/* URLs */}
                <div className="collection-card" style={{ padding: '28px', display: 'flex', flexDirection: 'column', gap: '12px' }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                    <Globe size={20} color="#f97316" />
                    <span style={{ fontSize: '9px', color: '#f97316', border: '1px solid #f97316', padding: '2px 8px', borderRadius: '10px', letterSpacing: '1px' }}>LIVE</span>
                  </div>
                  <div style={{ fontSize: '42px', fontWeight: '900', lineHeight: 1 }}>{stats.total_discovered_urls || 0}</div>
                  <div style={{ fontSize: '11px', color: '#666', textTransform: 'uppercase', letterSpacing: '2px' }}>Discovered URLs</div>
                  <div style={{ fontSize: '10px', color: '#444' }}>{stats.pending_urls || 0} pending crawl</div>
                </div>

                {/* Jobs */}
                <div className="collection-card" style={{ padding: '28px', display: 'flex', flexDirection: 'column', gap: '12px' }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                    <Briefcase size={20} color="#f97316" />
                    <div style={{ display: 'flex', gap: '6px' }}>
                      {(stats.active_jobs || 0) > 0 && (
                        <span style={{ fontSize: '9px', color: '#22c55e', border: '1px solid #22c55e', padding: '2px 8px', borderRadius: '10px', letterSpacing: '1px' }}>● ACTIVE</span>
                      )}
                      <span style={{ fontSize: '9px', color: '#444', border: '1px solid #333', padding: '2px 8px', borderRadius: '10px', letterSpacing: '1px' }}>DONE: {stats.completed_jobs || 0}</span>
                    </div>
                  </div>
                  <div style={{ fontSize: '42px', fontWeight: '900', lineHeight: 1 }}>{(stats.active_jobs || 0) + (stats.completed_jobs || 0)}</div>
                  <div style={{ fontSize: '11px', color: '#666', textTransform: 'uppercase', letterSpacing: '2px' }}>Jobs Run</div>
                  <div style={{ display: 'flex', gap: '8px', marginTop: '4px' }}>
                    <span style={{ fontSize: '10px', color: '#22c55e' }}>{stats.active_jobs || 0} active</span>
                    <span style={{ fontSize: '10px', color: '#444' }}>·</span>
                    <span style={{ fontSize: '10px', color: '#666' }}>{stats.completed_jobs || 0} completed</span>
                  </div>
                </div>
              </div>

              {/* Recent Jobs Feed */}
              {jobs.length > 0 && (
                <div className="collection-card" style={{ padding: '24px', marginBottom: '40px' }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '16px' }}>
                    <h3 style={{ fontSize: '13px', fontWeight: 'bold', letterSpacing: '2px', textTransform: 'uppercase' }}>Recent Jobs</h3>
                    <Activity size={14} color="#f97316" />
                  </div>
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '8px', maxHeight: '200px', overflowY: 'auto' }}>
                    {jobs.slice(0, 10).map((job, i) => (
                      <div key={i} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '10px 14px', background: '#080808', borderRadius: '4px', border: '1px solid #111' }}>
                        <div style={{ display: 'flex', alignItems: 'center', gap: '10px', overflow: 'hidden' }}>
                          <span style={{
                            width: '7px', height: '7px', borderRadius: '50%', flexShrink: 0,
                            background: job.status === 'active' ? '#22c55e' : '#333'
                          }} />
                          <span style={{ fontSize: '11px', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', color: '#bbb' }}>{job.url || 'Unknown'}</span>
                        </div>
                        <span style={{
                          fontSize: '9px', padding: '2px 8px', borderRadius: '10px', flexShrink: 0,
                          color: job.status === 'active' ? '#22c55e' : '#555',
                          border: `1px solid ${job.status === 'active' ? '#22c55e' : '#333'}`
                        }}>{job.status.toUpperCase()}</span>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* --- CHAT WINDOW --- */}
              <div className="collection-card" style={{ display: 'flex', flexDirection: 'column', overflow: 'hidden', minHeight: '520px' }}>
                <div style={{ padding: '24px 28px', borderBottom: '1px solid #111', display: 'flex', alignItems: 'center', gap: '12px' }}>
                  <Bot size={18} color="#f97316" />
                  <h3 style={{ fontSize: '13px', fontWeight: 'bold', letterSpacing: '2px', textTransform: 'uppercase', margin: 0 }}>Ameilon Research Assistant</h3>
                  <span style={{ marginLeft: 'auto', fontSize: '9px', color: '#22c55e', border: '1px solid #22c55e', padding: '2px 8px', borderRadius: '10px' }}>● ONLINE</span>
                </div>

                {/* Messages */}
                <div style={{ flex: 1, overflowY: 'auto', padding: '24px 28px', display: 'flex', flexDirection: 'column', gap: '16px', minHeight: '360px', maxHeight: '400px' }}>
                  {chatMessages.map((msg, i) => (
                    <div key={i} style={{ display: 'flex', justifyContent: msg.role === 'user' ? 'flex-end' : 'flex-start' }}>
                      <div style={{
                        maxWidth: '75%',
                        padding: '12px 16px',
                        borderRadius: msg.role === 'user' ? '18px 18px 4px 18px' : '18px 18px 18px 4px',
                        background: msg.role === 'user' ? '#f97316' : '#111',
                        border: msg.role === 'user' ? 'none' : '1px solid #1e1e1e',
                        fontSize: '13px',
                        lineHeight: '1.6',
                        color: msg.role === 'user' ? '#000' : '#ccc',
                        fontWeight: msg.role === 'user' ? '600' : '400'
                      }}>
                        {msg.content}
                      </div>
                    </div>
                  ))}
                  {chatLoading && (
                    <div style={{ display: 'flex', justifyContent: 'flex-start' }}>
                      <div style={{ padding: '12px 16px', background: '#111', border: '1px solid #1e1e1e', borderRadius: '18px 18px 18px 4px', display: 'flex', gap: '4px', alignItems: 'center' }}>
                        <span style={{ width: '6px', height: '6px', background: '#f97316', borderRadius: '50%', animation: 'pulse 1s infinite' }} />
                        <span style={{ width: '6px', height: '6px', background: '#f97316', borderRadius: '50%', animation: 'pulse 1s infinite 0.2s' }} />
                        <span style={{ width: '6px', height: '6px', background: '#f97316', borderRadius: '50%', animation: 'pulse 1s infinite 0.4s' }} />
                      </div>
                    </div>
                  )}
                  <div ref={chatEndRef} />
                </div>

                {/* Input */}
                <div style={{ padding: '16px 28px', borderTop: '1px solid #111', display: 'flex', gap: '12px', alignItems: 'center' }}>
                  <input
                    value={chatInput}
                    onChange={e => setChatInput(e.target.value)}
                    onKeyDown={e => e.key === 'Enter' && !e.shiftKey && sendChat()}
                    placeholder="Ask about climate finance, ESG data, or your knowledge base..."
                    className="form-input"
                    style={{ flex: 1, marginBottom: 0, borderRadius: '25px', paddingLeft: '20px', background: '#0a0a0a' }}
                  />
                  <button
                    onClick={sendChat}
                    disabled={chatLoading || !chatInput.trim()}
                    className="nav-cta"
                    style={{ padding: '12px 20px', border: 'none', borderRadius: '50%', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0, opacity: (!chatInput.trim() || chatLoading) ? 0.4 : 1 }}
                  >
                    <Send size={16} />
                  </button>
                </div>
              </div>
            </div>
          </section>
        ) : (
          <section className="collections" style={{ paddingTop: '60px' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-end', marginBottom: '60px' }}>
              <div><h2 className="hero-title" style={{ fontSize: '48px' }}>Knowledge Hub</h2><p className="hero-description">Multi-source intelligence explorer with tagging.</p></div>
              <button className="nav-cta" style={{ padding: '15px 40px', border: 'none' }} onClick={() => { setModalTab('Ingest'); setIsIngestOpen(true); }}>INGEST DATA</button>
            </div>

            <div className="grid" style={{ gridTemplateColumns: 'repeat(3, 1fr)', gap: '30px', marginBottom: '40px' }}>
              <div className="collection-card" style={{ padding: '30px', textAlign: 'center' }}><FileText size={24} color="#f97316" /><h3 className="card-title">{dResources.length}</h3><p className="card-subtitle">Source Units</p></div>
              <div className="collection-card" style={{ padding: '30px', textAlign: 'center' }}><Globe size={24} color="#f97316" /><h3 className="card-title">{stats.total_discovered_urls || 1204}</h3><p className="card-subtitle">Global URLs</p></div>
              <div className="collection-card" style={{ padding: '30px', textAlign: 'center' }}><Bot size={24} color="#f97316" /><h3 className="card-title">12</h3><p className="card-subtitle">Neural Agents</p></div>
            </div>

            <div className="collection-card" style={{ padding: '0', background: '#050505', height: '600px', overflow: 'hidden', marginBottom: '60px' }}>
              <ForceGraph2D graphData={{ nodes: recent.map(r => ({ id: r.url, name: r.title, val: 4 })), links: [] }} nodeColor={() => '#f97316'} width={1100} height={600} />
            </div>

            <div id="library-explorer-root" style={{ marginBottom: '80px' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '40px' }}>
                <h3 className="hero-title" style={{ fontSize: '28px', marginBottom: 0 }}>Library Explorer</h3>
                <div style={{ position: 'relative', width: '400px' }}>
                  <Search size={18} style={{ position: 'absolute', left: '20px', top: '50%', transform: 'translateY(-50%)', opacity: 0.3 }} />
                  <input value={globalSearch} onChange={e => setGlobalSearch(e.target.value)} placeholder="Search tags/titles..." className="form-input" style={{ paddingLeft: '55px', background: '#111', borderRadius: '25px' }} />
                </div>
              </div>

              {categories.map((cat, i) => {
                const results = filterResources(cat);
                return (
                  <div key={i} style={{ border: '1px solid #111', borderRadius: '8px', overflow: 'hidden', background: '#0a0a0a', marginBottom: '15px' }}>
                    <div style={{ padding: '20px', cursor: 'pointer', display: 'flex', justifyContent: 'space-between' }} onClick={() => setExpandedCategory(expandedCategory === cat ? null : cat)}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '15px' }}>{getIcon(cat)} <span style={{ fontWeight: 'bold' }}>{cat}</span></div>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '20px' }}>
                        <span style={{ fontSize: '11px', color: '#444' }}>{results.length} Matches</span>
                        <ChevronDown size={18} />
                      </div>
                    </div>
                    {expandedCategory === cat && (
                      <div style={{ padding: '30px', background: '#000', borderTop: '1px solid #111' }}>
                        <div className="grid" style={{ gridTemplateColumns: 'repeat(auto-fill, minmax(320px, 1fr))', gap: '20px' }}>
                          {cat === 'News' ? (
                            Object.entries(
                              results.reduce((acc, r) => {
                                const d = safeHostname(r.url);
                                if (!acc[d]) acc[d] = [];
                                acc[d].push(r);
                                return acc;
                              }, {})
                            ).map(([domain, items]) => {
                              const filtered = items.filter(it =>
                                !domainSearch[domain] || it.title.toLowerCase().includes(domainSearch[domain].toLowerCase())
                              );
                              return (
                                <div key={domain} className="collection-card" style={{ padding: '25px', display: 'flex', flexDirection: 'column', border: '1px solid #222', minHeight: '400px' }}>
                                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '20px' }}>
                                    <div style={{ display: 'flex', alignItems: 'center', gap: '10px', overflow: 'hidden' }}>
                                      <Globe size={14} color="#f97316" />
                                      <h4 style={{ fontSize: '14px', fontWeight: 'bold', margin: 0, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{domain}</h4>
                                    </div>
                                    <span style={{ fontSize: '10px', color: '#444', flexShrink: 0 }}>{filtered.length} Items</span>
                                  </div>

                                  <div style={{ position: 'relative', marginBottom: '20px' }}>
                                    <Search size={14} style={{ position: 'absolute', left: '12px', top: '50%', transform: 'translateY(-50%)', opacity: 0.3 }} />
                                    <input
                                      value={domainSearch[domain] || ''}
                                      onChange={e => setDomainSearch({ ...domainSearch, [domain]: e.target.value })}
                                      placeholder={`Search ${domain}...`}
                                      className="form-input"
                                      style={{ marginBottom: 0, padding: '10px 10px 10px 35px', fontSize: '12px', background: '#050505', border: '1px solid #111' }}
                                    />
                                  </div>

                                  <div style={{ display: 'flex', flexDirection: 'column', gap: '10px', flex: 1, overflowY: 'auto', paddingRight: '5px' }}>
                                    {filtered.length > 0 ? filtered.map((r, idx) => (
                                      <div key={idx} style={{ padding: '15px', background: '#080808', border: '1px solid #111', borderRadius: '4px' }}>
                                        <h5 style={{ fontSize: '12px', fontWeight: '600', marginBottom: '8px', lineHeight: '1.4' }}>{r.title}</h5>
                                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                                          <span style={{ fontSize: '9px', color: '#444' }}>{r.date || 'Recent'}</span>
                                          <a href={r.url} target="_blank" rel="noreferrer" style={{ fontSize: '9px', color: '#f97316', textDecoration: 'none', fontWeight: 'bold', display: 'flex', alignItems: 'center', gap: '3px' }}>
                                            LAUNCH <ExternalLink size={10} />
                                          </a>
                                        </div>
                                      </div>
                                    )) : (
                                      <div style={{ textAlign: 'center', padding: '40px 0', opacity: 0.3, fontSize: '11px' }}>No matches found</div>
                                    )}
                                  </div>
                                </div>
                              );
                            })
                          ) : (
                            results.map((r, idx) => (
                              <div key={idx} className="collection-card" style={{ padding: '25px', border: '1px solid #111' }}>
                                <div style={{ display: 'flex', flexWrap: 'wrap', gap: '5px', marginBottom: '10px' }}>
                                  {(r.tags || []).map((t, ti) => <span key={ti} style={{ fontSize: '8px', color: '#f97316', border: '1px solid #f97316', padding: '1px 5px', borderRadius: '10px' }}>{t}</span>)}
                                </div>
                                <h4 style={{ fontSize: '13px', fontWeight: 'bold' }}>{r.title}</h4>
                                <p style={{ fontSize: '9px', color: '#444', wordBreak: 'break-all' }}>{r.url}</p>
                                <div style={{ display: 'flex', gap: '8px', marginTop: '15px' }}>
                                  <a href={r.url} target="_blank" rel="noreferrer" className="nav-cta" style={{ padding: '8px 12px', fontSize: '9px', border: 'none', background: '#111' }}>READ</a>
                                </div>
                              </div>
                            ))
                          )}
                        </div>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </section>
        )}
      </main>

      <div className={`right-pane ${isIngestOpen ? 'open' : ''}`}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '40px' }}>
          <h2 className="hero-title" style={{ fontSize: '24px' }}>Add <span className="accent">Resource</span></h2>
          <X onClick={() => setIsIngestOpen(false)} style={{ cursor: 'pointer' }} size={24} />
        </div>

        <div style={{ display: 'flex', gap: '20px', marginBottom: '30px', borderBottom: '1px solid #111', paddingBottom: '10px' }}>
          <h3 className={`tab-btn ${modalTab === 'Ingest' ? 'active' : ''}`} onClick={() => setModalTab('Ingest')}>DISCOVER</h3>
          <h3 className={`tab-btn ${modalTab === 'Sitemaps' ? 'active' : ''}`} onClick={() => setModalTab('Sitemaps')}>SITEMAPS</h3>
          <h3 className={`tab-btn ${modalTab === 'Documents' ? 'active' : ''}`} onClick={() => setModalTab('Documents')}>DOCS</h3>
        </div>

        <div style={{ flex: 1 }}>
          {modalTab === 'Ingest' && (
            <div>
              <div className="collection-card" style={{ padding: '25px', marginBottom: '20px' }}>
                <h4 className="card-subtitle" style={{ marginBottom: '10px' }}>1. URL & TARGETING</h4>
                <input value={crawlUrl} onChange={e => setCrawlUrl(e.target.value)} placeholder="https://..." className="form-input" />

                <h4 className="card-subtitle" style={{ margin: '15px 0 10px' }}>2. ASSIGN TAGS</h4>
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: '8px', marginBottom: '10px' }}>
                  {tags.map((t, idx) => <span key={idx} style={{ background: '#f97316', color: '#000', fontSize: '11px', padding: '2px 8px', borderRadius: '15px', display: 'flex', alignItems: 'center', gap: '5px' }}>{t} <X size={10} onClick={() => removeTag(t)} style={{ cursor: 'pointer' }} /></span>)}
                </div>
                <div style={{ display: 'flex', gap: '10px' }}>
                  <input value={tagInput} onChange={e => setTagInput(e.target.value)} onKeyPress={e => e.key === 'Enter' && addTag()} placeholder="New tag..." className="form-input" style={{ flex: 1, marginBottom: 0 }} />
                  <button onClick={addTag} className="nav-cta" style={{ padding: '5px 15px', border: 'none' }}>ADD</button>
                </div>
              </div>

              <div style={{ display: 'flex', gap: '15px', marginBottom: '30px' }}>
                <button onClick={handleDiscover} className="nav-cta" style={{ flex: 1, border: 'none', background: '#222' }} disabled={loading}>
                  {loading ? <Loader2 className="animate-spin" size={16} /> : 'DISCOVER SUB-PAGES'}
                </button>
                <button onClick={handleSingleIngest} className="nav-cta" style={{ flex: 1, border: 'none' }} disabled={loading}>
                  FETCH & MAP ONLY
                </button>
              </div>

              {discoveredLinks.length > 0 && (
                <div className="collection-card" style={{ padding: '20px' }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '15px' }}>
                    <h4 className="card-title" style={{ fontSize: '14px' }}>{discoveredLinks.length} Links Found</h4>
                    <button onClick={() => setSelectedLinks(selectedLinks.length === discoveredLinks.length ? [] : discoveredLinks)} className="tab-btn" style={{ fontSize: '9px' }}>SELECT ALL</button>
                  </div>
                  <div style={{ maxHeight: '300px', overflowY: 'auto', display: 'flex', flexDirection: 'column', gap: '5px' }}>
                    {discoveredLinks.map((l, idx) => (
                      <div key={idx} style={{ display: 'flex', alignItems: 'center', gap: '10px', padding: '10px', background: '#050505', borderRadius: '5px' }}>
                        <input type="checkbox" checked={selectedLinks.includes(l)} onChange={() => setSelectedLinks(selectedLinks.includes(l) ? selectedLinks.filter(x => x !== l) : [...selectedLinks, l])} />
                        <span style={{ fontSize: '11px', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{l}</span>
                      </div>
                    ))}
                  </div>
                  <button onClick={handleBulkIngest} className="nav-cta" style={{ width: '100%', marginTop: '20px', border: 'none' }} disabled={selectedLinks.length === 0}>
                    INGEST {selectedLinks.length} SELECTED ASSETS
                  </button>
                </div>
              )}
            </div>
          )}

          {modalTab === 'Sitemaps' && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '15px' }}>
              {dSitemaps.map((s, i) => (
                <div key={i} style={{ border: '1px solid #222', borderRadius: '12px', background: '#0a0a0a' }}>
                  <div style={{ padding: '20px', cursor: 'pointer', display: 'flex', justifyContent: 'space-between' }} onClick={() => toggleSitemapAccordion(s.source)}>
                    <div><h4 style={{ fontSize: '13px', fontWeight: 'bold' }}>{safeHostname(s.source)}</h4><p style={{ fontSize: '10px', color: '#444' }}>{s.url_count} URLs</p></div>
                    <ChevronDown size={14} />
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

export default App;
