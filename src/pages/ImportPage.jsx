import { useCallback, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { AlertTriangle, ArrowRight, CheckCircle2, Lock, Upload } from 'lucide-react';
import { FadeSlide } from '@/components/animations/MotionPrimitives';
import { parseChatAsync } from '@/engine/parser/workerRunner';
import { ImportFileSchema } from '@/engine/validation/schemas';
import { useAppStore } from '@/store/useAppStore';
import { formatDateShort, formatNumber } from '@/utils/format';

export function ImportPage() {
  const navigate = useNavigate();
  const fileInputRef = useRef(null);

  const conversation = useAppStore((s) => s.conversation);
  const setParsedImport = useAppStore((s) => s.setParsedImport);

  const [dragging, setDragging] = useState(false);
  const [parsing, setParsing] = useState(false);
  const [parseProgress, setParseProgress] = useState({ stage: '', percent: 0 });
  const [errorMsg, setErrorMsg] = useState('');

  const handleFile = useCallback(
    async (file) => {
      if (!file) return;
      setErrorMsg('');
      const validation = ImportFileSchema.safeParse({ name: file.name, size: file.size });
      if (!validation.success) {
        setErrorMsg(validation.error.issues[0]?.message || 'Please select a valid WhatsApp .txt export.');
        return;
      }

      setParsing(true);
      setParseProgress({ stage: 'Reading your .txt export', percent: 10 });

      try {
        const text = await file.text();
        // Guard against binary or UTF-16 garbled exports
        if (/\u0000/.test(text.slice(0, 1024))) {
          setErrorMsg(
            'This file appears to use an unsupported binary or UTF-16 encoding. Please re-export from WhatsApp as a plain UTF-8 .txt file.'
          );
          setParsing(false);
          return;
        }
        const replacementCount = (text.slice(0, 4000).match(/\uFFFD/g) || []).length;
        if (replacementCount > 10) {
          setErrorMsg(
            'Corrupted characters detected in this file. Verify the .txt export is intact and UTF-8 encoded.'
          );
          setParsing(false);
          return;
        }

        const parsed = await parseChatAsync(text, {
          title: file.name,
          isDemo: false,
          onProgress: (p) => setParseProgress(p),
        });

        if (parsed.messages.length === 0) {
          setErrorMsg(
            'No standard WhatsApp timestamps were found in this file. Make sure you exported using WhatsApp → Export Chat → Without Media (.txt).'
          );
          setParsing(false);
          return;
        }

        setParsedImport({ rawText: text, sourceFileName: file.name, conversation: parsed });
      } catch (err) {
        setErrorMsg(err instanceof Error ? err.message : 'Unable to parse this chat export.');
      } finally {
        setParsing(false);
      }
    },
    [setParsedImport]
  );

  const onDrop = (e) => {
    e.preventDefault();
    setDragging(false);
    const file = e.dataTransfer.files?.[0];
    if (file) handleFile(file);
  };

  return (
    <div className="mx-auto max-w-3xl px-4 py-10 sm:px-6 sm:py-14">
      <FadeSlide>
        <div className="mb-8 text-center">
          <span className="inline-flex items-center gap-1.5 rounded-full bg-pale-mint px-3.5 py-1 text-xs font-bold text-forest">
            <Lock className="h-3.5 w-3.5 text-wa-green" />
            <span>Processed 100% locally in your browser</span>
          </span>
          <h1 className="mt-4 font-display text-3xl font-bold text-ink sm:text-4xl">
            Upload your WhatsApp chat
          </h1>
          <p className="mt-2 text-sm text-ink-muted">
            Drag and drop your exported <code>.txt</code> file to preview detected participants and
            message history.
          </p>
        </div>

        {/* Large Drag & Drop Upload Zone */}
        <div
          role="button"
          tabIndex={0}
          onClick={() => fileInputRef.current?.click()}
          onKeyDown={(e) => e.key === 'Enter' && fileInputRef.current?.click()}
          onDragOver={(e) => {
            e.preventDefault();
            setDragging(true);
          }}
          onDragLeave={() => setDragging(false)}
          onDrop={onDrop}
          className={`flex flex-col items-center justify-center rounded-[28px] border-2 border-dashed px-6 py-14 text-center transition cursor-pointer ${dragging
            ? 'border-emerald bg-pale-mint'
            : 'border-line-subtle bg-surface hover:border-wa-green'
            }`}
        >
          <input
            ref={fileInputRef}
            type="file"
            accept=".txt,text/plain"
            aria-label="Upload WhatsApp chat .txt file"
            className="hidden"
            onChange={(e) => {
              const selected = e.target.files?.[0];
              e.target.value = ''; // Allow re-selecting the same file cleanly
              if (selected) handleFile(selected);
            }}
          />
          <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-pale-mint text-forest">
            <Upload className="h-6 w-6" />
          </div>
          <p className="mt-4 font-display text-lg font-bold text-ink">
            Drop your WhatsApp <code>.txt</code> export here
          </p>
          <p className="mt-1 text-xs text-ink-muted">Supports Android & iOS exports up to 50 MB</p>

          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              fileInputRef.current?.click();
            }}
            className="mt-5 rounded-full bg-forest px-6 py-2.5 text-xs font-bold text-mint transition hover:bg-deep-green"
          >
            Browse Files
          </button>
        </div>

        {/* Short Export Guide */}


        {/* Parsing Progress */}
        {parsing && (
          <div className="mt-5 rounded-2xl border border-emerald/30 bg-pale-mint p-4">
            <div className="flex items-center justify-between text-xs font-bold text-forest">
              <span>{parseProgress.stage || 'Parsing chat...'}</span>
              <span>{parseProgress.percent}%</span>
            </div>
            <div className="mt-2 h-2 w-full overflow-hidden rounded-full bg-white">
              <div
                className="h-full rounded-full bg-emerald transition-all"
                style={{ width: `${parseProgress.percent}%` }}
              />
            </div>
          </div>
        )}

        {/* Error Message */}
        {errorMsg && (
          <div className="mt-5 rounded-2xl border border-red-300 bg-red-50 p-4 text-xs text-red-900">
            <div className="flex items-center gap-2 font-bold">
              <AlertTriangle className="h-4 w-4 shrink-0" />
              <span>Could not read file</span>
            </div>
            <p className="mt-1">{errorMsg}</p>
          </div>
        )}

        {/* Compact Preview After Successful Parse */}
        {conversation && conversation.messages.length > 0 && (
          <div className="mt-6 rounded-3xl border border-wa-green/30 bg-surface p-6 shadow-soft">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-line-subtle pb-4">
              <div>
                <div className="inline-flex items-center gap-1.5 text-xs font-bold text-wa-green">
                  <CheckCircle2 className="h-4 w-4" />
                  <span>Chat parsed cleanly</span>
                </div>
                <h2 className="mt-1 font-display text-xl font-bold text-ink">
                  {conversation.title}
                </h2>
              </div>
              <span className="rounded-full bg-pale-mint px-3 py-1 text-xs font-bold text-forest">
                {conversation.participants.length} participants
              </span>
            </div>

            {conversation.diagnostics?.warnings?.length > 0 && (
              <div className="mt-4 rounded-xl border border-amber-200 bg-amber-50 px-3.5 py-2.5 text-xs text-amber-900">
                {conversation.diagnostics.warnings.map((w, idx) => (
                  <p key={idx}>• {w}</p>
                ))}
              </div>
            )}

            <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-3">
              <div className="rounded-2xl bg-soft-bg p-3.5">
                <div className="text-[11px] text-ink-muted">Total Messages</div>
                <div className="mt-0.5 font-display text-lg font-bold text-ink">
                  {formatNumber(conversation.diagnostics.parsedMessages)}
                </div>
              </div>
              <div className="rounded-2xl bg-soft-bg p-3.5">
                <div className="text-[11px] text-ink-muted">Active Days</div>
                <div className="mt-0.5 font-display text-lg font-bold text-ink">
                  {formatNumber(conversation.activeDays)}
                </div>
              </div>
              <div className="col-span-2 rounded-2xl bg-soft-bg p-3.5 sm:col-span-1">
                <div className="text-[11px] text-ink-muted">Date Range</div>
                <div className="mt-0.5 text-xs font-bold text-ink">
                  {formatDateShort(conversation.firstMessageAt)} –{' '}
                  {formatDateShort(conversation.lastMessageAt)}
                </div>
              </div>
            </div>

            <div className="mt-4">
              <div className="text-[11px] font-bold uppercase tracking-wider text-ink-muted">
                Detected Participants
              </div>
              <div className="mt-2 flex flex-wrap gap-2">
                {conversation.participants.map((p) => (
                  <span
                    key={p.id}
                    className="inline-flex items-center gap-1.5 rounded-full border border-line-subtle bg-soft-bg px-3 py-1 text-xs font-semibold text-ink"
                  >
                    <span>{p.displayName}</span>
                    <span className="text-[11px] text-ink-muted">
                      ({formatNumber(p.messageCount)})
                    </span>
                  </span>
                ))}
              </div>
            </div>

            <div className="mt-6 flex justify-end">
              <button
                type="button"
                onClick={() => navigate('/choose-type')}
                className="inline-flex items-center gap-2 rounded-full bg-forest px-6 py-3 text-sm font-bold text-mint transition hover:bg-deep-green"
              >
                <span>Choose Conversation Type</span>
                <ArrowRight className="h-4 w-4" />
              </button>
            </div>
          </div>
        )}
      </FadeSlide>
    </div>
  );
}
