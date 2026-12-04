/**
 * useSpeech.js
 *
 * Wrapper around the browser's Web Speech API (SpeechSynthesis).
 * Supports play, pause, resume, stop, replay, adjustable playback speed,
 * and real-time word-boundary highlighting.
 */
import { useCallback, useEffect, useRef, useState } from 'react';

const synth = typeof window !== 'undefined' ? window.speechSynthesis : null;

export const useSpeech = () => {
  const supported = Boolean(synth);

  const [status, setStatus] = useState('idle'); // 'idle' | 'speaking' | 'paused' | 'error'
  const [captionWord, setCaptionWord] = useState(-1);

  const utteranceRef = useRef(null);
  const keepAliveRef = useRef(null);
  const onEndRef = useRef(null);
  const onErrorRef = useRef(null);
  const lastArgsRef = useRef(null);
  const isMountedRef = useRef(true);

  const _clearKeepAlive = () => {
    if (keepAliveRef.current) {
      clearInterval(keepAliveRef.current);
      keepAliveRef.current = null;
    }
  };

  const _cancelAll = () => {
    _clearKeepAlive();
    if (synth) synth.cancel();
    utteranceRef.current = null;
  };

  useEffect(() => {
    isMountedRef.current = true;
    return () => {
      isMountedRef.current = false;
      _cancelAll();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const speak = useCallback(
    (text, { onEnd, onError, rate = 1.0, pitch = 1, volume = 1 } = {}) => {
      if (!supported) return;

      _cancelAll();
      setCaptionWord(-1);

      if (!text?.trim()) return;

      lastArgsRef.current = { text, onEnd, onError, rate, pitch, volume };
      onEndRef.current = onEnd;
      onErrorRef.current = onError;

      const utter = new SpeechSynthesisUtterance(text);
      utter.rate = Math.max(0.5, Math.min(2.0, Number(rate) || 1.0));
      utter.pitch = pitch;
      utter.volume = volume;

      const words = text.trim().split(/\s+/);
      let charAccum = 0;
      const wordStarts = words.map((w) => {
        const pos = charAccum;
        charAccum += w.length + 1;
        return pos;
      });

      utter.onboundary = (evt) => {
        if (evt.name !== 'word' || !isMountedRef.current) return;
        let idx = -1;
        for (let i = wordStarts.length - 1; i >= 0; i--) {
          if (wordStarts[i] <= evt.charIndex) {
            idx = i;
            break;
          }
        }
        setCaptionWord(Math.max(0, idx));
      };

      utter.onstart = () => {
        if (!isMountedRef.current) return;
        setStatus('speaking');
        setCaptionWord(0);

        if (/Chrome/.test(navigator.userAgent) && !/Edg/.test(navigator.userAgent)) {
          keepAliveRef.current = setInterval(() => {
            if (synth && synth.speaking && !synth.paused) {
              synth.pause();
              synth.resume();
            }
          }, 10000);
        }
      };

      utter.onend = () => {
        if (!isMountedRef.current) return;
        _clearKeepAlive();
        setStatus('idle');
        setCaptionWord(-1);
        utteranceRef.current = null;
        onEndRef.current?.();
      };

      utter.onerror = (evt) => {
        if (!isMountedRef.current) return;
        _clearKeepAlive();
        if (evt.error === 'interrupted' || evt.error === 'canceled') {
          setStatus('idle');
          return;
        }
        console.warn('[useSpeech] onerror:', evt.error);
        setStatus('error');
        setCaptionWord(-1);
        utteranceRef.current = null;
        onErrorRef.current?.(evt.error);
      };

      utteranceRef.current = utter;
      setStatus('speaking');
      synth.speak(utter);
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [supported]
  );

  const pause = useCallback(() => {
    if (!supported || !synth.speaking || synth.paused) return;
    synth.pause();
    setStatus('paused');
  }, [supported]);

  const resume = useCallback(() => {
    if (!supported || !synth.paused) return;
    synth.resume();
    setStatus('speaking');
  }, [supported]);

  const stop = useCallback(() => {
    if (!supported) return;
    _clearKeepAlive();
    synth.cancel();
    setStatus('idle');
    setCaptionWord(-1);
    utteranceRef.current = null;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [supported]);

  const replay = useCallback(
    (overrideRate) => {
      if (!lastArgsRef.current) return;
      const args = lastArgsRef.current;
      speak(args.text, {
        ...args,
        rate: overrideRate ?? args.rate,
      });
    },
    [speak]
  );

  return { supported, status, captionWord, speak, pause, resume, stop, replay };
};
