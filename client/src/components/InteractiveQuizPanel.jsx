/**
 * InteractiveQuizPanel.jsx
 *
 * Interactive 5–10 question knowledge-check quiz with instant feedback,
 * grounded explanations, source page references, and score summary.
 */

import { useState } from 'react';

const DIFFICULTY_STYLES = {
  easy: 'bg-teal-50 text-teal-800 border-teal-200',
  medium: 'bg-indigo-50 text-indigo-800 border-indigo-200',
  challenge: 'bg-amber-50 text-amber-800 border-amber-200',
};

const InteractiveQuizPanel = ({ quiz = [], title = 'Knowledge Check', onClose }) => {
  const [answers, setAnswers] = useState({});
  const [revealed, setRevealed] = useState({});

  if (!Array.isArray(quiz) || quiz.length === 0) return null;

  const answeredCount = Object.keys(answers).length;
  const correctCount = quiz.reduce(
    (sum, q, idx) => (answers[idx] === q.correctIndex ? sum + 1 : sum),
    0
  );

  const selectOption = (qIdx, optIdx) => {
    setAnswers((prev) => ({ ...prev, [qIdx]: optIdx }));
    setRevealed((prev) => ({ ...prev, [qIdx]: true }));
  };

  const resetQuiz = () => {
    setAnswers({});
    setRevealed({});
  };

  return (
    <div className="bg-white border border-[#E5E0D5] rounded-2xl shadow-soft-lg overflow-hidden">
      {/* Header */}
      <div className="px-6 py-4 bg-[#FAF8F5] border-b border-[#E5E0D5] flex items-center justify-between gap-4">
        <div>
          <p className="text-[11px] font-bold uppercase tracking-wider text-indigo-600">
            Interactive Assessment · {quiz.length} Questions
          </p>
          <h3 className="text-lg font-bold text-[#1E2433]">{title}</h3>
        </div>

        <div className="flex items-center gap-3">
          <div className="text-xs font-semibold px-3 py-1.5 rounded-full bg-indigo-50 text-indigo-700 border border-indigo-200">
            Score: {correctCount} / {quiz.length}
            {answeredCount > 0 && ` (${Math.round((correctCount / quiz.length) * 100)}%)`}
          </div>
          <button
            type="button"
            onClick={resetQuiz}
            className="text-xs font-semibold px-3 py-1.5 rounded-lg border border-[#DCD6CA] text-[#5B6478] hover:bg-[#F4F1EA] transition cursor-pointer"
          >
            Reset
          </button>
          {typeof onClose === 'function' && (
            <button
              type="button"
              onClick={onClose}
              className="text-xs font-semibold px-3 py-1.5 rounded-lg bg-[#1E2433] text-white hover:bg-[#2E364D] transition cursor-pointer"
            >
              Back to Slides
            </button>
          )}
        </div>
      </div>

      {/* Question list */}
      <div className="p-6 space-y-6 max-h-[65vh] overflow-y-auto">
        {quiz.map((q, qIdx) => {
          const picked = answers[qIdx];
          const isRevealed = Boolean(revealed[qIdx]);
          const isCorrect = picked === q.correctIndex;

          return (
            <div
              key={q.id || qIdx}
              className="rounded-2xl border border-[#E8E3D9] bg-[#FCFBF8] p-5"
            >
              <div className="flex items-center justify-between gap-3 mb-2">
                <span className="text-xs font-bold text-indigo-600">
                  Question {qIdx + 1} of {quiz.length}
                </span>
                <div className="flex items-center gap-2">
                  {q.difficulty && (
                    <span
                      className={`text-[10px] font-bold uppercase px-2 py-0.5 rounded-full border ${
                        DIFFICULTY_STYLES[q.difficulty] || DIFFICULTY_STYLES.medium
                      }`}
                    >
                      {q.difficulty}
                    </span>
                  )}
                  {q.sourcePages?.length > 0 && (
                    <span className="text-[10px] text-[#7A8294] font-medium">
                      Source: p. {q.sourcePages.join(', ')}
                    </span>
                  )}
                </div>
              </div>

              <p className="text-sm md:text-base font-semibold text-[#1E2433] mb-3.5 leading-snug">
                {q.question}
              </p>

              <div className="grid sm:grid-cols-2 gap-2.5">
                {q.options.map((opt, optIdx) => {
                  const isPicked = picked === optIdx;
                  const isRightOption = q.correctIndex === optIdx;

                  let btnClass =
                    'bg-white border-[#E2DDD3] text-[#1E2433] hover:border-indigo-300 hover:bg-indigo-50/40';
                  if (isRevealed) {
                    if (isRightOption) {
                      btnClass = 'bg-teal-50 border-teal-400 text-teal-950 font-semibold';
                    } else if (isPicked && !isRightOption) {
                      btnClass = 'bg-rose-50 border-rose-300 text-rose-900';
                    } else {
                      btnClass = 'bg-white/60 border-[#EBE6DC] text-[#848D9F]';
                    }
                  }

                  return (
                    <button
                      key={optIdx}
                      type="button"
                      onClick={() => selectOption(qIdx, optIdx)}
                      className={`text-left px-3.5 py-2.5 rounded-xl border text-xs md:text-sm transition flex items-start gap-2.5 cursor-pointer ${btnClass}`}
                    >
                      <span className="font-bold shrink-0">
                        {String.fromCharCode(65 + optIdx)}.
                      </span>
                      <span className="leading-snug">{opt}</span>
                    </button>
                  );
                })}
              </div>

              {isRevealed && (
                <div
                  className={`mt-3.5 rounded-xl px-4 py-3 text-xs leading-relaxed border ${
                    isCorrect
                      ? 'bg-teal-50/70 border-teal-200 text-teal-950'
                      : 'bg-amber-50/80 border-amber-200 text-amber-950'
                  }`}
                >
                  <span className="font-bold mr-1.5">
                    {isCorrect ? 'Correct!' : `Not quite — Answer: ${String.fromCharCode(65 + q.correctIndex)}.`}
                  </span>
                  {q.explanation}
                </div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
};

export default InteractiveQuizPanel;
