import { useState, useEffect, useRef } from 'react'
import ReactMarkdown from 'react-markdown'
import { io, Socket } from 'socket.io-client'

interface Message {
  id: string
  role: 'user' | 'assistant'
  content: string
}

interface Session {
  id: string
  title: string
  _count: { messages: number }
}

interface Doc {
  id: string
  filename: string
  mimeType: string
  createdAt: string
  indexed: boolean
}

type Tab = 'chat' | 'knowledge' | 'settings' | 'csintents'

interface CsIntent {
  id: string
  intent: string
  priority: number
  patterns: string[]
  response: string
  isActive: boolean
}

const API = import.meta.env.VITE_API_URL || 'http://localhost:3000'

function getToken() { return localStorage.getItem('token') }
function getCompanyId() { return localStorage.getItem('companyId') }
function getCompanyName() { return localStorage.getItem('companyName') }

function authHeaders(): Record<string, string> {
  const h: Record<string, string> = {}
  const token = getToken()
  const cid = getCompanyId()
  if (token) h['Authorization'] = `Bearer ${token}`
  if (cid) h['x-company-id'] = cid
  return h
}

function LoginPage({ onLogin }: { onLogin: () => void }) {
  const [mode, setMode] = useState<'login' | 'register'>('login')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [companyName, setCompanyName] = useState('')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)

  const submit = async () => {
    setBusy(true); setError('')
    try {
      if (mode === 'register') {
        const res = await fetch(`${API}/auth/register`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ email, password, companyName }),
        })
        if (!res.ok) { const e = await res.json(); throw new Error(e.message || 'Registration failed') }
        const data = await res.json()
        localStorage.setItem('token', data.token)
        localStorage.setItem('companyId', data.companyId)
        localStorage.setItem('companyName', data.companyName)
      } else {
        const res = await fetch(`${API}/auth/login`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ email, password }),
        })
        if (!res.ok) { const e = await res.json(); throw new Error(e.message || 'Login failed') }
        const data = await res.json()
        localStorage.setItem('token', data.token)
        localStorage.setItem('companyId', data.companyId)
        localStorage.setItem('companyName', data.companyName)
      }
      onLogin()
    } catch (err) {
      setError((err as Error).message)
    }
    setBusy(false)
  }

  return (
    <div className="app">
      <main className="main-area" style={{ display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
        <div className="login-form">
          <div className="login-header">
            <h1>Hermes AI</h1>
            <p className="login-subtitle">{mode === 'login' ? 'Sign in to your company' : 'Create a new company'}</p>
          </div>
          {error && <div className="login-error">{error}</div>}
          {mode === 'register' && (
            <div className="login-field">
              <label>Company Name</label>
              <input value={companyName} onChange={e => setCompanyName(e.target.value)} placeholder="e.g. PT Maju Jaya" />
            </div>
          )}
          <div className="login-field">
            <label>Email</label>
            <input value={email} onChange={e => setEmail(e.target.value)} placeholder="admin@company.com" type="email" />
          </div>
          <div className="login-field">
            <label>Password</label>
            <input value={password} onChange={e => setPassword(e.target.value)} placeholder="Min 6 characters" type="password" />
          </div>
          <button className="btn-send login-btn" onClick={submit} disabled={busy}>
            {busy ? 'Please wait...' : mode === 'login' ? 'Sign In' : 'Create Account'}
          </button>
          <p className="login-toggle" onClick={() => { setMode(mode === 'login' ? 'register' : 'login'); setError('') }}>
            {mode === 'login' ? "Don't have an account? Register" : 'Already have an account? Sign In'}
          </p>
        </div>
      </main>
    </div>
  )
}

function CsIntentForm({ initial, onSave, saving, onCancel }: {
  initial: CsIntent | null
  onSave: (d: Partial<CsIntent> & { patterns: string[] }) => void
  saving: boolean
  onCancel: () => void
}) {
  const [intent, setIntent] = useState(initial?.intent || 'greeting')
  const [priority, setPriority] = useState(String(initial?.priority ?? 50))
  const [patternsText, setPatternsText] = useState((initial?.patterns || []).join('\n'))
  const [response, setResponse] = useState(initial?.response || '')
  const [isActive, setIsActive] = useState(initial?.isActive ?? true)

  const submit = () => {
    onSave({
      id: initial?.id,
      intent,
      priority: parseInt(priority) || 50,
      patterns: patternsText.split('\n').map(s => s.trim()).filter(Boolean),
      response,
      isActive,
    })
  }

  return (
    <div>
      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12, marginBottom: 12 }}>
        <div className="settings-field">
          <label>Intent Category</label>
          <select className="settings-select" value={intent} onChange={e => setIntent(e.target.value)}>
            <option value="greeting">greeting</option>
            <option value="thanks">thanks</option>
            <option value="farewell">farewell</option>
            <option value="identity">identity</option>
            <option value="confusion">confusion</option>
            <option value="out_of_scope">out_of_scope</option>
          </select>
        </div>
        <div className="settings-field">
          <label>Priority (lower = checked first)</label>
          <input className="settings-textinput" type="number" value={priority} onChange={e => setPriority(e.target.value)} />
        </div>
      </div>
      <div className="settings-field">
        <label>Patterns (one per line — message must contain ALL words in a pattern)</label>
        <textarea className="settings-textarea" value={patternsText} onChange={e => setPatternsText(e.target.value)} rows={3} placeholder="halo&#10;selamat pagi&#10;apa kabar" />
      </div>
      <div className="settings-field">
        <label>Response</label>
        <textarea className="settings-textarea" value={response} onChange={e => setResponse(e.target.value)} rows={3} placeholder="Halo! Ada yang bisa saya bantu?" />
      </div>
      <div className="settings-field" style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
        <input type="checkbox" checked={isActive} onChange={e => setIsActive(e.target.checked)} id="activeCheck" />
        <label htmlFor="activeCheck" style={{ margin: 0 }}>Active</label>
      </div>
      <div className="settings-actions">
        <button className="btn-send" onClick={submit} disabled={saving}>{saving ? 'Saving...' : 'Save'}</button>
        <button className="btn-delete-session" onClick={onCancel} style={{ padding: '6px 16px' }}>Cancel</button>
      </div>
    </div>
  )
}

function App() {
  const [loggedIn, setLoggedIn] = useState(!!getToken())

  if (!loggedIn) return <LoginPage onLogin={() => setLoggedIn(true)} />

  return <ChatApp onLogout={() => { localStorage.clear(); setLoggedIn(false) }} />
}

function ChatApp({ onLogout }: { onLogout: () => void }) {
  const [tab, setTab] = useState<Tab>('chat')
  const [sessions, setSessions] = useState<Session[]>([])
  const [activeSession, setActiveSession] = useState<string | null>(null)
  const [messages, setMessages] = useState<Message[]>([])
  const [input, setInput] = useState('')
  const [loading, setLoading] = useState(false)
  const [typing, setTyping] = useState(false)
  const messagesEndRef = useRef<HTMLDivElement>(null)
  const fileInputRef = useRef<HTMLInputElement>(null)
  const fileInputKbRef = useRef<HTMLInputElement>(null)
  const socketRef = useRef<Socket | null>(null)

  const [docs, setDocs] = useState<Doc[]>([])
  const [uploading, setUploading] = useState(false)
  const [uploadMsg, setUploadMsg] = useState('')

  const [systemPrompt, setSystemPrompt] = useState('')
  const [savingPrompt, setSavingPrompt] = useState(false)
  const [promptMsg, setPromptMsg] = useState('')

  const [llmProvider, setLlmProvider] = useState('ollama')
  const [llmModel, setLlmModel] = useState('')

  const groqModels = [
    'llama-3.3-70b-versatile',
    'llama-3.1-8b-instant',
    'mixtral-8x7b-32768',
    'gemma2-9b-it',
    'deepseek-r1-distill-llama-70b',
  ]

  useEffect(() => {
    if (llmProvider === 'ollama' && !llmModel) setLlmModel('hermes3')
    if (llmProvider === 'groq' && !llmModel) setLlmModel('llama-3.3-70b-versatile')
  }, [llmProvider])
  const [savingLlm, setSavingLlm] = useState(false)
  const [llmMsg, setLlmMsg] = useState('')

  const [csIntents, setCsIntents] = useState<CsIntent[]>([])
  const [editingIntent, setEditingIntent] = useState<CsIntent | null>(null)
  const [showIntentForm, setShowIntentForm] = useState(false)
  const [intentSaving, setIntentSaving] = useState(false)
  const [intentMsg, setIntentMsg] = useState('')

  useEffect(() => {
    loadSessions()
    loadDocs()
    loadSettings()
    loadCsIntents()
    setupSocket()
    return () => { socketRef.current?.disconnect() }
  }, [])

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' })
  }, [messages, typing])

  const authFetch = (url: string, opts: RequestInit = {}) =>
    fetch(url, { ...opts, headers: { ...authHeaders(), ...opts.headers } })

  const setupSocket = () => {
    const socket = io(API, {
      auth: { token: getToken(), companyId: getCompanyId() },
    })
    socketRef.current = socket
    socket.on('chat:reply', (data: { reply: string; sessionId: string }) => {
      setMessages(prev => [...prev, {
        id: Date.now().toString(),
        role: 'assistant',
        content: data.reply,
      }])
      setTyping(false)
      setLoading(false)
      loadSessions()
    })
    socket.on('chat:error', (data: { message: string }) => {
      setMessages(prev => [...prev, {
        id: Date.now().toString(),
        role: 'assistant',
        content: `Error: ${data.message}`,
      }])
      setTyping(false)
      setLoading(false)
    })
  }

  const loadSessions = async () => {
    try {
      const res = await authFetch(`${API}/chat/sessions`)
      if (!res.ok) throw new Error('Failed to load sessions')
      const data = await res.json()
      setSessions(Array.isArray(data) ? data : [])
    } catch (e) { console.error('loadSessions', e); setSessions([]) }
  }

  const loadMessages = async (sessionId: string) => {
    try {
      const res = await authFetch(`${API}/chat/sessions/${sessionId}`)
      if (!res.ok) throw new Error('Failed to load messages')
      const data = await res.json()
      setMessages(Array.isArray(data) ? data.map((m: any) => ({
        id: m.id, role: m.role, content: m.content,
      })) : [])
    } catch (e) { console.error('loadMessages', e); setMessages([]) }
  }

  const selectSession = (id: string) => {
    setActiveSession(id)
    loadMessages(id)
  }

  const newSession = () => {
    setActiveSession(null)
    setMessages([])
    setInput('')
  }

  const sendMessage = () => {
    if (!input.trim() || loading) return
    const userMsg = input.trim()
    setInput('')
    setMessages(prev => [...prev, {
      id: Date.now().toString(),
      role: 'user',
      content: userMsg,
    }])
    setLoading(true)
    setTyping(true)
    socketRef.current?.emit('chat:message', {
      message: userMsg,
      sessionId: activeSession,
    })
  }

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault()
      sendMessage()
    }
  }

  const deleteSession = async (id: string) => {
    try {
      await authFetch(`${API}/chat/sessions/${id}`, { method: 'DELETE' })
      if (activeSession === id) newSession()
      loadSessions()
    } catch (e) { console.error('deleteSession', e) }
  }

  const loadDocs = async () => {
    try {
      const res = await authFetch(`${API}/documents`)
      if (!res.ok) throw new Error('Failed to load documents')
      const data = await res.json()
      setDocs(Array.isArray(data) ? data : [])
    } catch (e) { console.error('loadDocs', e); setDocs([]) }
  }

  const loadSettings = async () => {
    try {
      const res = await authFetch(`${API}/company/settings`)
      if (!res.ok) return
      const data = await res.json()
      setSystemPrompt(data.systemPrompt)
      setLlmProvider(data.llmProvider)
      setLlmModel(data.llmModel)
    } catch (e) { console.error('loadSettings', e) }
  }

  const loadCsIntents = async () => {
    try {
      const res = await authFetch(`${API}/cs-intents`)
      if (!res.ok) throw new Error()
      const data = await res.json()
      setCsIntents(Array.isArray(data) ? data : [])
    } catch { setCsIntents([]) }
  }

  const saveCsIntent = async (intent: Partial<CsIntent> & { patterns: string[] }) => {
    setIntentSaving(true)
    setIntentMsg('')
    try {
      if (intent.id) {
        const { id: _, ...body } = intent
        const res = await authFetch(`${API}/cs-intents/${intent.id}`, {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(body),
        })
        if (!res.ok) { const e = await res.json(); throw new Error(e.message || 'Failed') }
      } else {
        const res = await authFetch(`${API}/cs-intents`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(intent),
        })
        if (!res.ok) { const e = await res.json(); throw new Error(e.message || 'Failed') }
      }
      setIntentMsg('Saved!')
      setShowIntentForm(false)
      setEditingIntent(null)
      loadCsIntents()
    } catch (err) {
      setIntentMsg(`Error: ${(err as Error).message}`)
    }
    setIntentSaving(false)
  }

  const deleteCsIntent = async (id: string) => {
    try {
      await authFetch(`${API}/cs-intents/${id}`, { method: 'DELETE' })
      loadCsIntents()
    } catch (e) { console.error('deleteCsIntent', e) }
  }

  const saveLlmConfig = async () => {
    setSavingLlm(true)
    setLlmMsg('')
    try {
      const res = await authFetch(`${API}/company/llm-config`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ llmProvider, llmModel }),
      })
      if (!res.ok) {
        const err = await res.json()
        setLlmMsg(`Error: ${err.message || 'Failed to save'}`)
      } else {
        setLlmMsg('LLM config saved!')
      }
    } catch (err) {
      setLlmMsg(`Error: ${(err as Error).message}`)
    }
    setSavingLlm(false)
  }

  const uploadFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    if (!file) return
    setUploading(true)
    setUploadMsg('')
    const formData = new FormData()
    formData.append('file', file)
    try {
      const res = await authFetch(`${API}/documents/upload`, { method: 'POST', body: formData })
      if (!res.ok) {
        const err = await res.text()
        setUploadMsg(`Upload failed: ${err}`)
      } else {
        setUploadMsg(`${file.name} uploaded successfully!`)
        loadDocs()
      }
    } catch (err) {
      setUploadMsg(`Upload failed: ${(err as Error).message}`)
    }
    setUploading(false)
    if (e.target) e.target.value = ''
  }

  const deleteDoc = async (id: string) => {
    try {
      await authFetch(`${API}/documents/${id}`, { method: 'DELETE' })
      loadDocs()
    } catch (e) { console.error('deleteDoc', e) }
  }

  const reindexAll = async () => {
    try {
      await authFetch(`${API}/documents/reindex`, { method: 'POST' })
      loadDocs()
    } catch (e) { console.error('reindexAll', e) }
  }

  const renderedDocs = docs

  return (
    <div className="app">
      <aside className="sidebar">
        <div className="sidebar-top">
          <h2>Hermes AI</h2>
          <div className="company-info">
            <small className="company-badge">{getCompanyName()}</small>
            <small className="company-id-badge">ID: {getCompanyId()?.slice(0, 8)}...</small>
          </div>
        </div>

        <div className="tabs">
          <button className={`tab ${tab === 'chat' ? 'active' : ''}`} onClick={() => setTab('chat')}>
            Chat
          </button>
          <button className={`tab ${tab === 'knowledge' ? 'active' : ''}`} onClick={() => setTab('knowledge')}>
            Knowledge Base
          </button>
          <button className={`tab ${tab === 'settings' ? 'active' : ''}`} onClick={() => setTab('settings')}>
            Settings
          </button>
          <button className={`tab ${tab === 'csintents' ? 'active' : ''}`} onClick={() => setTab('csintents')}>
            CS Intents
          </button>
        </div>

        {tab === 'chat' ? (
          <>
            <button className="new-chat-btn" onClick={newSession}>
              + New Chat
            </button>
            <div className="session-list">
              {sessions.map(s => (
                <div
                  key={s.id}
                  className={`session-item ${activeSession === s.id ? 'active' : ''}`}
                  onClick={() => selectSession(s.id)}
                >
                  {s.title}
                  <button className="btn-delete-session" onClick={(e) => { e.stopPropagation(); deleteSession(s.id) }}>×</button>
                </div>
              ))}
            </div>
            <div className="sidebar-footer">
              <small>{docs.filter(d => d.indexed).length} document(s) in knowledge base</small>
              <button className="btn-logout" onClick={onLogout}>Logout</button>
            </div>
          </>
        ) : (
          <>
            <label className="new-chat-btn kb-upload-btn">
              {uploading ? 'Uploading...' : '+ Upload Document'}
              <input ref={fileInputKbRef} type="file" className="hidden" onChange={uploadFile} accept=".txt,.md,.pdf,.json" disabled={uploading} />
            </label>
            {docs.length > 0 && <button className="btn-reindex" onClick={reindexAll}>Reindex All</button>}
            <div className="kb-list">
              {renderedDocs.map(d => (
                <div key={d.id} className="kb-item">
                  <div className="kb-item-info">
                    <span className="kb-item-name">{d.filename}</span>
                    <span className={`kb-badge ${d.indexed ? 'indexed' : 'pending'}`}>
                      {d.indexed ? 'Indexed' : 'Pending'}
                    </span>
                  </div>
                  <button className="btn-delete-session" onClick={() => deleteDoc(d.id)}>×</button>
                </div>
              ))}
              {docs.length === 0 && <p className="kb-empty">No documents uploaded yet.</p>}
            </div>
            <div className="sidebar-footer">
              <button className="btn-logout" onClick={onLogout}>Logout</button>
            </div>
          </>
        )}
      </aside>

      <main className="main-area">
        {tab === 'chat' ? (
          <>
            <div className="chat-header">
              <h1>{activeSession ? 'Chat' : 'Hermes AI Assistant'}</h1>
              {docs.filter(d => d.indexed).length > 0 && <span className="kb-indicator">Knowledge Base active</span>}
            </div>
            <div className="chat-messages">
              {messages.length === 0 && !typing ? (
                <div className="empty-state">
                  <h2>Hermes AI</h2>
                  <p>Ask me anything! I have context from your knowledge base.</p>
                </div>
              ) : (
                messages.map(m => (
                  <div key={m.id} className={`message ${m.role}`}>
                    {m.role === 'assistant' ? <ReactMarkdown>{m.content}</ReactMarkdown> : m.content}
                  </div>
                ))
              )}
              {typing && <div className="message assistant typing">Thinking...</div>}
              <div ref={messagesEndRef} />
            </div>
            <div className="input-area">
              <div className="input-row">
                <input value={input} onChange={e => setInput(e.target.value)} onKeyDown={handleKeyDown} placeholder="Type your message..." disabled={loading} />
                <button className="btn-send" onClick={sendMessage} disabled={loading || !input.trim()}>Send</button>
              </div>
            </div>
          </>
        ) : tab === 'settings' ? (
          <div className="settings-page">
            <div className="chat-header">
              <h1>Settings</h1>
            </div>
            <div className="settings-content">
              <div className="settings-section">
                <h3>System Prompt</h3>
                <p className="settings-desc">
                  Customize how the AI assistant behaves for your company.
                  This prompt is combined with the RAG context restriction rules.
                </p>
                <textarea
                  className="settings-textarea"
                  value={systemPrompt}
                  onChange={e => setSystemPrompt(e.target.value)}
                  rows={8}
                  placeholder="Enter your custom system prompt..."
                />
                <div className="settings-actions">
                  <button className="btn-send" onClick={saveSystemPrompt} disabled={savingPrompt}>
                    {savingPrompt ? 'Saving...' : 'Save'}
                  </button>
                  {promptMsg && <span className={`settings-msg ${promptMsg.startsWith('Error') ? 'error' : 'success'}`}>{promptMsg}</span>}
                </div>
              </div>

              <div className="settings-divider"></div>

              <div className="settings-section">
                <h3>LLM Configuration</h3>
                <p className="settings-desc">
                  Choose which AI model to power the assistant. Ollama runs locally, Groq is cloud-based.
                </p>
                <div className="settings-field">
                  <label>Provider</label>
                    <select
                      className="settings-select"
                      value={llmProvider}
                      onChange={e => { setLlmProvider(e.target.value); setLlmModel(e.target.value === 'groq' ? 'llama-3.3-70b-versatile' : 'hermes3') }}
                    >
                    <option value="ollama">Ollama (Local)</option>
                    <option value="groq">Groq (Cloud)</option>
                  </select>
                </div>
                <div className="settings-field">
                  <label>Model</label>
                  {llmProvider === 'groq' ? (
                    <select className="settings-select" value={llmModel} onChange={e => setLlmModel(e.target.value)}>
                      {groqModels.map(m => <option key={m} value={m}>{m}</option>)}
                    </select>
                  ) : (
                    <input
                      className="settings-textinput"
                      value={llmModel}
                      onChange={e => setLlmModel(e.target.value)}
                      placeholder="e.g. hermes3, llama3.2"
                    />
                  )}
                  <span className="settings-hint">
                    {llmProvider === 'ollama'
                      ? 'Must be available in your Ollama server. Run: docker pull <model>'
                      : 'Select a model available in Groq.'}
                  </span>
                </div>
                <div className="settings-actions">
                  <button className="btn-send" onClick={saveLlmConfig} disabled={savingLlm}>
                    {savingLlm ? 'Saving...' : 'Save'}
                  </button>
                  {llmMsg && <span className={`settings-msg ${llmMsg.startsWith('Error') ? 'error' : 'success'}`}>{llmMsg}</span>}
                </div>
              </div>
            </div>
          </div>
        ) : tab === 'csintents' ? (
          <div className="kb-page">
            <div className="chat-header">
              <h1>CS Intents</h1>
              <button className="btn-send" onClick={() => { setEditingIntent(null); setShowIntentForm(!showIntentForm); setIntentMsg('') }}>
                {showIntentForm ? 'Cancel' : '+ New Intent'}
              </button>
            </div>
            <div className="kb-content">
              {intentMsg && <div className="upload-msg">{intentMsg}</div>}

              {showIntentForm && (
                <div className="kb-upload-area" style={{ display: 'block', padding: '16px' }}>
                  <CsIntentForm
                    initial={editingIntent}
                    onSave={saveCsIntent}
                    saving={intentSaving}
                    onCancel={() => { setShowIntentForm(false); setEditingIntent(null) }}
                  />
                </div>
              )}

              <div className="kb-table">
                <div className="kb-table-header">
                  <span className="kb-col-name">Intent</span>
                  <span className="kb-col-name">Priority</span>
                  <span className="kb-col-name">Patterns</span>
                  <span className="kb-col-name">Response</span>
                  <span className="kb-col-status">Active</span>
                  <span className="kb-col-action"></span>
                </div>
                {csIntents.map(c => (
                  <div key={c.id} className="kb-table-row">
                    <span className="kb-col-name"><span className="kb-badge">{c.intent}</span></span>
                    <span className="kb-col-name">{c.priority}</span>
                    <span className="kb-col-name" style={{ fontSize: 12, fontFamily: 'monospace' }}>{c.patterns.join(', ')}</span>
                    <span className="kb-col-name" style={{ fontSize: 12 }}>{c.response.slice(0, 60)}{c.response.length > 60 ? '...' : ''}</span>
                    <span className="kb-col-status">
                      <span className={`kb-badge ${c.isActive ? 'indexed' : 'pending'}`}>{c.isActive ? 'Yes' : 'No'}</span>
                    </span>
                    <span className="kb-col-action">
                      <button className="btn-send" style={{ padding: '2px 8px', fontSize: 12, marginRight: 4 }} onClick={() => { setEditingIntent(c); setShowIntentForm(true); setIntentMsg('') }}>Edit</button>
                      <button className="btn-delete-session" onClick={() => { if (confirm('Delete this intent?')) deleteCsIntent(c.id) }}>Delete</button>
                    </span>
                  </div>
                ))}
                {csIntents.length === 0 && <div className="kb-table-empty">No intents configured.</div>}
              </div>
            </div>
          </div>
        ) : (
          <div className="kb-page">
            <div className="chat-header">
              <h1>Knowledge Base</h1>
              <span className="kb-indicator">{docs.length} document(s)</span>
            </div>
            <div className="kb-content">
              {uploadMsg && <div className="upload-msg">{uploadMsg}</div>}
              <div className="kb-upload-area">
                <label className="new-chat-btn kb-upload-btn-large">
                  {uploading ? 'Uploading...' : 'Choose File to Upload'}
                  <input type="file" className="hidden" onChange={uploadFile} accept=".txt,.md,.pdf,.json" disabled={uploading} />
                </label>
                <p className="kb-hint">Supported: .txt, .md, .pdf, .json</p>
              </div>
              <div className="kb-table">
                <div className="kb-table-header">
                  <span className="kb-col-name">Filename</span>
                  <span className="kb-col-type">Type</span>
                  <span className="kb-col-status">Status</span>
                  <span className="kb-col-date">Uploaded</span>
                  <span className="kb-col-action"></span>
                </div>
                {renderedDocs.map(d => (
                  <div key={d.id} className="kb-table-row">
                    <span className="kb-col-name">{d.filename}</span>
                    <span className="kb-col-type">{d.mimeType}</span>
                    <span className="kb-col-status">
                      <span className={`kb-badge ${d.indexed ? 'indexed' : 'pending'}`}>{d.indexed ? 'Indexed' : 'Pending'}</span>
                    </span>
                    <span className="kb-col-date">{new Date(d.createdAt).toLocaleDateString()}</span>
                    <span className="kb-col-action">
                      <button className="btn-delete-session" onClick={() => deleteDoc(d.id)}>Delete</button>
                    </span>
                  </div>
                ))}
                {docs.length === 0 && <div className="kb-table-empty">No documents. Upload your first document above!</div>}
              </div>
            </div>
          </div>
        )}
      </main>
    </div>
  )
}

export default App
