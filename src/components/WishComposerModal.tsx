import React, { useCallback, useEffect, useRef, useState } from 'react';
import { CompressedImage, MOOD_COLORS, MoodKey, PendingWish } from '../types/vessel';
import { compressImageFile } from '../utils/imageCompression';

const MAX_RECORD_SECS = 180; // 3 minutes max

interface WishComposerModalProps {
  isOpen: boolean;
  resetSignal: number;
  onClose: () => void;
  onSubmitDraft: (draft: PendingWish) => void;
  onNotify: (msg: string, icon?: string) => void;
}

export const WishComposerModal: React.FC<WishComposerModalProps> = ({
  isOpen,
  resetSignal,
  onClose,
  onSubmitDraft,
  onNotify,
}) => {
  const [senderName, setSenderName] = useState('');
  const [selectedMood, setSelectedMood] = useState<MoodKey>('slate');
  const [wishText, setWishText] = useState('');
  const [honeypot, setHoneypot] = useState('');
  const [compressedImages, setCompressedImages] = useState<CompressedImage[]>([]);
  const [isDragging, setIsDragging] = useState(false);

  // Voice recording state
  const [isRecording, setIsRecording] = useState(false);
  const [recordedAudioDataUrl, setRecordedAudioDataUrl] = useState<string | null>(null);
  const [recordedDurationStr, setRecordedDurationStr] = useState('0:00');
  const [recordCountdown, setRecordCountdown] = useState('03:00 left');
  const [recordStatus, setRecordStatus] = useState('Tap mic to record');
  const [micError, setMicError] = useState(false);

  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const wfCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const audioCtxRef = useRef<AudioContext | null>(null);
  const analyserRef = useRef<AnalyserNode | null>(null);
  const waveformRafRef = useRef<number | null>(null);
  const timerRef = useRef<number | null>(null);
  const audioChunksRef = useRef<Blob[]>([]);
  const recordStartTimeRef = useRef(0);
  const isRecordingRef = useRef(false);

  const drawIdleWaveform = useCallback(() => {
    const canvas = wfCanvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    const w = (canvas.width = canvas.offsetWidth || 220);
    const h = (canvas.height = canvas.offsetHeight || 32);
    ctx.clearRect(0, 0, w, h);
    ctx.strokeStyle = '#C8C2BA';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(0, h / 2);
    ctx.lineTo(w, h / 2);
    ctx.stroke();
  }, []);

  const stopRecordingCleanup = useCallback(() => {
    isRecordingRef.current = false;
    setIsRecording(false);
    if (timerRef.current !== null) {
      window.clearInterval(timerRef.current);
      timerRef.current = null;
    }
    if (waveformRafRef.current !== null) {
      window.cancelAnimationFrame(waveformRafRef.current);
      waveformRafRef.current = null;
    }
    if (audioCtxRef.current) {
      audioCtxRef.current.close().catch(() => {});
      audioCtxRef.current = null;
    }
    analyserRef.current = null;
    drawIdleWaveform();
  }, [drawIdleWaveform]);

  // Draw idle waveform when modal opens
  useEffect(() => {
    if (isOpen) {
      const t = window.setTimeout(drawIdleWaveform, 50);
      return () => window.clearTimeout(t);
    }
    if (isRecordingRef.current && mediaRecorderRef.current && mediaRecorderRef.current.state === 'recording') {
      mediaRecorderRef.current.stop();
    }
    return undefined;
  }, [isOpen, drawIdleWaveform]);

  // Cleanup on unmount
  useEffect(() => {
    return () => {
      if (mediaRecorderRef.current && mediaRecorderRef.current.state === 'recording') {
        mediaRecorderRef.current.stop();
      }
      stopRecordingCleanup();
    };
  }, [stopRecordingCleanup]);

  // Reset form after wish is finalized
  useEffect(() => {
    if (resetSignal === 0) return;
    setSenderName('');
    setSelectedMood('slate');
    setWishText('');
    setHoneypot('');
    setCompressedImages([]);
    setRecordedAudioDataUrl(null);
    setRecordedDurationStr('0:00');
    setRecordCountdown('03:00 left');
    setRecordStatus('Tap mic to record');
    setMicError(false);
    drawIdleWaveform();
  }, [resetSignal, drawIdleWaveform]);

  if (!isOpen) return null;

  const drawLiveWaveform = () => {
    const canvas = wfCanvasRef.current;
    const analyser = analyserRef.current;
    if (!isRecordingRef.current || !canvas || !analyser) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const w = (canvas.width = canvas.offsetWidth || 220);
    const h = (canvas.height = canvas.offsetHeight || 32);
    const bufferLength = analyser.frequencyBinCount;
    const dataArray = new Uint8Array(bufferLength);
    analyser.getByteTimeDomainData(dataArray);

    ctx.clearRect(0, 0, w, h);
    ctx.lineWidth = 2;
    ctx.strokeStyle = '#BE123C';
    ctx.beginPath();
    const sliceWidth = w / bufferLength;
    let x = 0;
    for (let i = 0; i < bufferLength; i++) {
      const v = dataArray[i] / 128.0;
      const y = (v * h) / 2;
      if (i === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
      x += sliceWidth;
    }
    ctx.lineTo(w, h / 2);
    ctx.stroke();

    waveformRafRef.current = window.requestAnimationFrame(drawLiveWaveform);
  };

  const handleToggleRecord = async () => {
    setMicError(false);
    if (isRecording && mediaRecorderRef.current) {
      if (mediaRecorderRef.current.state === 'recording') {
        mediaRecorderRef.current.stop();
      }
      return;
    }
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
      setMicError(true);
      return;
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      audioChunksRef.current = [];
      const recorder = new MediaRecorder(stream);
      mediaRecorderRef.current = recorder;

      const AudioContextCtor =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      const audioCtx = new AudioContextCtor();
      audioCtxRef.current = audioCtx;
      const source = audioCtx.createMediaStreamSource(stream);
      const analyser = audioCtx.createAnalyser();
      analyser.fftSize = 256;
      source.connect(analyser);
      analyserRef.current = analyser;

      recorder.ondataavailable = (e) => {
        if (e.data.size > 0) audioChunksRef.current.push(e.data);
      };

      recorder.onstop = () => {
        stream.getTracks().forEach((t) => t.stop());
        const blob = new Blob(audioChunksRef.current, { type: recorder.mimeType || 'audio/webm' });
        const reader = new FileReader();
        reader.onloadend = () => {
          setRecordedAudioDataUrl(typeof reader.result === 'string' ? reader.result : null);
          setRecordStatus('Voice note ready');
        };
        reader.readAsDataURL(blob);
        stopRecordingCleanup();
      };

      recorder.start();
      isRecordingRef.current = true;
      setIsRecording(true);
      recordStartTimeRef.current = Date.now();
      setRecordStatus('Recording... tap to stop');
      drawLiveWaveform();

      timerRef.current = window.setInterval(() => {
        const elapsed = Math.floor((Date.now() - recordStartTimeRef.current) / 1000);
        const remaining = Math.max(0, MAX_RECORD_SECS - elapsed);
        const rm = String(Math.floor(remaining / 60)).padStart(2, '0');
        const rs = String(remaining % 60).padStart(2, '0');
        setRecordCountdown(`${rm}:${rs} left`);
        const em = Math.floor(elapsed / 60);
        const es = String(elapsed % 60).padStart(2, '0');
        setRecordedDurationStr(`${em}:${es}`);
        if (remaining <= 0 && recorder.state === 'recording') {
          recorder.stop();
        }
      }, 250);
    } catch {
      setMicError(true);
      stopRecordingCleanup();
    }
  };

  const handleDiscardAudio = () => {
    setRecordedAudioDataUrl(null);
    setRecordedDurationStr('0:00');
    setRecordCountdown('03:00 left');
    setRecordStatus('Tap mic to record');
    drawIdleWaveform();
  };

  const handleSelectedFiles = async (fileList: FileList | null) => {
    if (!fileList) return;
    const files = Array.from(fileList).filter((f) => f.type.startsWith('image/'));
    const remaining = 3 - compressedImages.length;
    if (remaining <= 0) {
      onNotify('Maximum 3 photos per wish', '📷');
      return;
    }
    const next: CompressedImage[] = [];
    for (const file of files.slice(0, remaining)) {
      try {
        const res = await compressImageFile(file);
        next.push(res);
      } catch {
        onNotify('Could not process one of the photos', '⚠️');
      }
    }
    if (next.length > 0) {
      setCompressedImages((prev) => [...prev, ...next].slice(0, 3));
    }
  };

  const handleClose = () => {
    if (isRecordingRef.current && mediaRecorderRef.current && mediaRecorderRef.current.state === 'recording') {
      mediaRecorderRef.current.stop();
    }
    onClose();
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (honeypot.trim() !== '') {
      handleClose();
      return;
    }
    const name = senderName.trim() || 'Anonymous';
    const message = wishText.trim();
    if (!message && compressedImages.length === 0 && !recordedAudioDataUrl) {
      onNotify('Add a message, photo, or voice note', '💧');
      return;
    }
    const today = new Date().toLocaleDateString('en-US', {
      month: 'short',
      day: 'numeric',
      year: 'numeric',
    });

    onSubmitDraft({
      id: `w_${Date.now()}`,
      name,
      date: today,
      mood: selectedMood,
      message:
        message ||
        (recordedAudioDataUrl
          ? 'Sent a voice note for 2027.'
          : 'Shared a polaroid memory for 2027.'),
      images: compressedImages.map((img) => ({ dataUrl: img.dataUrl })),
      audioUrl: recordedAudioDataUrl,
      hasMockVoice: false,
      voiceDuration: recordedDurationStr || '0:05',
    });
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 modal-backdrop"
      onClick={(e) => {
        if (e.target === e.currentTarget) handleClose();
      }}
    >
      <div className="w-full max-w-lg max-h-[92vh] overflow-y-auto no-scrollbar rounded-[28px] bg-[#FAF7F2] border border-white shadow-2xl p-6 sm:p-8 relative">
        <button
          type="button"
          onClick={handleClose}
          className="absolute top-5 right-5 h-9 w-9 rounded-full bg-stone-200/80 hover:bg-stone-300/80 flex items-center justify-center text-stone-700 transition cursor-pointer"
          aria-label="Close composer"
        >
          <svg className="w-4 h-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
            <path strokeLinecap="round" strokeLinejoin="round" d="M6 18L18 6M6 6l12 12" />
          </svg>
        </button>

        <div className="mb-5">
          <span className="text-[11px] uppercase tracking-[0.2em] text-stone-500 font-medium">
            No sign-up needed
          </span>
          <h2 className="font-serif text-3xl sm:text-4xl text-stone-900 mt-1">Drop a Wish</h2>
        </div>

        <form onSubmit={handleSubmit} className="space-y-5">
          {/* Anti-spam honeypot field */}
          <input
            type="text"
            name="website_url"
            value={honeypot}
            onChange={(e) => setHoneypot(e.target.value)}
            tabIndex={-1}
            autoComplete="off"
            className="hidden"
            aria-hidden="true"
          />

          {/* Sender Name + Mood Color Dot */}
          <div className="grid grid-cols-1 sm:grid-cols-5 gap-3 items-end">
            <div className="sm:col-span-3">
              <label htmlFor="senderName" className="block text-xs font-medium text-stone-600 mb-1.5">
                Your Name <span className="text-stone-400">(optional)</span>
              </label>
              <input
                id="senderName"
                type="text"
                value={senderName}
                onChange={(e) => setSenderName(e.target.value)}
                placeholder="Anonymous"
                className="w-full rounded-2xl bg-white border border-stone-200 px-4 py-2.5 text-sm text-stone-900 placeholder:text-stone-400 focus:outline-none focus:ring-2 focus:ring-stone-800/15 focus:border-stone-400 transition"
              />
            </div>

            <div className="sm:col-span-2">
              <span className="block text-xs font-medium text-stone-600 mb-1.5">Mood Dot</span>
              <div className="flex items-center gap-2 bg-white border border-stone-200 rounded-2xl px-3 py-2 justify-between">
                {(Object.keys(MOOD_COLORS) as MoodKey[]).map((key) => {
                  const active = selectedMood === key;
                  return (
                    <button
                      key={key}
                      type="button"
                      onClick={() => setSelectedMood(key)}
                      title={MOOD_COLORS[key].label}
                      style={{ backgroundColor: MOOD_COLORS[key].hex }}
                      className={`h-6 w-6 rounded-full cursor-pointer transition ${
                        active ? 'ring-2 ring-stone-900 ring-offset-1' : 'opacity-65 hover:opacity-100'
                      }`}
                    />
                  );
                })}
              </div>
            </div>
          </div>

          {/* Unlimited Message Textarea */}
          <div>
            <div className="flex items-center justify-between mb-1.5">
              <label htmlFor="wishText" className="text-xs font-medium text-stone-600">
                Your Message
              </label>
              <span className="text-[11px] text-stone-400">
                {wishText.length > 0 ? `${wishText.length} chars • No limit` : 'No character limit'}
              </span>
            </div>
            <textarea
              id="wishText"
              rows={4}
              value={wishText}
              onChange={(e) => setWishText(e.target.value)}
              placeholder="Write as little or as much as you want—a quick wish or a full letter for 2027..."
              className="w-full rounded-2xl bg-white border border-stone-200 px-4 py-3 text-sm text-stone-900 placeholder:text-stone-400 focus:outline-none focus:ring-2 focus:ring-stone-800/15 focus:border-stone-400 transition resize-y"
            />
          </div>

          {/* Multiple Photos (up to 3) with Client-Side Compression */}
          <div>
            <div className="flex items-center justify-between mb-1.5">
              <label className="text-xs font-medium text-stone-600">
                Polaroid Photos <span className="text-stone-400">(up to 3, auto-compressed)</span>
              </label>
              <span className="text-[11px] text-stone-400">{compressedImages.length}/3</span>
            </div>

            <div
              onClick={() => fileInputRef.current?.click()}
              onDragOver={(e) => {
                e.preventDefault();
                setIsDragging(true);
              }}
              onDragLeave={() => setIsDragging(false)}
              onDrop={(e) => {
                e.preventDefault();
                setIsDragging(false);
                void handleSelectedFiles(e.dataTransfer.files);
              }}
              className={`rounded-2xl border border-dashed ${
                isDragging ? 'border-stone-500 bg-white' : 'border-stone-300 bg-white/70 hover:bg-white'
              } p-3.5 text-center transition cursor-pointer`}
            >
              <input
                ref={fileInputRef}
                type="file"
                accept="image/*"
                multiple
                className="hidden"
                onChange={(e) => {
                  void handleSelectedFiles(e.target.files);
                  e.target.value = '';
                }}
              />
              <div className="flex items-center justify-center gap-2 text-xs text-stone-600 py-1">
                <svg className="w-4 h-4 text-stone-400" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8">
                  <rect x="3" y="3" width="18" height="18" rx="2" />
                  <circle cx="8.5" cy="8.5" r="1.5" />
                  <path d="M21 15l-5-5L5 21" />
                </svg>
                <span>Tap to add photos (auto-resized to ~1200px WebP/JPEG)</span>
              </div>
            </div>

            {compressedImages.length > 0 && (
              <div className="grid grid-cols-3 gap-2.5 mt-3">
                {compressedImages.map((img, i) => (
                  <div key={`preview-${i}`} className="polaroid relative !p-1.5 !pb-3">
                    <img src={img.dataUrl} className="w-full h-20 object-cover rounded-lg" alt="Preview" />
                    <span className="block text-[9px] font-mono text-emerald-700 text-center mt-1.5 truncate">
                      {img.originalKB}KB→{img.compressedKB}KB
                    </span>
                    <button
                      type="button"
                      onClick={() => setCompressedImages((prev) => prev.filter((_, idx) => idx !== i))}
                      className="absolute -top-1.5 -right-1.5 h-5 w-5 rounded-full bg-stone-900 text-white text-[11px] flex items-center justify-center shadow cursor-pointer"
                      aria-label="Remove photo"
                    >
                      ×
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Voice Note Recorder */}
          <div>
            <div className="flex items-center justify-between mb-1.5">
              <label className="text-xs font-medium text-stone-600">
                Voice Note <span className="text-stone-400">(optional, 3:00 max)</span>
              </label>
              <span className="text-[11px] font-mono text-stone-400">{recordCountdown}</span>
            </div>

            <div className="rounded-2xl bg-white border border-stone-200 p-4">
              <div className="flex items-center gap-3">
                <button
                  type="button"
                  onClick={handleToggleRecord}
                  className="h-11 w-11 rounded-full bg-stone-900 hover:bg-stone-800 text-white flex items-center justify-center shadow-sm transition cursor-pointer flex-shrink-0"
                  title="Record voice note"
                >
                  {isRecording ? (
                    <span className="h-3.5 w-3.5 rounded-sm bg-rose-400" />
                  ) : (
                    <svg className="w-4 h-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                      <path strokeLinecap="round" strokeLinejoin="round" d="M12 1a3 3 0 00-3 3v8a3 3 0 006 0V4a3 3 0 00-3-3z" />
                      <path strokeLinecap="round" strokeLinejoin="round" d="M19 10v2a7 7 0 01-14 0v-2M12 19v4M8 23h8" />
                    </svg>
                  )}
                </button>

                <div className="flex-1 min-w-0">
                  <p className="text-xs font-medium text-stone-800 mb-1">{recordStatus}</p>
                  <canvas ref={wfCanvasRef} className="w-full h-8 rounded-lg bg-stone-100/90 block" />
                </div>
              </div>

              {recordedAudioDataUrl && (
                <div className="mt-3 pt-3 border-t border-stone-100 flex items-center gap-3">
                  <audio src={recordedAudioDataUrl} controls className="w-full h-9" />
                  <button
                    type="button"
                    onClick={handleDiscardAudio}
                    className="text-[11px] font-medium text-rose-600 hover:text-rose-700 whitespace-nowrap cursor-pointer"
                  >
                    Re-record
                  </button>
                </div>
              )}

              {micError && (
                <p className="mt-2.5 text-[11px] text-amber-800 bg-amber-50 border border-amber-200 rounded-xl px-3 py-2">
                  Microphone access is unavailable in this browser frame. You can still attach photos and write an unlimited message!
                </p>
              )}
            </div>
          </div>

          <button
            type="submit"
            className="w-full rounded-full bg-stone-900 hover:bg-stone-800 text-stone-50 py-3.5 text-sm font-medium shadow-lg shadow-stone-900/15 transition cursor-pointer"
          >
            Drop Wish
          </button>
        </form>
      </div>
    </div>
  );
};
