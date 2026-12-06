import { useCallback, useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { api, getApiUrl, getErrorMessage } from '../services/api';
import { useSpeech } from '../hooks/useSpeech';
import SlideVisual from '../components/SlideVisual';
import InteractiveQuizPanel from '../components/InteractiveQuizPanel';
import { LAYOUT_LABELS } from '../components/slides/slideTheme';

// ─── Constants ────────────────────────────────────────────────────────────────
const DURATION_OPTIONS = [
  { value: 2, label: '2 min', description: '5–8 slides · Quick intuitive overview' },
  { value: 5, label: '5 min', description: '8–12 slides · Core concepts & examples' },
  { value: 10, label: '10 min', description: '12–18 slides · Deep conceptual mastery' },
  { value: 15, label: '15 min', description: '16–22 slides · Thorough technical walkthrough' },
  { value: 20, label: '20 min', description: '20–28 slides · Complete lecture + full detail' },
];

const SPEED_OPTIONS = [0.75, 1.0, 1.25, 1.5, 1.75];

const STAGE_LIST = [
  { number: 1, label: 'Deep Document Analysis' },
  { number: 2, label: 'Learning Path Design' },
  { number: 3, label: 'Educational Content Generation' },
  { number: 4, label: 'Intelligent Layout Selection' },
  { number: 5, label: 'Diagrams & Visual Architecture' },
  { number: 6, label: 'Teacher-Style Narration' },
  { number: 7, label: 'Coverage & Accuracy Validation' },
  { number: 8, label: 'Final Slide Assembly' },
];

const LAYOUT_BADGE_COLORS = {
  hero_title: 'bg-indigo-50 text-indigo-700 border-indigo-200',
  split_visual: 'bg-slate-100 text-slate-700 border-slate-200',
  big_statement: 'bg-violet-50 text-violet-700 border-violet-200',
  step_process: 'bg-teal-50 text-teal-800 border-teal-200',
  timeline: 'bg-purple-50 text-purple-800 border-purple-200',
  comparison: 'bg-blue-50 text-blue-800 border-blue-200',
  before_after: 'bg-emerald-50 text-emerald-800 border-emerald-200',
  problem_solution: 'bg-rose-50 text-rose-800 border-rose-200',
  architecture: 'bg-indigo-50 text-indigo-800 border-indigo-200',
  flowchart: 'bg-teal-50 text-teal-800 border-teal-200',
  infographic: 'bg-amber-50 text-amber-800 border-amber-200',
  data_chart: 'bg-sky-50 text-sky-800 border-sky-200',
  concept_map: 'bg-violet-50 text-violet-800 border-violet-200',
  real_world_example: 'bg-amber-50 text-amber-800 border-amber-200',
  summary_revision: 'bg-emerald-50 text-emerald-800 border-emerald-200',
  quiz: 'bg-indigo-50 text-indigo-800 border-indigo-200',
};

// ─── Helpers ──────────────────────────────────────────────────────────────────
const fmtDuration = (secs) => {
  if (!secs) return '';
  const m = Math.floor(secs / 60);
  const s = secs % 60;
  return m > 0 ? `${m}m ${s}s` : `${s}s`;
};

const wordCount = (text) =>
  (text || '').trim().split(/\s+/).filter(Boolean).length;

// ─── Sub-components ───────────────────────────────────────────────────────────

const SlideCard = ({ slide, index, isActive, isPlaying, onClick }) => (
  <button
    onClick={onClick}
    className={`w-full text-left p-2.5 rounded-xl border transition-all duration-150 cursor-pointer ${
      isActive
        ? 'border-indigo-500 bg-indigo-50/70 shadow-soft-sm'
        : 'border-[#E7E2D8] bg-white hover:border-indigo-200 hover:bg-[#FAF8F5]'
    }`}
    aria-current={isActive ? 'true' : undefined}
  >
    <div className="flex items-start gap-2.5">
      <span
        className={`shrink-0 w-6 h-6 rounded-full flex items-center justify-center text-[11px] font-bold ${
          isActive && isPlaying
            ? 'bg-indigo-600 text-white animate-pulse'
            : isActive
            ? 'bg-indigo-600 text-white'
            : 'bg-[#F0ECE3] text-[#5B6478]'
        }`}
      >
        {isActive && isPlaying ? '▶' : index + 1}
      </span>
      <div className="overflow-hidden min-w-0">
        <p className="text-xs font-semibold text-[#1E2433] truncate">{slide.title}</p>
        <span
          className={`inline-block mt-1 text-[10px] px-1.5 py-0.5 rounded border font-medium ${
            LAYOUT_BADGE_COLORS[slide.visualType] || LAYOUT_BADGE_COLORS.split_visual
          }`}
        >
          {LAYOUT_LABELS[slide.visualType] || slide.visualType?.replace(/_/g, ' ')}
        </span>
      </div>
    </div>
  </button>
);

const LessonProgress = ({ total, current, isPlaying, onSelect }) => (
  <div className="flex gap-1 items-center" role="progressbar" aria-valuenow={current + 1} aria-valuemax={total}>
    {Array.from({ length: total }).map((_, i) => (
      <button
        key={i}
        type="button"
        onClick={() => onSelect?.(i)}
        aria-label={`Jump to slide ${i + 1}`}
        className={`h-1.5 rounded-full flex-1 transition-all duration-300 cursor-pointer ${
          i < current
            ? 'bg-indigo-500'
            : i === current
            ? isPlaying
              ? 'bg-teal-500 animate-pulse'
              : 'bg-indigo-600'
            : 'bg-[#E2DDD3] hover:bg-[#CEC7B9]'
        }`}
      />
    ))}
  </div>
);

const CaptionBar = ({ narration, captionWord, status, fallbackCaption }) => {
  const words = (narration || '').trim().split(/\s+/).filter(Boolean);
  const isSpeaking = status === 'speaking' || status === 'paused';

  if (!isSpeaking || words.length === 0) {
    return (
      <div
        className="min-h-[48px] px-6 py-2.5 bg-[#F6F3EC] border-t border-[#E5E0D5] flex items-center justify-center"
        aria-live="polite"
      >
        <p className="text-xs md:text-sm text-[#5B6478] italic text-center">
          {fallbackCaption || ''}
        </p>
      </div>
    );
  }

  return (
    <div
      className="min-h-[48px] px-6 py-2.5 bg-[#F6F3EC] border-t border-[#E5E0D5] flex items-center justify-center"
      aria-live="polite"
      aria-atomic="false"
    >
      <p className="text-xs md:text-sm text-center leading-relaxed max-w-3xl">
        {words.map((word, i) => (
          <span
            key={i}
            className={`transition-colors duration-100 ${
              i === captionWord
                ? 'text-indigo-700 font-semibold bg-indigo-100 rounded px-1'
                : i < captionWord
                ? 'text-[#848D9F]'
                : 'text-[#1E2433]'
            }`}
          >
            {word}{' '}
          </span>
        ))}
      </p>
    </div>
  );
};

const PlayerControls = ({
  status,
  supported,
  playbackRate,
  onChangeRate,
  onPlay,
  onPause,
  onResume,
  onReplay,
  onStop,
  onPrev,
  onNext,
  hasPrev,
  hasNext,
  speechError,
}) => {
  const isPlaying = status === 'speaking';
  const isPaused = status === 'paused';
  const isActive = isPlaying || isPaused;

  return (
    <div className="flex flex-col items-center gap-2.5 w-full">
      {speechError && (
        <p className="text-xs text-amber-800 bg-amber-50 border border-amber-200 rounded-lg px-3 py-1.5 text-center max-w-md">
          {speechError}
        </p>
      )}

      {!supported && (
        <p className="text-xs text-[#5B6478] bg-[#F4F1EA] border border-[#E2DDD3] rounded-lg px-3 py-1.5 text-center max-w-md">
          Speech synthesis is not available in this browser. Reading mode active.
        </p>
      )}

      <div className="flex items-center justify-between w-full max-w-2xl gap-3">
        {/* Left: Playback speed */}
        <div className="flex items-center gap-1 bg-[#F4F1EA] border border-[#E5E0D5] rounded-xl p-1">
          {SPEED_OPTIONS.map((spd) => (
            <button
              key={spd}
              type="button"
              onClick={() => onChangeRate(spd)}
              className={`px-2 py-1 rounded-lg text-[11px] font-bold transition cursor-pointer ${
                playbackRate === spd
                  ? 'bg-white text-indigo-700 shadow-sm border border-[#E2DDD3]'
                  : 'text-[#5B6478] hover:text-[#1E2433]'
              }`}
              title={`Narration speed ${spd}x`}
            >
              {spd}x
            </button>
          ))}
        </div>

        {/* Center: Transport controls */}
        <div className="flex items-center gap-2.5">
          <button
            onClick={onPrev}
            disabled={!hasPrev}
            aria-label="Previous slide"
            className="w-9 h-9 rounded-full bg-white border border-[#DCD6CA] flex items-center justify-center
                       text-[#5B6478] hover:text-[#1E2433] hover:border-indigo-300 disabled:opacity-35
                       disabled:cursor-not-allowed transition cursor-pointer"
          >
            <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 19l-7-7 7-7" />
            </svg>
          </button>

          {supported && (
            <button
              onClick={onReplay}
              aria-label="Replay current slide narration"
              title="Replay slide"
              className="w-9 h-9 rounded-full bg-white border border-[#DCD6CA] flex items-center justify-center
                         text-[#5B6478] hover:text-indigo-700 hover:border-indigo-300 transition cursor-pointer"
            >
              <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2}
                  d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15" />
              </svg>
            </button>
          )}

          {supported && (
            <button
              onClick={isPlaying ? onPause : isPaused ? onResume : onPlay}
              aria-label={isPlaying ? 'Pause narration' : isPaused ? 'Resume narration' : 'Play narration'}
              className={`w-12 h-12 rounded-full flex items-center justify-center shadow-md transition transform active:scale-95 cursor-pointer text-white ${
                isPaused ? 'bg-amber-500 hover:bg-amber-600' : 'bg-indigo-600 hover:bg-indigo-700'
              }`}
            >
              {isPlaying ? (
                <svg className="w-5 h-5" fill="currentColor" viewBox="0 0 24 24">
                  <rect x="6" y="4" width="4" height="16" rx="1" />
                  <rect x="14" y="4" width="4" height="16" rx="1" />
                </svg>
              ) : (
                <svg className="w-5 h-5 ml-0.5" fill="currentColor" viewBox="0 0 24 24">
                  <path d="M8 5v14l11-7z" />
                </svg>
              )}
            </button>
          )}

          {isActive && (
            <button
              onClick={onStop}
              aria-label="Stop narration"
              className="w-9 h-9 rounded-full bg-white border border-[#DCD6CA] flex items-center justify-center
                         text-[#5B6478] hover:text-rose-600 hover:border-rose-300 transition cursor-pointer"
            >
              <svg className="w-3.5 h-3.5" fill="currentColor" viewBox="0 0 24 24">
                <rect x="5" y="5" width="14" height="14" rx="2" />
              </svg>
            </button>
          )}

          <button
            onClick={onNext}
            disabled={!hasNext}
            aria-label="Next slide"
            className="w-9 h-9 rounded-full bg-white border border-[#DCD6CA] flex items-center justify-center
                       text-[#5B6478] hover:text-[#1E2433] hover:border-indigo-300 disabled:opacity-35
                       disabled:cursor-not-allowed transition cursor-pointer"
          >
            <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5l7 7-7 7" />
            </svg>
          </button>
        </div>

        {/* Right: Status */}
        <p className="hidden sm:block text-[11px] font-semibold text-[#7A8294] w-28 text-right">
          {isPlaying ? 'Narrating…' : isPaused ? 'Paused' : supported ? 'Ready to teach' : 'Reading mode'}
        </p>
      </div>
    </div>
  );
};

// ─── Document Insights / Overview Panel ───────────────────────────────────────
const DocumentInsightsPanel = ({ lesson }) => {
  const analysis = lesson?.analysis;
  const coverage = lesson?.coverageReport;
  const outcomes = lesson?.learningPath?.learningOutcomes || [];

  return (
    <div className="max-w-4xl mx-auto space-y-5 py-2">
      {/* Learning Outcomes + Coverage Score */}
      <div className="grid md:grid-cols-3 gap-4">
        <div className="md:col-span-2 bg-white border border-[#E5E0D5] rounded-2xl p-5 shadow-soft-sm">
          <p className="text-[11px] font-bold uppercase tracking-wider text-indigo-600 mb-2">
            Learning Outcomes
          </p>
          <p className="text-sm text-[#5B6478] mb-3">{analysis?.bigPictureSummary}</p>
          <ul className="space-y-1.5">
            {outcomes.map((o, i) => (
              <li key={i} className="text-xs md:text-sm text-[#1E2433] flex items-start gap-2">
                <span className="text-teal-600 font-bold">✓</span>
                <span>{o}</span>
              </li>
            ))}
          </ul>
        </div>

        <div className="bg-white border border-[#E5E0D5] rounded-2xl p-5 shadow-soft-sm flex flex-col justify-between">
          <div>
            <p className="text-[11px] font-bold uppercase tracking-wider text-teal-700 mb-1">
              Accuracy &amp; Coverage Audit
            </p>
            <div className="text-3xl font-extrabold text-[#1E2433] my-1">
              {coverage?.accuracyScore ?? 95}%
            </div>
            <p className="text-xs text-[#5B6478] leading-relaxed">
              {coverage?.groundingNotes}
            </p>
          </div>
          <div className="mt-3 pt-3 border-t border-[#ECE7DD] text-[11px] text-[#5B6478]">
            Topics covered: <strong className="text-[#1E2433]">{coverage?.coveredTopics?.length || analysis?.coreTopics?.length || 0}</strong>
          </div>
        </div>
      </div>

      {/* Terminology Glossary */}
      {analysis?.terminology?.length > 0 && (
        <div className="bg-white border border-[#E5E0D5] rounded-2xl p-5 shadow-soft-sm">
          <p className="text-[11px] font-bold uppercase tracking-wider text-indigo-600 mb-3">
            Beginner Glossary (Key Terminology)
          </p>
          <div className="grid sm:grid-cols-2 gap-3">
            {analysis.terminology.map((item, i) => (
              <div key={i} className="rounded-xl border border-[#ECE7DD] bg-[#FAF8F5] p-3.5">
                <div className="flex items-center justify-between gap-2 mb-1">
                  <span className="text-xs font-bold text-[#1E2433]">{item.term}</span>
                  {item.sourcePages?.length > 0 && (
                    <span className="text-[10px] text-[#848D9F]">p. {item.sourcePages.join(', ')}</span>
                  )}
                </div>
                <p className="text-xs text-[#5B6478] leading-snug">{item.simpleDefinition}</p>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
};

// ─── Main Page ────────────────────────────────────────────────────────────────
const LessonPage = ({ user, setUser }) => {
  const [pdfs, setPdfs] = useState([]);
  const [selectedPdfId, setSelectedPdfId] = useState('');
  const [duration, setDuration] = useState(10);
  const [generating, setGenerating] = useState(false);
  const [genProgress, setGenProgress] = useState(null);
  const [lesson, setLesson] = useState(null);
  const [error, setError] = useState('');
  const [sidebarOpen, setSidebarOpen] = useState(false);

  // Video Export state
  const [exporting, setExporting] = useState(false);
  const [exportProgress, setExportProgress] = useState('');
  const [exportError, setExportError] = useState('');

  // Player state
  const [activeSlide, setActiveSlide] = useState(0);
  const [viewMode, setViewMode] = useState('slides'); // 'slides' | 'overview' | 'quiz'
  const [playbackRate, setPlaybackRate] = useState(1.0);
  const [speechError, setSpeechError] = useState('');
  const [isFullscreen, setIsFullscreen] = useState(false);
  const playerContainerRef = useRef(null);

  const { supported, status, captionWord, speak, pause, resume, stop, replay } = useSpeech();

  const token = localStorage.getItem('token');

  const lessonRef = useRef(null);
  const rateRef = useRef(playbackRate);
  lessonRef.current = lesson;
  rateRef.current = playbackRate;

  useEffect(() => {
    api
      .get('/api/pdf')
      .then((r) => {
        const list = r.data.pdfs || [];
        setPdfs(list);
        if (list.length > 0) setSelectedPdfId(list[0]._id);
      })
      .catch((err) => setError(getErrorMessage(err, 'Failed to load your documents.')));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    stop();
    setActiveSlide(0);
    setViewMode('slides');
    setSpeechError('');
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [lesson]);

  useEffect(() => () => stop(), [stop]);

  const speakSlide = useCallback(
    (slideIndex, slides, overrideRate) => {
      const slideData = slides?.[slideIndex];
      if (!slideData?.narration) return;
      setSpeechError('');

      speak(slideData.narration, {
        rate: overrideRate ?? rateRef.current,
        onEnd: () => {
          const nextIdx = slideIndex + 1;
          if (nextIdx < (lessonRef.current?.slides?.length ?? 0)) {
            setActiveSlide(nextIdx);
            setTimeout(() => speakSlide(nextIdx, lessonRef.current?.slides), 450);
          }
        },
        onError: (err) => {
          setSpeechError(
            err === 'not-allowed'
              ? 'Speech blocked — please click the ▶ button to start narration.'
              : `Speech error: ${err}. Try clicking ▶ again.`
          );
        },
      });
    },
    [speak]
  );

  const handlePlay = () => {
    if (!lesson) return;
    speakSlide(activeSlide, lesson.slides);
  };

  const handlePause = () => pause();
  const handleResume = () => resume();

  const handleReplay = () => {
    if (!lesson) return;
    if (status === 'speaking' || status === 'paused') {
      replay(playbackRate);
    } else {
      speakSlide(activeSlide, lesson.slides, playbackRate);
    }
  };

  const handleChangeRate = (newRate) => {
    setPlaybackRate(newRate);
    rateRef.current = newRate;
    if (status === 'speaking' && lesson) {
      speakSlide(activeSlide, lesson.slides, newRate);
    }
  };

  const handleStop = () => {
    stop();
    setSpeechError('');
  };

  const goToSlide = (idx) => {
    stop();
    setSpeechError('');
    setViewMode('slides');
    setActiveSlide(idx);
  };

  const handlePrev = () => {
    if (activeSlide > 0) goToSlide(activeSlide - 1);
  };

  const handleNext = () => {
    if (lesson && activeSlide < lesson.slides.length - 1) goToSlide(activeSlide + 1);
  };

  const handleFullscreen = () => {
    const el = playerContainerRef.current;
    if (!el) return;
    if (!document.fullscreenElement) {
      el.requestFullscreen?.().then(() => setIsFullscreen(true)).catch(() => setIsFullscreen((f) => !f));
    } else {
      document.exitFullscreen?.().then(() => setIsFullscreen(false)).catch(() => setIsFullscreen(false));
    }
  };

  useEffect(() => {
    const onFsChange = () => setIsFullscreen(Boolean(document.fullscreenElement));
    document.addEventListener('fullscreenchange', onFsChange);
    return () => document.removeEventListener('fullscreenchange', onFsChange);
  }, []);

  // ── Generate Presentation with 8-Stage SSE Progress ─────────────────────────
  const handleGenerate = async () => {
    if (!selectedPdfId) return;
    stop();
    setGenerating(true);
    setError('');
    setLesson(null);
    setGenProgress({ stageNumber: 1, percent: 4, message: 'Starting 8-stage presentation pipeline…' });

    const jobId = `lesson_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
    let evtSource = null;

    try {
      evtSource = new EventSource(
        getApiUrl(`/api/lessons/progress/${jobId}?token=${encodeURIComponent(token || '')}`)
      );
      evtSource.onmessage = (event) => {
        try {
          const data = JSON.parse(event.data);
          setGenProgress(data);
        } catch {
          // ignore keepalive parse errors
        }
      };
    } catch {
      // Fallback gracefully if EventSource isn't available
    }

    try {
      const res = await api.post(
        '/api/lessons/generate',
        { pdfId: selectedPdfId, duration, jobId },
        { timeout: 300000 }
      );
      setLesson(res.data.lesson);
      setSidebarOpen(false);
    } catch (err) {
      setError(
        getErrorMessage(err, 'Presentation generation failed. Please try again.')
      );
    } finally {
      if (evtSource) evtSource.close();
      setGenerating(false);
    }
  };

  // ── Export MP4 Video (async job + live SSE progress + download) ──────────────
  const handleExportVideo = async () => {
    if (!lesson) return;
    const targetPdfId = selectedPdfId || lesson?.metadata?.pdfId;
    if (!targetPdfId) {
      setExportError('Unable to identify document for export. Please regenerate the presentation.');
      return;
    }

    setExporting(true);
    setExportError('');
    setExportProgress('Starting MP4 export…');

    let evtSource = null;
    try {
      const startRes = await api.post('/api/lessons/export/start', {
        lessonData: lesson,
        pdfId: targetPdfId,
      });
      const { exportId } = startRes.data;
      if (!exportId) throw new Error('Server did not return an exportId.');

      await new Promise((resolve, reject) => {
        let settled = false;
        let pollTimer = null;

        const finish = (err) => {
          if (settled) return;
          settled = true;
          if (pollTimer) clearInterval(pollTimer);
          evtSource?.close();
          if (err) reject(err);
          else resolve();
        };

        const startStatusPolling = () => {
          if (settled || pollTimer) return;
          const startedAt = Date.now();
          const poll = async () => {
            if (settled) return;
            if (Date.now() - startedAt > 8 * 60 * 1000) {
              finish(new Error('Video export timed out. Please try a shorter lesson duration.'));
              return;
            }
            try {
              const stRes = await api.get(`/api/lessons/export/status/${exportId}`);
              const data = stRes.data;
              if (data.message) {
                setExportProgress(`${data.message} (${data.percent ?? 0}%)`);
              }
              if (data.status === 'failed' || data.error) {
                finish(new Error(data.error || data.message || 'Video export failed.'));
              } else if (data.completed || data.status === 'completed') {
                finish();
              }
            } catch (pollErr) {
              if (pollErr?.response?.status === 404) {
                finish(
                  new Error(
                    'Export session expired or server restarted during rendering. Please try exporting again.'
                  )
                );
              }
            }
          };
          poll();
          pollTimer = setInterval(poll, 2500);
        };

        evtSource = new EventSource(
          getApiUrl(`/api/lessons/export/progress/${exportId}?token=${encodeURIComponent(token || '')}`)
        );

        evtSource.onmessage = (event) => {
          try {
            const data = JSON.parse(event.data);
            if (data.message) {
              setExportProgress(`${data.message} (${data.percent ?? 0}%)`);
            }
            if (data.stage === 'failed' || data.error) {
              finish(new Error(data.error || data.message || 'Video export failed.'));
            } else if (data.completed || data.stage === 'completed') {
              finish();
            }
          } catch {
            // ignore keepalive parse
          }
        };

        evtSource.onerror = () => {
          evtSource?.close();
          startStatusPolling();
        };
      });

      setExportProgress('Downloading MP4…');
      const dlRes = await api.get(`/api/lessons/export/download/${exportId}`, {
        responseType: 'blob',
        timeout: 180000,
      });

      const blob = new Blob([dlRes.data], { type: 'video/mp4' });
      const url = window.URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      const safeTitle = (lesson.title || 'presentation')
        .replace(/[^a-zA-Z0-9_-]/g, '_')
        .slice(0, 50);
      link.download = `${safeTitle}.mp4`;
      document.body.appendChild(link);
      link.click();
      window.URL.revokeObjectURL(url);
      document.body.removeChild(link);
      setExportProgress('');
    } catch (err) {
      if (evtSource) evtSource.close();
      let errMsg = 'Video export failed. Please try again.';
      if (err.response?.data instanceof Blob) {
        try {
          const text = await err.response.data.text();
          const parsed = JSON.parse(text);
          if (parsed.message) errMsg = parsed.message;
        } catch {
          // ignore
        }
      } else if (err.response?.data?.message) {
        errMsg = err.response.data.message;
      } else if (err.message) {
        errMsg = err.message;
      }
      setExportError(errMsg);
      setExportProgress('');
    } finally {
      setExporting(false);
    }
  };

  const logout = () => {
    stop();
    localStorage.removeItem('token');
    setUser(null);
  };

  const selectedPdf = pdfs.find((p) => p._id === selectedPdfId);
  const slide = lesson?.slides?.[activeSlide];
  const isPlaying = status === 'speaking';
  const isPaused = status === 'paused';

  return (
    <div className="flex h-screen bg-[#FAF8F5] text-[#1E2433] font-sans overflow-hidden relative">
      {/* Mobile Sidebar Backdrop */}
      {sidebarOpen && (
        <div
          className="fixed inset-0 bg-black/40 backdrop-blur-xs z-30 lg:hidden"
          onClick={() => setSidebarOpen(false)}
        />
      )}

      {/* ══ Sidebar ══════════════════════════════════════════════════════════ */}
      <aside
        className={`fixed inset-y-0 left-0 z-40 w-[300px] max-w-[85vw] bg-white flex flex-col border-r border-[#E5E0D5] shrink-0 overflow-hidden transition-transform duration-300 lg:static lg:translate-x-0 ${
          sidebarOpen ? 'translate-x-0' : '-translate-x-full'
        }`}
      >
        {/* Header / Nav */}
        <div className="p-4 flex items-center justify-between border-b border-[#E5E0D5]">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-8 h-8 rounded-full bg-indigo-600 text-white flex items-center justify-center font-bold text-sm shadow-sm shrink-0">
              {user?.name?.charAt(0).toUpperCase()}
            </div>
            <div className="min-w-0">
              <p className="font-semibold text-sm text-[#1E2433] truncate">{user?.name}</p>
              <p className="text-[10px] text-[#7A8294] font-medium">Learning Studio</p>
            </div>
          </div>

          <div className="flex items-center gap-1">
            <Link to="/chat" className="text-[#5B6478] hover:text-indigo-600 transition p-1.5 rounded-lg hover:bg-[#FAF8F5]" title="Chat">
              <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2}
                  d="M8 12h.01M12 12h.01M16 12h.01M21 12c0 4.418-4.03 8-9 8a9.863 9.863 0 01-4.255-.949L3 20l1.395-3.72C3.512 15.042 3 13.574 3 12c0-4.418 4.03-8 9-8s9 3.582 9 8z" />
              </svg>
            </Link>
            <Link to="/research" className="text-[#5B6478] hover:text-indigo-600 transition p-1.5 rounded-lg hover:bg-[#FAF8F5]" title="Research">
              <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2}
                  d="M9 17v-6m6 6V7M5 21h14a2 2 0 002-2V5a2 2 0 00-2-2H5a2 2 0 00-2 2v14a2 2 0 002 2z" />
              </svg>
            </Link>
            <button onClick={logout} className="text-[#5B6478] hover:text-rose-600 transition p-1.5 rounded-lg hover:bg-[#FAF8F5]" title="Logout">
              <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2}
                  d="M17 16l4-4m0 0l-4-4m4 4H7m6 4v1a3 3 0 01-3 3H6a3 3 0 01-3-3V7a3 3 0 013-3h4a3 3 0 013 3v1" />
              </svg>
            </button>
          </div>
        </div>

        {/* Generator Controls */}
        <div className="p-4 border-b border-[#E5E0D5] space-y-3.5 bg-[#FCFBF8]">
          <div>
            <label className="text-[11px] font-bold text-[#5B6478] uppercase tracking-wider mb-1.5 block">
              Source Document
            </label>
            {pdfs.length === 0 ? (
              <p className="text-xs text-[#848D9F] italic">No documents uploaded yet.</p>
            ) : (
              <select
                value={selectedPdfId}
                onChange={(e) => {
                  stop();
                  setSelectedPdfId(e.target.value);
                  setLesson(null);
                  setError('');
                }}
                className="w-full bg-white border border-[#DCD6CA] rounded-xl px-3 py-2 text-xs font-medium text-[#1E2433]
                           focus:outline-none focus:ring-2 focus:ring-indigo-500/30 focus:border-indigo-500"
              >
                {pdfs.map((p) => (
                  <option key={p._id} value={p._id}>{p.originalName}</option>
                ))}
              </select>
            )}
          </div>

          <div>
            <label className="text-[11px] font-bold text-[#5B6478] uppercase tracking-wider mb-1.5 block">
              Presentation Duration
            </label>
            <div className="grid grid-cols-5 gap-1.5">
              {DURATION_OPTIONS.map((opt) => (
                <button
                  key={opt.value}
                  onClick={() => setDuration(opt.value)}
                  className={`py-1.5 rounded-lg text-xs font-bold transition border cursor-pointer ${
                    duration === opt.value
                      ? 'bg-indigo-600 border-indigo-600 text-white shadow-sm'
                      : 'bg-white border-[#DCD6CA] text-[#5B6478] hover:border-indigo-300'
                  }`}
                >
                  {opt.value}m
                </button>
              ))}
            </div>
            <p className="text-[11px] text-[#7A8294] mt-1.5">
              {DURATION_OPTIONS.find((o) => o.value === duration)?.description}
            </p>
          </div>

          <button
            onClick={handleGenerate}
            disabled={!selectedPdfId || generating}
            className="w-full py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 disabled:opacity-50 disabled:cursor-not-allowed
                       text-white font-semibold text-xs shadow-sm transition flex items-center justify-center gap-2 cursor-pointer"
          >
            {generating ? (
              <>
                <svg className="w-4 h-4 animate-spin" fill="none" viewBox="0 0 24 24">
                  <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
                  <path className="opacity-75" fill="currentColor"
                    d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z" />
                </svg>
                Building Presentation…
              </>
            ) : (
              <span>Generate AI Presentation</span>
            )}
          </button>

          {lesson && (
            <button
              onClick={handleExportVideo}
              disabled={exporting}
              className="w-full py-2 rounded-xl border border-[#DCD6CA] bg-white hover:bg-[#F4F1EA]
                         text-[#1E2433] font-semibold text-xs transition flex items-center justify-center gap-2
                         disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer"
              title="Download this presentation as a narrated MP4 video"
            >
              {exporting ? 'Exporting MP4…' : 'Export Video (MP4)'}
            </button>
          )}

          {error && (
            <p className="text-xs text-rose-700 bg-rose-50 border border-rose-200 rounded-xl px-3 py-2">
              {error}
            </p>
          )}
        </div>

        {/* Slide Outline List */}
        {lesson && (
          <div className="flex-1 overflow-y-auto p-3 space-y-1.5">
            <div className="flex items-center justify-between px-1 mb-1.5">
              <h3 className="text-[11px] font-bold text-[#7A8294] uppercase tracking-wider">
                Slides ({lesson.slides.length})
              </h3>
              {lesson.quiz?.length > 0 && (
                <button
                  type="button"
                  onClick={() => setViewMode('quiz')}
                  className="text-[10px] font-bold text-indigo-600 hover:underline cursor-pointer"
                >
                  Quiz ({lesson.quiz.length})
                </button>
              )}
            </div>
            {lesson.slides.map((s, i) => (
              <SlideCard
                key={i}
                slide={s}
                index={i}
                isActive={viewMode === 'slides' && activeSlide === i}
                isPlaying={isPlaying && activeSlide === i}
                onClick={() => {
                  goToSlide(i);
                  setSidebarOpen(false);
                }}
              />
            ))}
          </div>
        )}
      </aside>

      {/* ══ Main Area ════════════════════════════════════════════════════════ */}
      <main className="flex-1 flex flex-col h-full overflow-hidden min-w-0">
        {/* Top Header */}
        <header className="h-14 border-b border-[#E5E0D5] flex items-center justify-between gap-3 px-4 md:px-6 shrink-0 bg-white/90 backdrop-blur z-10">
          <div className="min-w-0 flex items-center gap-2.5">
            <button
              type="button"
              onClick={() => setSidebarOpen(true)}
              className="lg:hidden p-1.5 rounded-lg text-[#5B6478] hover:text-[#1E2433] hover:bg-[#FAF8F5] transition"
              aria-label="Open studio sidebar"
            >
              <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 6h16M4 12h16M4 18h16" />
              </svg>
            </button>
            <span className="w-2.5 h-2.5 rounded-full bg-indigo-600 shrink-0 hidden sm:inline-block" />
            <h1 className="text-sm md:text-base font-bold text-[#1E2433] truncate">
              {lesson ? lesson.title : 'DocuMind AI — Presentation Studio'}
            </h1>
          </div>

          {lesson && (
            <div className="flex items-center gap-3">
              {/* View switcher */}
              <div className="flex items-center bg-[#F4F1EA] border border-[#E5E0D5] rounded-xl p-0.5 text-xs">
                <button
                  type="button"
                  onClick={() => setViewMode('slides')}
                  className={`px-3 py-1 rounded-lg font-semibold transition cursor-pointer ${
                    viewMode === 'slides' ? 'bg-white text-indigo-700 shadow-sm' : 'text-[#5B6478]'
                  }`}
                >
                  Slides
                </button>
                <button
                  type="button"
                  onClick={() => setViewMode('overview')}
                  className={`px-3 py-1 rounded-lg font-semibold transition cursor-pointer ${
                    viewMode === 'overview' ? 'bg-white text-indigo-700 shadow-sm' : 'text-[#5B6478]'
                  }`}
                >
                  Concept Overview
                </button>
                {lesson.quiz?.length > 0 && (
                  <button
                    type="button"
                    onClick={() => setViewMode('quiz')}
                    className={`px-3 py-1 rounded-lg font-semibold transition cursor-pointer ${
                      viewMode === 'quiz' ? 'bg-white text-indigo-700 shadow-sm' : 'text-[#5B6478]'
                    }`}
                  >
                    Quiz ({lesson.quiz.length})
                  </button>
                )}
              </div>

              {lesson.metadata && (
                <span className="hidden lg:inline text-xs text-[#7A8294]">
                  {lesson.metadata.slideCount} slides · ~{fmtDuration(lesson.metadata.estimatedDurationSeconds)}
                </span>
              )}
            </div>
          )}
        </header>

        {/* Export status banners */}
        {exporting && (
          <div className="bg-indigo-50 border-b border-indigo-200 px-6 py-2 text-xs text-indigo-900 flex items-center justify-between">
            <span>{exportProgress}</span>
            <span className="font-mono font-bold text-indigo-700">Rendering MP4</span>
          </div>
        )}
        {exportError && (
          <div className="bg-rose-50 border-b border-rose-200 px-6 py-2 text-xs text-rose-800 flex items-center justify-between">
            <span>{exportError}</span>
            <button onClick={() => setExportError('')} className="font-bold cursor-pointer">✕</button>
          </div>
        )}

        {/* Body */}
        {!lesson && !generating ? (
          <div className="flex-1 flex flex-col items-center justify-center px-8 text-center">
            <div className="max-w-lg bg-white border border-[#E5E0D5] rounded-3xl p-8 shadow-soft">
              <span className="inline-block text-[11px] font-bold uppercase tracking-widest px-3 py-1 rounded-full bg-indigo-50 text-indigo-700 border border-indigo-200 mb-4">
                8-Stage AI Teaching Engine
              </span>
              <h2 className="text-2xl font-extrabold text-[#1E2433] mb-2">
                Turn Any Document Into an Art-Directed Learning Experience
              </h2>
              <p className="text-sm text-[#5B6478] leading-relaxed mb-6">
                Select a document and duration (2–20 min). DocuMind deeply analyzes concepts,
                builds a beginner-friendly learning path, crafts custom diagrams and charts,
                generates professor-style narration, and validates coverage with a quiz.
              </p>
              {pdfs.length === 0 && (
                <div className="text-xs bg-[#FAF8F5] border border-[#E5E0D5] rounded-xl px-4 py-3 text-[#5B6478]">
                  No documents uploaded yet.{' '}
                  <Link to="/chat" className="text-indigo-600 font-semibold hover:underline">
                    Upload one in Chat
                  </Link>.
                </div>
              )}
            </div>
          </div>
        ) : generating ? (
          <div className="flex-1 flex flex-col items-center justify-center px-6">
            <div className="w-full max-w-lg bg-white border border-[#E5E0D5] rounded-3xl p-7 shadow-soft-lg">
              <div className="flex items-center justify-between mb-2">
                <span className="text-xs font-bold uppercase tracking-wider text-indigo-600">
                  Generating Presentation
                </span>
                <span className="text-xs font-bold text-[#1E2433] tabular-nums">
                  {genProgress?.percent ?? 5}%
                </span>
              </div>
              <h3 className="text-lg font-bold text-[#1E2433] mb-1 truncate">
                {selectedPdf?.originalName}
              </h3>
              <p className="text-xs text-[#5B6478] mb-4">
                {genProgress?.message || 'Analyzing document structure…'}
              </p>

              {/* Progress bar */}
              <div className="w-full h-2 rounded-full bg-[#EFECE5] overflow-hidden mb-5">
                <div
                  className="h-full bg-indigo-600 transition-all duration-500 rounded-full"
                  style={{ width: `${genProgress?.percent ?? 8}%` }}
                />
              </div>

              {/* 8-Stage checklist */}
              <div className="grid grid-cols-2 gap-2">
                {STAGE_LIST.map((st) => {
                  const currentStage = genProgress?.stageNumber || 1;
                  const done = st.number < currentStage || genProgress?.completed;
                  const active = st.number === currentStage && !genProgress?.completed;
                  return (
                    <div
                      key={st.number}
                      className={`text-xs px-3 py-2 rounded-xl border flex items-center gap-2 ${
                        done
                          ? 'bg-teal-50 border-teal-200 text-teal-900 font-medium'
                          : active
                          ? 'bg-indigo-50 border-indigo-300 text-indigo-900 font-semibold'
                          : 'bg-[#FAF8F5] border-[#EAE5DC] text-[#848D9F]'
                      }`}
                    >
                      <span className="shrink-0 font-bold">
                        {done ? '✓' : active ? '●' : st.number}
                      </span>
                      <span className="truncate">{st.label}</span>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        ) : viewMode === 'quiz' ? (
          <div className="flex-1 overflow-y-auto p-6">
            <div className="max-w-4xl mx-auto">
              <InteractiveQuizPanel
                quiz={lesson.quiz}
                title={`${lesson.title} — Knowledge Check`}
                onClose={() => setViewMode('slides')}
              />
            </div>
          </div>
        ) : viewMode === 'overview' ? (
          <div className="flex-1 overflow-y-auto p-6">
            <DocumentInsightsPanel lesson={lesson} />
          </div>
        ) : slide ? (
          <div
            ref={playerContainerRef}
            className={`flex-1 flex flex-col overflow-hidden ${
              isFullscreen ? 'fixed inset-0 z-50 bg-[#FAF8F5]' : ''
            }`}
          >
            {/* Top progress + fullscreen */}
            <div className="px-6 pt-3 pb-2 shrink-0 flex items-center gap-3">
              <div className="flex-1">
                <LessonProgress
                  total={lesson.slides.length}
                  current={activeSlide}
                  isPlaying={isPlaying}
                  onSelect={goToSlide}
                />
              </div>
              <span className="text-xs font-semibold text-[#7A8294] shrink-0 tabular-nums">
                {activeSlide + 1} / {lesson.slides.length}
              </span>
              <button
                onClick={handleFullscreen}
                aria-label={isFullscreen ? 'Exit full screen' : 'Enter full screen'}
                className="shrink-0 w-7 h-7 rounded-lg bg-white border border-[#DCD6CA]
                           flex items-center justify-center text-[#5B6478] hover:text-[#1E2433] transition cursor-pointer"
              >
                <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2}
                    d="M4 8V4m0 0h4M4 4l5 5M20 8V4m0 0h-4m4 0l-5 5M4 16v4m0 0h4m-4 0l5-5M20 16v4m0 0h-4m4 0l-5-5" />
                </svg>
              </button>
            </div>

            {/* Slide Stage + Teacher Notes */}
            <div className="flex-1 overflow-y-auto px-6 pb-4">
              <div className="max-w-4xl mx-auto space-y-4">
                <SlideVisual
                  slide={slide}
                  slideIndex={activeSlide}
                  isActive={true}
                  quizCount={lesson.quiz?.length}
                  onOpenQuiz={() => setViewMode('quiz')}
                />

                {/* Professor Narration & Conceptual Breakdown Drawer */}
                <div className="bg-white border border-[#E5E0D5] rounded-2xl overflow-hidden shadow-soft-sm">
                  <details open={!isFullscreen}>
                    <summary className="cursor-pointer px-5 py-3 flex items-center gap-2 select-none text-xs font-bold text-[#5B6478] uppercase tracking-wider hover:text-[#1E2433] list-none">
                      <span>Professor Narration &amp; Teaching Notes</span>
                      <span className="ml-auto text-[#848D9F] font-normal normal-case">
                        ~{wordCount(slide.narration)} words · {slide.groundingType === 'document_with_analogy' ? 'Document + Analogy' : 'Document Grounded'}
                      </span>
                    </summary>

                    <div className="px-5 pb-5 pt-1 space-y-3 border-t border-[#F0ECE3]">
                      <p className="text-sm text-[#1E2433] leading-relaxed pt-2">
                        {(isPlaying || isPaused) && captionWord >= 0
                          ? slide.narration.trim().split(/\s+/).map((word, i) => (
                              <span
                                key={i}
                                className={
                                  i === captionWord
                                    ? 'text-indigo-700 font-semibold bg-indigo-100 rounded px-0.5'
                                    : i < captionWord
                                    ? 'text-[#848D9F]'
                                    : 'text-[#1E2433]'
                                }
                              >
                                {word}{' '}
                              </span>
                            ))
                          : slide.narration}
                      </p>

                      {(slide.keyTerms?.length > 0 || slide.analogy || slide.example) && (
                        <div className="grid sm:grid-cols-2 gap-3 pt-2">
                          {slide.keyTerms?.length > 0 && (
                            <div className="rounded-xl bg-[#FAF8F5] border border-[#EAE5DC] p-3">
                              <p className="text-[10px] font-bold uppercase tracking-wider text-indigo-600 mb-1.5">
                                Terminology Defined
                              </p>
                              <ul className="space-y-1">
                                {slide.keyTerms.map((t, idx) => (
                                  <li key={idx} className="text-xs text-[#5B6478]">
                                    <strong className="text-[#1E2433]">{t.term}:</strong> {t.simpleDefinition}
                                  </li>
                                ))}
                              </ul>
                            </div>
                          )}

                          {(slide.analogy || slide.example) && (
                            <div className="rounded-xl bg-amber-50/60 border border-amber-200/80 p-3">
                              <p className="text-[10px] font-bold uppercase tracking-wider text-amber-800 mb-1.5">
                                Intuition &amp; Example
                              </p>
                              {slide.analogy && (
                                <p className="text-xs text-amber-950 mb-1">
                                  <strong>Analogy (teaching aid):</strong> {slide.analogy}
                                </p>
                              )}
                              {slide.example && (
                                <p className="text-xs text-[#1E2433]">
                                  <strong>Example:</strong> {slide.example}
                                </p>
                              )}
                            </div>
                          )}
                        </div>
                      )}
                    </div>
                  </details>
                </div>
              </div>
            </div>

            {/* Player bar */}
            <div className="shrink-0 border-t border-[#E5E0D5] bg-white">
              <CaptionBar
                narration={slide.narration}
                captionWord={captionWord}
                status={status}
                fallbackCaption={slide.caption}
              />
              <div className="py-3 px-6 flex items-center justify-center">
                <PlayerControls
                  status={status}
                  supported={supported}
                  playbackRate={playbackRate}
                  onChangeRate={handleChangeRate}
                  onPlay={handlePlay}
                  onPause={handlePause}
                  onResume={handleResume}
                  onReplay={handleReplay}
                  onStop={handleStop}
                  onPrev={handlePrev}
                  onNext={handleNext}
                  hasPrev={activeSlide > 0}
                  hasNext={lesson && activeSlide < lesson.slides.length - 1}
                  speechError={speechError}
                />
              </div>
            </div>
          </div>
        ) : null}
      </main>
    </div>
  );
};

export default LessonPage;
