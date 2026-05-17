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

type Tab = 'chat' | 'knowledge'

const API = import.meta.env.VITE_API_URL || 'http://localhost:3000'

function App() {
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

  useEffect(() => {
    loadSessions()
    loadDocs()
    setupSocket()
    return () => { socketRef.current?.disconnect() }
  }, [])

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' })
  }, [messages, typing])

  const setupSocket = () => {
    const socket = io(API)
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
      const res = await fetch(`${API}/chat/sessions`)
      if (!res.ok) throw new Error('Failed to load sessions')
      const data = await res.json()
      setSessions(Array.isArray(data) ? data : [])
    } catch { setSessions([]) }
  }

  const loadMessages = async (sessionId: string) => {
    try {
      const res = await fetch(`${API}/chat/sessions/${sessionId}`)
      if (!res.ok) throw new Error('Failed to load messages')
      const data = await res.json()
      setMessages(Array.isArray(data) ? data.map((m: any) => ({
        id: m.id, role: m.role, content: m.content,
      })) : [])
    } catch { setMessages([]) }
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
      await fetch(`${API}/chat/sessions/${id}`, { method: 'DELETE' })
      if (activeSession === id) newSession()
      loadSessions()
    } catch {}
  }

  const loadDocs = async () => {
    try {
      const res = await fetch(`${API}/documents`)
      if (!res.ok) throw new Error('Failed to load documents')
      const data = await res.json()
      setDocs(Array.isArray(data) ? data : [])
    } catch { setDocs([]) }
  }

  const uploadFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    if (!file) return
    setUploading(true)
    setUploadMsg('')
    const formData = new FormData()
    formData.append('file', file)
    try {
      const res = await fetch(`${API}/documents/upload`, { method: 'POST', body: formData })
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
      await fetch(`${API}/documents/${id}`, { method: 'DELETE' })
      loadDocs()
    } catch {}
  }

  const reindexAll = async () => {
    try {
      await fetch(`${API}/documents/reindex`, { method: 'POST' })
      loadDocs()
    } catch {}
  }

  const renderedDocs = docs

  return (
    <div className="app">
      <aside className="sidebar">
        <h2>Hermes AI</h2>

        <div className="tabs">
          <button
            className={`tab ${tab === 'chat' ? 'active' : ''}`}
            onClick={() => setTab('chat')}
          >
            Chat
          </button>
          <button
            className={`tab ${tab === 'knowledge' ? 'active' : ''}`}
            onClick={() => setTab('knowledge')}
          >
            Knowledge Base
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
                  <button
                    className="btn-delete-session"
                    onClick={(e) => { e.stopPropagation(); deleteSession(s.id) }}
                  >×</button>
                </div>
              ))}
            </div>

            <div className="sidebar-footer">
              <small>{docs.filter(d => d.indexed).length} document(s) in knowledge base</small>
            </div>
          </>
        ) : (
          <>
            <label className="new-chat-btn kb-upload-btn">
              {uploading ? 'Uploading...' : '+ Upload Document'}
              <input
                ref={fileInputKbRef}
                type="file"
                className="hidden"
                onChange={uploadFile}
                accept=".txt,.md,.pdf,.json"
                disabled={uploading}
              />
            </label>

            {docs.length > 0 && (
              <button className="btn-reindex" onClick={reindexAll}>
                Reindex All
              </button>
            )}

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
              {docs.length === 0 && (
                <p className="kb-empty">No documents uploaded yet.</p>
              )}
            </div>
          </>
        )}
      </aside>

      <main className="main-area">
        {tab === 'chat' ? (
          <>
            <div className="chat-header">
              <h1>{activeSession ? 'Chat' : 'Hermes AI Assistant'}</h1>
              {docs.filter(d => d.indexed).length > 0 && (
                <span className="kb-indicator">Knowledge Base active</span>
              )}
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
                    {m.role === 'assistant' ? (
                      <ReactMarkdown>{m.content}</ReactMarkdown>
                    ) : m.content}
                  </div>
                ))
              )}
              {typing && <div className="message assistant typing">Thinking...</div>}
              <div ref={messagesEndRef} />
            </div>

            <div className="input-area">
              <div className="input-row">
                <input
                  value={input}
                  onChange={e => setInput(e.target.value)}
                  onKeyDown={handleKeyDown}
                  placeholder="Type your message..."
                  disabled={loading}
                />
                <button className="btn-send" onClick={sendMessage} disabled={loading || !input.trim()}>
                  Send
                </button>
              </div>
            </div>
          </>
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
                  <input
                    type="file"
                    className="hidden"
                    onChange={uploadFile}
                    accept=".txt,.md,.pdf,.json"
                    disabled={uploading}
                  />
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
                      <span className={`kb-badge ${d.indexed ? 'indexed' : 'pending'}`}>
                        {d.indexed ? 'Indexed' : 'Pending'}
                      </span>
                    </span>
                    <span className="kb-col-date">{new Date(d.createdAt).toLocaleDateString()}</span>
                    <span className="kb-col-action">
                      <button className="btn-delete-session" onClick={() => deleteDoc(d.id)}>Delete</button>
                    </span>
                  </div>
                ))}
                {docs.length === 0 && (
                  <div className="kb-table-empty">No documents. Upload your first document above!</div>
                )}
              </div>
            </div>
          </div>
        )}
      </main>
    </div>
  )
}

export default App