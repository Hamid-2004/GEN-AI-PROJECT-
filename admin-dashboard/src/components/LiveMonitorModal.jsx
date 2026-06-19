import { useEffect } from 'react';
import { MonitorSmartphone, ScanFace, X } from 'lucide-react';

/**
 * Full-screen live monitor — reads frames by studentId so the preview
 * keeps updating (fixes frozen image when enlarging).
 */
export default function LiveMonitorModal({ student, screenFrame, webcamFrame, onClose }) {
  useEffect(() => {
    const onKey = (e) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    document.body.style.overflow = 'hidden';
    return () => {
      window.removeEventListener('keydown', onKey);
      document.body.style.overflow = '';
    };
  }, [onClose]);

  if (!student) return null;

  const screenSrc = screenFrame?.image;
  const webcamSrc = webcamFrame?.image;
  const screenTs = screenFrame?.timestamp || 0;
  const webcamTs = webcamFrame?.timestamp || 0;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/85 p-4 backdrop-blur"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label={`Live monitor for ${student.name}`}
    >
      <div
        className="flex max-h-[95vh] w-full max-w-6xl flex-col overflow-hidden rounded-2xl border border-white/10 bg-ink-850 shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex shrink-0 items-center justify-between border-b border-white/10 px-4 py-3">
          <div>
            <p className="font-semibold text-white">{student.name}</p>
            <p className="font-mono text-xs text-slate-400">{student.studentId}</p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="btn-ghost inline-flex items-center gap-1 px-3 py-1.5 text-sm"
          >
            <X size={16} /> Close
          </button>
        </div>

        <div className="relative min-h-0 flex-1 bg-black">
          {screenSrc ? (
            <img
              key={`screen-${screenTs}`}
              src={screenSrc}
              alt={`${student.name} screen`}
              className="max-h-[calc(95vh-8rem)] w-full object-contain"
            />
          ) : (
            <div className="flex aspect-video w-full flex-col items-center justify-center gap-2 text-slate-500">
              <MonitorSmartphone size={40} />
              <span className="text-sm">Waiting for screen stream…</span>
            </div>
          )}

          <div className="absolute bottom-4 right-4 w-48 overflow-hidden rounded-xl border-2 border-white/20 bg-black shadow-lg sm:w-56">
            <div className="flex items-center gap-1.5 bg-black/70 px-2 py-1 text-[10px] font-semibold uppercase tracking-wide text-white">
              <ScanFace size={12} className="text-emerald-400" />
              Webcam
            </div>
            {webcamSrc ? (
              <img
                key={`webcam-${webcamTs}`}
                src={webcamSrc}
                alt={`${student.name} webcam`}
                className="aspect-[4/3] w-full object-cover"
              />
            ) : (
              <div className="flex aspect-[4/3] w-full items-center justify-center bg-ink-800 text-xs text-slate-500">
                No camera feed
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
