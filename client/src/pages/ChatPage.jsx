import { useEffect, useState, useRef } from 'react';
import { Link } from 'react-router-dom';
import { api, getApiUrl, getErrorMessage } from '../services/api';

// Helper to format file sizes
const formatBytes = (bytes) => {
  if (!bytes || bytes === 0) return '0 B';
  const k = 1024;
  const sizes = ['B', 'KB', 'MB', 'GB'];
  const i = Math.floor(Math.log(bytes) / Math.log(k));
  return `${parseFloat((bytes / Math.pow(k, i)).toFixed(1))} ${sizes[i]}`;
};

// File type icons
const FileTypeIcon = ({ type, filename, className = "w-4 h-4" }) => {
  const ext = (type || (filename ? filename.split('.').pop() : '')).toLowerCase();
  switch (ext) {
    case 'pdf':
      return (
        <svg className={`${className} text-rose-400 shrink-0`} fill="currentColor" viewBox="0 0 24 24">
          <path d="M19 3H5c-1.1 0-2 .9-2 2v14c0 1.1.9 2 2 2h14c1.1 0 2-.9 2-2V5c0-1.1-.9-2-2-2zm-9.5 8.5h-2v3H6V7.5h3.5c1.1 0 2 .9 2 2s-.9 2-2 2zm7.5 4h-3.5V7.5H17v1.5h-2v1.5h2v1.5h-2v2h2v1.5zm-4.5-5.5h-1v1.5h1c.55 0 1-.45 1-1s-.45-.5-1-.5z"/>
        </svg>
      );
    case 'docx':
    case 'doc':
      return (
        <svg className={`${className} text-blue-400 shrink-0`} fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
        </svg>
      );
    case 'xlsx':
    case 'xls':
    case 'csv':
      return (
        <svg className={`${className} text-emerald-400 shrink-0`} fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 10h18M3 14h18m-9-4v8m-7 4h14a2 2 0 002-2V6a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2z" />
        </svg>
      );
    case 'pptx':
    case 'ppt':
      return (
        <svg className={`${className} text-amber-400 shrink-0`} fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M7 12l3-3 3 3 4-4M8 21l4-4 4 4M3 4h18M4 4h16v12a1 1 0 01-1 1H5a1 1 0 01-1-1V4z" />
        </svg>
      );
    case 'md':
    case 'markdown':
      return (
        <svg className={`${className} text-purple-400 shrink-0`} fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M10 20l4-16m4 4l4 4-4 4M6 16l-4-4 4-4" />
        </svg>
      );
    case 'txt':
    default:
      return (
        <svg className={`${className} text-slate-400 shrink-0`} fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
        </svg>
      );
  }
};

// Helper to parse citations: (Page 2), (Slide 3), (Sheet "...", Row X), (Section "...")
const parseMessageContent = (text) => {
  if (!text) return null;
  const citationRegex = /(\([^)]*(?:Page|Slide|Sheet|Row|Section)[^)]*\))/gi;
  const parts = text.split(citationRegex);
  return parts.map((part, i) => {
    if (citationRegex.test(part) && part.startsWith('(') && part.endsWith(')')) {
      return (
        <span
          key={i}
          className="text-cyan-300 font-medium px-1.5 py-0.5 bg-cyan-950/70 border border-cyan-800/60 rounded text-xs mx-0.5 inline-block shadow-sm"
        >
          {part}
        </span>
      );
    }
    return <span key={i}>{part}</span>;
  });
};

const ChatPage = ({ user, setUser }) => {
  // State
  const [pdfs, setPdfs] = useState([]);
  const [conversations, setConversations] = useState([]);
  const [activeConversationId, setActiveConversationId] = useState(null);
  const [messages, setMessages] = useState([]);
  
  const [question, setQuestion] = useState('');
  const [loading, setLoading] = useState(false);
  const [initialLoading, setInitialLoading] = useState(true);
  const [messagesLoading, setMessagesLoading] = useState(false);
  const [errorBanner, setErrorBanner] = useState('');
  const [uploading, setUploading] = useState(false);
  const [uploadStatus, setUploadStatus] = useState('');
  const [uploadProgress, setUploadProgress] = useState(null);
  const [lastUploadedFiles, setLastUploadedFiles] = useState(null);
  const [dragActive, setDragActive] = useState(false);

  // UI State
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [expandedPdfId, setExpandedPdfId] = useState('all'); // default expand "all"
  const [editingConvId, setEditingConvId] = useState(null);
  const [editTitle, setEditTitle] = useState('');
  const [docToDelete, setDocToDelete] = useState(null);

  const messagesEndRef = useRef(null);
  const token = localStorage.getItem('token');

  // Load Initial Data (Documents and Conversations)
  const loadData = async () => {
    setInitialLoading(true);
    setErrorBanner('');
    try {
      const [pdfRes, convRes] = await Promise.all([
        api.get('/api/pdf'),
        api.get('/api/conversations'),
      ]);
      setPdfs(pdfRes.data.pdfs || []);
      setConversations(convRes.data.conversations || []);

      // Auto select first conversation if exists
      if (convRes.data.conversations?.length > 0) {
        selectConversation(
          convRes.data.conversations[0]._id,
          convRes.data.conversations[0].pdfId || 'all'
        );
      }
    } catch (error) {
      console.error(error);
      setErrorBanner(getErrorMessage(error, 'Failed to load documents and conversations.'));
    } finally {
      setInitialLoading(false);
    }
  };

  useEffect(() => {
    if (token) loadData();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [token]);

  // Auto scroll
  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, loading]);

  // Handle Document Upload (supports multiple files with real-time SSE progress)
  const uploadFiles = async (fileList) => {
    if (!fileList || !fileList.length) return;
    const files = Array.from(fileList);
    setLastUploadedFiles(files);

    // Limit checks
    if (files.length > 10) {
      setUploadStatus('Maximum 10 files can be uploaded at once.');
      return;
    }
    const maxSizeBytes = 25 * 1024 * 1024;
    const oversized = files.find(f => f.size > maxSizeBytes);
    if (oversized) {
      setUploadStatus(`"${oversized.name}" exceeds the 25MB limit.`);
      return;
    }

    const jobId = `job_${Date.now()}_${Math.random().toString(36).substring(2, 8)}`;
    setUploading(true);
    setUploadStatus(files.length > 1 ? `Uploading ${files.length} documents...` : 'Uploading document...');
    setUploadProgress({
      jobId,
      stage: 'uploading',
      percent: 5,
      currentFile: files[0].name,
      fileIndex: 1,
      totalFiles: files.length,
      message: 'Uploading files...',
    });

    // Connect SSE for real-time progress events
    let eventSource = null;
    try {
      eventSource = new EventSource(
        getApiUrl(`/api/pdf/progress/${jobId}?token=${encodeURIComponent(token || '')}`)
      );
      eventSource.onmessage = (event) => {
        try {
          const data = JSON.parse(event.data);
          setUploadProgress(data);
          if (data.message) setUploadStatus(data.message);
        } catch (_) {}
      };
      eventSource.onerror = () => {
        if (eventSource) eventSource.close();
      };
    } catch (_) {}

    const formData = new FormData();
    formData.append('jobId', jobId);
    files.forEach(file => {
      formData.append('files', file);
    });

    try {
      const res = await api.post('/api/pdf/upload', formData, {
        timeout: 300000,
        headers: {
          'Content-Type': 'multipart/form-data',
          'X-Job-Id': jobId,
        },
      });

      if (res.data.pdf) {
        const newDoc = res.data.pdf;
        setPdfs((prev) => {
          const exists = prev.some(p => p._id === newDoc._id);
          return exists ? prev : [newDoc, ...prev];
        });
        setUploadProgress({
          stage: 'completed',
          percent: 100,
          message: res.data.message || 'Indexed successfully',
        });
        setUploadStatus(res.data.message || 'Indexed successfully');
        setTimeout(() => {
          setUploadProgress(null);
          setUploadStatus('');
        }, 3000);
        createNewChat(newDoc._id);
      } else if (res.data.pdfs) {
        const newDocs = res.data.pdfs;
        setPdfs((prev) => {
          const existingIds = new Set(prev.map(p => p._id));
          const additions = newDocs.filter(d => !existingIds.has(d._id));
          return [...additions, ...prev];
        });
        setUploadProgress({
          stage: 'completed',
          percent: 100,
          message: `Processed ${newDocs.length} document(s).`,
        });
        setUploadStatus(`Processed ${newDocs.length} document(s).`);
        setTimeout(() => {
          setUploadProgress(null);
          setUploadStatus('');
        }, 3000);
        if (newDocs.length > 0) {
          createNewChat(newDocs[0]._id);
        }
      }
    } catch (error) {
      const errMsg = getErrorMessage(error, 'Upload failed');
      setUploadStatus(errMsg);
      setUploadProgress({
        stage: 'failed',
        percent: 0,
        error: errMsg,
        message: errMsg,
      });
    } finally {
      if (eventSource) eventSource.close();
      setUploading(false);
    }
  };

  // Chat Management
  const createNewChat = async (pdfId) => {
    setErrorBanner('');
    try {
      const res = await api.post('/api/conversations', { pdfId });
      const newConv = res.data.conversation;
      setConversations((prev) => [newConv, ...prev]);
      selectConversation(newConv._id, pdfId || 'all');
      setSidebarOpen(false);
    } catch (error) {
      console.error('Error creating chat:', error);
      setErrorBanner(getErrorMessage(error, 'Failed to create new conversation.'));
    }
  };

  const selectConversation = async (convId, pdfId) => {
    setActiveConversationId(convId);
    setExpandedPdfId(pdfId || 'all');
    setMessages([]);
    setMessagesLoading(true);
    setErrorBanner('');
    setSidebarOpen(false);
    try {
      const res = await api.get(`/api/conversations/${convId}/messages`);
      setMessages(res.data.messages || []);
    } catch (error) {
      console.error('Error fetching messages:', error);
      setErrorBanner(getErrorMessage(error, 'Failed to load conversation messages.'));
    } finally {
      setMessagesLoading(false);
    }
  };

  const deleteConversation = async (e, convId) => {
    e.stopPropagation();
    setErrorBanner('');
    try {
      await api.delete(`/api/conversations/${convId}`);
      setConversations((prev) => prev.filter(c => c._id !== convId));
      if (activeConversationId === convId) {
        setActiveConversationId(null);
        setMessages([]);
      }
    } catch (error) {
      console.error('Error deleting chat:', error);
      setErrorBanner(getErrorMessage(error, 'Failed to delete conversation.'));
    }
  };

  const deleteDocument = async (docId) => {
    setErrorBanner('');
    try {
      await api.delete(`/api/pdf/${docId}`);
      setPdfs((prev) => prev.filter(p => p._id !== docId));
      setConversations((prev) => prev.filter(c => c.pdfId !== docId));
      if (expandedPdfId === docId) {
        setExpandedPdfId('all');
      }
      const activeConv = conversations.find(c => c._id === activeConversationId);
      if (activeConv?.pdfId === docId) {
        setActiveConversationId(null);
        setMessages([]);
      }
      setDocToDelete(null);
    } catch (error) {
      console.error('Error deleting document:', error);
      setErrorBanner(getErrorMessage(error, 'Failed to delete document.'));
    }
  };

  const startRename = (e, conv) => {
    e.stopPropagation();
    setEditingConvId(conv._id);
    setEditTitle(conv.title);
  };

  const saveRename = async (e, convId) => {
    e.stopPropagation();
    if (!editTitle.trim()) return setEditingConvId(null);
    setErrorBanner('');
    try {
      await api.patch(`/api/conversations/${convId}`, { title: editTitle });
      setConversations((prev) => prev.map(c => c._id === convId ? { ...c, title: editTitle } : c));
      setEditingConvId(null);
    } catch (error) {
      console.error('Error renaming chat:', error);
      setErrorBanner(getErrorMessage(error, 'Failed to rename conversation.'));
    }
  };

  // Messaging
  const handleAsk = async (e) => {
    e.preventDefault();
    if (!question.trim() || !activeConversationId) return;

    const userMessage = { role: 'user', content: question, _id: Date.now().toString() };
    setMessages((prev) => [...prev, userMessage]);
    setLoading(true);
    setQuestion('');

    try {
      const res = await api.post(
        `/api/conversations/${activeConversationId}/messages`,
        { content: userMessage.content }
      );
      
      setMessages((prev) => [...prev, res.data.assistantMessage]);
      
      // Update conversation title if it was generated
      if (res.data.conversationTitle) {
        setConversations((prev) => 
          prev.map(c => c._id === activeConversationId ? { ...c, title: res.data.conversationTitle } : c)
        );
      }
    } catch (error) {
      const errMsg = getErrorMessage(error, 'Failed to get response.');
      setMessages((prev) => [...prev, { role: 'assistant', content: errMsg, _id: Date.now().toString() }]);
    } finally {
      setLoading(false);
    }
  };

  // Drag and Drop
  const handleDrop = async (event) => {
    event.preventDefault();
    setDragActive(false);
    const files = event.dataTransfer.files;
    await uploadFiles(files);
  };

  const logout = () => {
    localStorage.removeItem('token');
    setUser(null);
  };

  // Group conversations by Document / PDF
  const convsByPdf = conversations.reduce((acc, conv) => {
    const key = conv.pdfId || 'all';
    if (!acc[key]) acc[key] = [];
    acc[key].push(conv);
    return acc;
  }, {});

  const getActivePdfName = () => {
    const activeConv = conversations.find(c => c._id === activeConversationId);
    if (!activeConv) return 'No Chat Selected';
    if (!activeConv.pdfId) return 'Query All Documents';
    const pdf = pdfs.find(p => p._id === activeConv.pdfId);
    return pdf ? pdf.originalName : 'Unknown Document';
  };

  return (
    <div className="flex h-screen bg-slate-900 text-slate-100 font-sans overflow-hidden relative">
      {/* Mobile Sidebar Backdrop */}
      {sidebarOpen && (
        <div
          className="fixed inset-0 bg-black/60 backdrop-blur-xs z-30 md:hidden"
          onClick={() => setSidebarOpen(false)}
        />
      )}

      {/* Sidebar */}
      <aside
        className={`fixed inset-y-0 left-0 z-40 w-80 max-w-[85vw] bg-slate-950 flex flex-col border-r border-slate-800 shrink-0 h-full overflow-hidden transition-transform duration-300 md:static md:translate-x-0 ${
          sidebarOpen ? 'translate-x-0' : '-translate-x-full'
        }`}
      >
        <div className="p-4 flex items-center justify-between border-b border-slate-800">
          <div className="flex items-center gap-2">
            <div className="w-8 h-8 rounded-full bg-cyan-600 flex items-center justify-center font-bold shadow-lg shadow-cyan-900/50">
              {user?.name?.charAt(0).toUpperCase()}
            </div>
            <span className="font-semibold text-sm truncate">{user?.name}</span>
          </div>
          <div className="flex items-center gap-1">
          <Link to="/research" className="text-slate-400 hover:text-cyan-300 transition p-1" title="AI Research Mode">
            <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 17v-6m6 6V7M5 21h14a2 2 0 002-2V5a2 2 0 00-2-2H5a2 2 0 00-2 2v14a2 2 0 002 2z" /></svg>
          </Link>
          <Link to="/lesson" className="text-slate-400 hover:text-cyan-300 transition p-1" title="Lesson Generator">
            <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 10l4.553-2.276A1 1 0 0121 8.723v6.554a1 1 0 01-1.447.894L15 14M3 8a2 2 0 012-2h8a2 2 0 012 2v8a2 2 0 01-2 2H5a2 2 0 01-2-2V8z" /></svg>
          </Link>
          <button onClick={logout} className="text-slate-400 hover:text-white transition p-1" title="Logout">
            <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M17 16l4-4m0 0l-4-4m4 4H7m6 4v1a3 3 0 01-3 3H6a3 3 0 01-3-3V7a3 3 0 013-3h4a3 3 0 013 3v1" /></svg>
          </button>
          </div>
        </div>

        {/* Upload Documents Area */}
        <div className="p-4">
          <div
            className={`rounded-xl border border-dashed p-3.5 flex flex-col items-center justify-center text-center text-sm transition-all duration-200 cursor-pointer ${
              dragActive ? 'border-cyan-400 bg-cyan-950/30' : 'border-slate-700 hover:border-slate-500 bg-slate-900/50'
            }`}
            onDragOver={(e) => { e.preventDefault(); setDragActive(true); }}
            onDragLeave={() => setDragActive(false)}
            onDrop={handleDrop}
            onClick={() => document.getElementById('file-upload').click()}
          >
            {uploading ? (
              <div className="w-full py-1">
                <svg className="h-6 w-6 animate-spin text-cyan-400 mx-auto mb-2" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24"><circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle><path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path></svg>
                <div className="flex items-center justify-between text-xs mb-1 px-0.5">
                  <span className="font-semibold text-cyan-300 capitalize text-[11px] truncate max-w-[140px]">
                    {uploadProgress?.stage === 'extracting' ? 'Extracting text' :
                     uploadProgress?.stage === 'chunking' ? 'Chunking' :
                     uploadProgress?.stage === 'embedding' ? 'Generating embeddings' :
                     uploadProgress?.stage === 'indexing' ? 'Saving & indexing' : 'Processing'}
                  </span>
                  <span className="text-[10px] font-mono text-cyan-400 font-semibold">
                    {uploadProgress?.percent ?? 10}%
                  </span>
                </div>
                {/* Progress bar */}
                <div className="w-full bg-slate-800 rounded-full h-1.5 overflow-hidden mb-2">
                  <div
                    className="bg-gradient-to-r from-cyan-500 to-blue-500 h-1.5 rounded-full transition-all duration-300"
                    style={{ width: `${Math.max(uploadProgress?.percent ?? 10, 5)}%` }}
                  />
                </div>
                {uploadProgress?.currentFile && (
                  <p className="text-[10px] text-slate-300 font-medium truncate" title={uploadProgress.currentFile}>
                    {uploadProgress.totalFiles > 1 ? `[${uploadProgress.fileIndex || 1}/${uploadProgress.totalFiles}] ` : ''}
                    {uploadProgress.currentFile}
                  </p>
                )}
                {uploadProgress?.totalChunks > 0 && uploadProgress?.stage === 'embedding' && (
                  <p className="text-[9px] text-slate-400 mt-0.5">
                    {uploadProgress.chunksCompleted || 0} / {uploadProgress.totalChunks} chunks embedded
                  </p>
                )}
              </div>
            ) : uploadProgress?.stage === 'failed' ? (
              <div className="w-full py-1">
                <svg className="h-6 w-6 text-rose-400 mx-auto mb-1.5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8v4m0 4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" /></svg>
                <p className="text-xs font-semibold text-rose-300">Processing Failed</p>
                <p className="text-[10px] text-slate-400 mt-1 line-clamp-2 px-1" title={uploadProgress.error}>
                  {uploadProgress.error}
                </p>
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    if (lastUploadedFiles) uploadFiles(lastUploadedFiles);
                    else document.getElementById('file-upload').click();
                  }}
                  className="mt-2 text-[10px] font-semibold px-2.5 py-1 rounded bg-rose-500/20 text-rose-300 border border-rose-500/30 hover:bg-rose-500/30 transition"
                >
                  Retry Upload
                </button>
              </div>
            ) : (
              <div onClick={() => document.getElementById('file-upload').click()} className="cursor-pointer w-full">
                <svg className="h-6 w-6 text-slate-400 mx-auto mb-1.5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-8l-4-4m0 0L8 8m4-4v12" /></svg>
                <p className="font-semibold text-slate-200 text-sm">Upload Documents</p>
                <p className="text-[11px] text-slate-400 mt-0.5">Drag & drop or select multiple files</p>
                <div className="flex flex-wrap gap-1 justify-center mt-2">
                  {['PDF', 'DOCX', 'PPTX', 'XLSX', 'TXT', 'MD'].map((ext) => (
                    <span key={ext} className="text-[9px] font-medium px-1.5 py-0.5 rounded bg-slate-800 text-slate-400 border border-slate-700">
                      {ext}
                    </span>
                  ))}
                </div>
                {uploadStatus && (
                  <p className="text-xs text-cyan-400 mt-2 max-w-[240px] truncate mx-auto" title={uploadStatus}>
                    {uploadStatus}
                  </p>
                )}
              </div>
            )}
            <input
              type="file"
              id="file-upload"
              multiple
              accept=".pdf,.docx,.pptx,.xlsx,.csv,.txt,.md"
              className="hidden"
              onChange={(e) => uploadFiles(e.target.files)}
            />
          </div>
        </div>

        {/* Knowledge Base / Chat List */}
        <div className="flex-1 overflow-y-auto custom-scrollbar px-3 pb-4">
          <div className="flex items-center justify-between mb-3 px-1">
            <h3 className="text-xs font-bold text-slate-500 uppercase tracking-wider">Knowledge Base</h3>
            <span className="text-[10px] text-slate-500 bg-slate-900 px-1.5 py-0.5 rounded">
              {pdfs.length} doc{pdfs.length === 1 ? '' : 's'}
            </span>
          </div>
          
          <div className="space-y-3">
            
            {/* Query All Documents Section */}
            <div>
              <div 
                className="flex items-center justify-between group cursor-pointer px-2.5 py-2 rounded-lg hover:bg-slate-800/80 transition"
                onClick={() => setExpandedPdfId(expandedPdfId === 'all' ? null : 'all')}
              >
                <div className="flex items-center gap-2 overflow-hidden">
                  <svg className="w-4 h-4 text-cyan-400 shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 11H5m14 0a2 2 0 012 2v6a2 2 0 01-2 2H5a2 2 0 01-2-2v-6a2 2 0 012-2m14 0V9a2 2 0 00-2-2M5 11V9a2 2 0 002-2m0 0V5a2 2 0 012-2h6a2 2 0 012 2v2M7 7h10" /></svg>
                  <span className="text-sm font-semibold text-slate-200 truncate">Query All Documents</span>
                </div>
                <div className="flex items-center gap-1">
                  <button onClick={(e) => { e.stopPropagation(); createNewChat('all'); }} className="opacity-100 md:opacity-0 md:group-hover:opacity-100 p-1 hover:text-cyan-400 text-slate-400 transition" title="New Chat with All Documents">
                    <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v16m8-8H4" /></svg>
                  </button>
                  <svg className={`w-4 h-4 text-slate-500 transition-transform ${expandedPdfId === 'all' ? 'rotate-180' : ''}`} fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" /></svg>
                </div>
              </div>

              {expandedPdfId === 'all' && (
                <div className="mt-1 pl-6 space-y-1">
                  {convsByPdf['all']?.map(conv => (
                    <ConversationItem 
                      key={conv._id} 
                      conv={conv} 
                      isActive={activeConversationId === conv._id}
                      isEditing={editingConvId === conv._id}
                      editTitle={editTitle}
                      setEditTitle={setEditTitle}
                      onSelect={() => selectConversation(conv._id, 'all')}
                      onDelete={(e) => deleteConversation(e, conv._id)}
                      onRenameStart={(e) => startRename(e, conv)}
                      onRenameSave={(e) => saveRename(e, conv._id)}
                      onRenameCancel={() => setEditingConvId(null)}
                    />
                  ))}
                  {(!convsByPdf['all'] || convsByPdf['all'].length === 0) && (
                    <p className="text-xs text-slate-500 py-1.5 italic">No chats yet across all documents.</p>
                  )}
                </div>
              )}
            </div>

            {/* Individual Documents */}
            {initialLoading ? (
              <div className="py-6 flex items-center justify-center gap-2 text-xs text-slate-400">
                <svg className="w-4 h-4 animate-spin text-cyan-400" fill="none" viewBox="0 0 24 24">
                  <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
                  <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z" />
                </svg>
                <span>Loading knowledge base...</span>
              </div>
            ) : pdfs.length === 0 ? (
              <div className="rounded-xl border border-slate-800/80 bg-slate-900/40 p-4 text-center">
                <p className="text-xs font-medium text-slate-300">No documents yet</p>
                <p className="text-[11px] text-slate-500 mt-1">
                  Upload a PDF, DOCX, PPTX, XLSX, CSV, or TXT file above to get started.
                </p>
              </div>
            ) : (
              pdfs.map(pdf => {
              const isProcessing = pdf.status === 'processing';
              return (
                <div key={pdf._id} className="rounded-lg bg-slate-900/40 border border-slate-800/60 p-1">
                  <div 
                    className="flex items-center justify-between group cursor-pointer px-2 py-1.5 rounded hover:bg-slate-800 transition"
                    onClick={() => setExpandedPdfId(expandedPdfId === pdf._id ? null : pdf._id)}
                  >
                    <div className="flex items-center gap-2 overflow-hidden min-w-0">
                      <FileTypeIcon type={pdf.fileType} filename={pdf.originalName} className="w-4 h-4" />
                      <div className="overflow-hidden">
                        <p className="text-xs font-medium text-slate-200 truncate" title={pdf.originalName}>
                          {pdf.originalName}
                        </p>
                        <div className="flex items-center gap-1.5 text-[10px] text-slate-500">
                          <span>{formatBytes(pdf.size)}</span>
                          {pdf.pageCount > 0 && <span>• {pdf.pageCount} pgs</span>}
                          {pdf.slideCount > 0 && <span>• {pdf.slideCount} slides</span>}
                          {pdf.sheetCount > 0 && <span>• {pdf.sheetCount} sheets</span>}
                        </div>
                      </div>
                    </div>

                    <div className="flex items-center gap-1 shrink-0">
                      {isProcessing ? (
                        <span className="text-[10px] text-amber-400 flex items-center gap-1">
                          <svg className="w-3 h-3 animate-spin" fill="none" viewBox="0 0 24 24"><circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle><path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path></svg>
                        </span>
                      ) : (
                        <>
                          <button
                            onClick={(e) => { e.stopPropagation(); createNewChat(pdf._id); }}
                            className="opacity-100 md:opacity-0 md:group-hover:opacity-100 p-1 hover:text-cyan-400 text-slate-400 transition"
                            title="New Chat with Document"
                          >
                            <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v16m8-8H4" /></svg>
                          </button>
                          <button
                            onClick={(e) => {
                              e.stopPropagation();
                              setDocToDelete(pdf);
                            }}
                            className="opacity-100 md:opacity-0 md:group-hover:opacity-100 p-1 hover:text-red-400 text-slate-400 transition"
                            title="Delete Document"
                          >
                            <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" /></svg>
                          </button>
                        </>
                      )}
                      <svg className={`w-3.5 h-3.5 text-slate-500 transition-transform ${expandedPdfId === pdf._id ? 'rotate-180' : ''}`} fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" /></svg>
                    </div>
                  </div>

                  {expandedPdfId === pdf._id && (
                    <div className="mt-1 pl-4 space-y-1">
                      {convsByPdf[pdf._id]?.map(conv => (
                        <ConversationItem 
                          key={conv._id} 
                          conv={conv} 
                          isActive={activeConversationId === conv._id}
                          isEditing={editingConvId === conv._id}
                          editTitle={editTitle}
                          setEditTitle={setEditTitle}
                          onSelect={() => selectConversation(conv._id, pdf._id)}
                          onDelete={(e) => deleteConversation(e, conv._id)}
                          onRenameStart={(e) => startRename(e, conv)}
                          onRenameSave={(e) => saveRename(e, conv._id)}
                          onRenameCancel={() => setEditingConvId(null)}
                        />
                      ))}
                      {(!convsByPdf[pdf._id] || convsByPdf[pdf._id].length === 0) && (
                        <p className="text-xs text-slate-500 py-1 italic">No chats for this file.</p>
                      )}
                    </div>
                  )}
                </div>
              );
            })
            )}

          </div>
        </div>
      </aside>

      {/* Main Chat Area */}
      <main className="flex-1 flex flex-col h-full bg-slate-900 relative min-w-0">
        {/* Header */}
        <header className="h-14 border-b border-slate-800 flex items-center gap-3 px-4 md:px-6 shrink-0 bg-slate-900/80 backdrop-blur z-10">
          <button
            type="button"
            onClick={() => setSidebarOpen(true)}
            className="md:hidden p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800 transition"
            aria-label="Open sidebar"
          >
            <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 6h16M4 12h16M4 18h16" />
            </svg>
          </button>
          <h1 className="text-base md:text-lg font-semibold text-slate-200 truncate">{getActivePdfName()}</h1>
        </header>

        {errorBanner && (
          <div className="bg-rose-950/60 border-b border-rose-800/70 px-4 md:px-6 py-2 text-xs text-rose-200 flex items-center justify-between gap-2 shrink-0">
            <span>{errorBanner}</span>
            <button
              type="button"
              onClick={() => setErrorBanner('')}
              className="text-rose-300 hover:text-white font-bold px-1.5"
              aria-label="Dismiss error"
            >
              ✕
            </button>
          </div>
        )}

        {/* Chat Messages */}
        <div className="flex-1 overflow-y-auto p-4 md:p-6 custom-scrollbar scroll-smooth">
          {!activeConversationId ? (
            <div className="h-full flex flex-col items-center justify-center text-slate-500">
              <svg className="w-16 h-16 mb-4 text-slate-700" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1} d="M8 12h.01M12 12h.01M16 12h.01M21 12c0 4.418-4.03 8-9 8a9.863 9.863 0 01-4.255-.949L3 20l1.395-3.72C3.512 15.042 3 13.574 3 12c0-4.418 4.03-8 9-8s9 3.582 9 8z" /></svg>
              <h2 className="text-xl font-bold text-slate-300">Select or Start a Conversation</h2>
              <p className="mt-2 text-sm max-w-sm text-center">Upload any supported document or choose a chat from the sidebar to begin.</p>
            </div>
          ) : messagesLoading ? (
            <div className="h-full flex flex-col items-center justify-center text-slate-400 gap-3">
              <svg className="w-6 h-6 animate-spin text-cyan-400" fill="none" viewBox="0 0 24 24">
                <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
                <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z" />
              </svg>
              <span className="text-xs">Loading conversation...</span>
            </div>
          ) : (
            <div className="max-w-4xl mx-auto space-y-6 pb-20">
              {messages.map((msg, index) => (
                <div key={msg._id || index} className={`flex ${msg.role === 'user' ? 'justify-end' : 'justify-start'}`}>
                  <div className={`max-w-[85%] min-w-0 overflow-hidden rounded-2xl px-5 py-4 shadow-sm text-[15px] leading-relaxed ${
                    msg.role === 'user' 
                      ? 'bg-cyan-700 text-white rounded-br-sm' 
                      : 'bg-slate-800 border border-slate-700 text-slate-200 rounded-bl-sm'
                  }`}>
                    <div className="whitespace-pre-wrap break-words">
                      {msg.role === 'assistant' ? parseMessageContent(msg.content) : msg.content}
                    </div>

                    {msg.role === 'assistant' && (msg.sources?.length > 0 || msg.confidenceScore !== undefined) && (
                      <div className="mt-4 border-t border-slate-700/50 pt-3 flex flex-wrap gap-x-4 gap-y-2 items-center min-w-0">
                        {msg.confidenceScore !== undefined && (
                          <div className="flex items-center gap-1.5" title="Retrieval Confidence">
                            <div className={`w-2 h-2 rounded-full ${msg.confidenceScore > 0.7 ? 'bg-green-500' : msg.confidenceScore > 0 ? 'bg-yellow-500' : 'bg-red-500'}`}></div>
                            <span className="text-[11px] font-semibold tracking-wide uppercase text-slate-400">
                              {msg.confidenceScore > 0 ? 'Context Found' : 'No Context'}
                            </span>
                          </div>
                        )}
                        
                        {(() => {
                          const uniqueDocs = [...new Set(msg.sources?.map(s => s.pdfName))].filter(Boolean);
                          if (uniqueDocs.length > 0) {
                            return (
                              <div className="text-xs text-slate-400 inline-flex items-center gap-1.5 bg-slate-900/60 px-2 py-0.5 rounded border border-slate-700/40 max-w-full min-w-0">
                                <svg className="w-3.5 h-3.5 text-cyan-400 shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M7 21h10a2 2 0 002-2V9.414a1 1 0 00-.293-.707l-5.414-5.414A1 1 0 0012.586 3H7a2 2 0 00-2 2v14a2 2 0 002 2z" /></svg>
                                <span className="truncate max-w-[180px]" title={uniqueDocs.join(', ')}>{uniqueDocs.join(', ')}</span>
                              </div>
                            );
                          }
                        })()}
                        
                        {/* Pages */}
                        {(() => {
                          const uniquePages = [...new Set(msg.sources?.map(s => s.pageNumber))].filter(Boolean).sort((a,b)=>a-b);
                          if (uniquePages.length > 0) {
                            return (
                              <div className="text-xs text-slate-400 bg-slate-900/50 px-2 py-0.5 rounded max-w-full break-words">
                                Pages: <span className="text-slate-300 font-medium">{uniquePages.join(', ')}</span>
                              </div>
                            );
                          }
                        })()}

                        {/* Slides */}
                        {(() => {
                          const uniqueSlides = [...new Set(msg.sources?.map(s => s.slideNumber))].filter(Boolean).sort((a,b)=>a-b);
                          if (uniqueSlides.length > 0) {
                            return (
                              <div className="text-xs text-amber-300/80 bg-amber-950/40 px-2 py-0.5 rounded border border-amber-800/40 max-w-full break-words">
                                Slides: <span className="text-amber-200 font-medium">{uniqueSlides.join(', ')}</span>
                              </div>
                            );
                          }
                        })()}

                        {/* Sheets */}
                        {(() => {
                          const sheets = [...new Set(msg.sources?.map(s => s.sheetName))].filter(Boolean);
                          if (sheets.length > 0) {
                            return (
                              <div className="text-xs text-emerald-300/80 bg-emerald-950/40 px-2 py-0.5 rounded border border-emerald-800/40 inline-flex items-center gap-1 max-w-full min-w-0">
                                <span className="shrink-0">Sheet:</span>
                                <span className="text-emerald-200 font-medium truncate" title={sheets.join(', ')}>{sheets.join(', ')}</span>
                              </div>
                            );
                          }
                        })()}

                        {/* Sections */}
                        {(() => {
                          const sections = [...new Set(msg.sources?.map(s => s.sectionTitle))].filter(Boolean);
                          if (sections.length > 0) {
                            return (
                              <div className="text-xs text-blue-300/80 bg-blue-950/40 px-2 py-0.5 rounded border border-blue-800/40 inline-flex items-center gap-1 max-w-full min-w-0">
                                <span className="shrink-0">Section:</span>
                                <span className="text-blue-200 font-medium truncate max-w-[260px]" title={sections.join(', ')}>{sections.join(', ')}</span>
                              </div>
                            );
                          }
                        })()}
                      </div>
                    )}
                  </div>
                </div>
              ))}
              
              {loading && (
                <div className="flex justify-start">
                  <div className="bg-slate-800 border border-slate-700 rounded-2xl rounded-bl-sm px-5 py-4 max-w-[85%] flex items-center gap-3">
                    <div className="flex gap-1.5">
                      <div className="w-2 h-2 bg-cyan-500 rounded-full animate-bounce"></div>
                      <div className="w-2 h-2 bg-cyan-500 rounded-full animate-bounce" style={{ animationDelay: '0.15s' }}></div>
                      <div className="w-2 h-2 bg-cyan-500 rounded-full animate-bounce" style={{ animationDelay: '0.3s' }}></div>
                    </div>
                  </div>
                </div>
              )}
              
              <div ref={messagesEndRef} />
            </div>
          )}
        </div>

        {/* Input Area */}
        {activeConversationId && (
          <div className="absolute bottom-0 left-0 right-0 bg-gradient-to-t from-slate-900 via-slate-900 pb-4 pt-8 px-4">
            <div className="max-w-4xl mx-auto">
              <form onSubmit={handleAsk} className="relative flex items-end gap-2 bg-slate-800 rounded-2xl border border-slate-700 shadow-xl overflow-hidden focus-within:ring-2 focus-within:ring-cyan-500/50 focus-within:border-transparent transition-all">
                <textarea
                  className="flex-1 max-h-48 min-h-[56px] bg-transparent border-none text-slate-100 placeholder:text-slate-500 px-4 py-4 resize-none focus:outline-none custom-scrollbar"
                  placeholder="Ask a question about the document..."
                  value={question}
                  onChange={(e) => {
                    setQuestion(e.target.value);
                    e.target.style.height = 'auto';
                    e.target.style.height = Math.min(e.target.scrollHeight, 200) + 'px';
                  }}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' && !e.shiftKey) {
                      e.preventDefault();
                      handleAsk(e);
                    }
                  }}
                  disabled={loading}
                  rows={1}
                />
                <div className="p-2 shrink-0">
                  <button
                    type="submit"
                    disabled={!question.trim() || loading}
                    className="w-10 h-10 rounded-xl bg-cyan-600 text-white flex items-center justify-center hover:bg-cyan-500 disabled:opacity-50 disabled:cursor-not-allowed transition transform active:scale-95"
                  >
                    <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 19l9 2-9-18-9 18 9-2zm0 0v-8" /></svg>
                  </button>
                </div>
              </form>
              <div className="text-center mt-2">
                <span className="text-[10px] text-slate-500">AI can make mistakes. Verify important facts with the cited source references.</span>
              </div>
            </div>
          </div>
        )}

        {/* Delete Document Confirmation Modal */}
        {docToDelete && (
          <div className="fixed inset-0 bg-black/60 backdrop-blur-sm flex items-center justify-center z-50 p-4">
            <div className="bg-slate-900 border border-slate-700 rounded-2xl p-6 max-w-sm w-full shadow-2xl">
              <div className="w-10 h-10 rounded-full bg-red-950/60 border border-red-800 text-red-400 flex items-center justify-center mb-4">
                <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" /></svg>
              </div>
              <h3 className="text-base font-bold text-slate-100">Delete Document</h3>
              <p className="text-xs text-slate-400 mt-2 leading-relaxed">
                Are you sure you want to delete <span className="text-slate-200 font-semibold">{docToDelete.originalName}</span>?
                Its indexed embeddings and related chats will be permanently removed.
              </p>
              <div className="mt-5 flex gap-2 justify-end">
                <button
                  type="button"
                  onClick={() => setDocToDelete(null)}
                  className="px-3.5 py-2 rounded-xl text-xs font-medium text-slate-300 hover:bg-slate-800 transition"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={() => deleteDocument(docToDelete._id)}
                  className="px-4 py-2 rounded-xl text-xs font-semibold bg-red-600 hover:bg-red-500 text-white shadow-lg shadow-red-950/50 transition"
                >
                  Delete Document
                </button>
              </div>
            </div>
          </div>
        )}
      </main>
    </div>
  );
};

// Helper Component for Conversation List Item
const ConversationItem = ({ conv, isActive, isEditing, editTitle, setEditTitle, onSelect, onDelete, onRenameStart, onRenameSave, onRenameCancel }) => {
  return (
    <div 
      className={`group flex items-center justify-between px-3 py-1.5 rounded-lg cursor-pointer transition text-sm ${
        isActive ? 'bg-slate-800 text-cyan-50' : 'text-slate-400 hover:bg-slate-800/50 hover:text-slate-200'
      }`}
      onClick={!isEditing ? onSelect : undefined}
    >
      <div className="flex items-center gap-2 overflow-hidden flex-1">
        <svg className="w-3.5 h-3.5 shrink-0 opacity-70" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 10h.01M12 10h.01M16 10h.01M9 16H5a2 2 0 01-2-2V6a2 2 0 012-2h14a2 2 0 012 2v8a2 2 0 01-2 2h-5l-5 5v-5z" /></svg>
        
        {isEditing ? (
          <input
            type="text"
            className="flex-1 bg-slate-900 border border-cyan-500 text-cyan-50 px-2 py-0.5 rounded text-xs focus:outline-none"
            value={editTitle}
            onChange={(e) => setEditTitle(e.target.value)}
            onBlur={onRenameSave}
            onKeyDown={(e) => {
              if (e.key === 'Enter') onRenameSave(e);
              if (e.key === 'Escape') onRenameCancel();
            }}
            autoFocus
            onClick={(e) => e.stopPropagation()}
          />
        ) : (
          <span className="truncate text-xs">{conv.title}</span>
        )}
      </div>

      {!isEditing && isActive && (
        <div className="flex items-center gap-1 shrink-0 opacity-100 md:opacity-0 md:group-hover:opacity-100 transition pl-2">
          <button onClick={onRenameStart} className="p-1 hover:text-cyan-400 transition" title="Rename">
            <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15.232 5.232l3.536 3.536m-2.036-5.036a2.5 2.5 0 113.536 3.536L6.5 21.036H3v-3.572L16.732 3.732z" /></svg>
          </button>
          <button onClick={onDelete} className="p-1 hover:text-red-400 transition" title="Delete">
            <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" /></svg>
          </button>
        </div>
      )}
    </div>
  );
};

export default ChatPage;
