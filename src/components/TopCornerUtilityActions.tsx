import React, { useState } from 'react';
import { BookText, Download } from 'lucide-react';
import { AppDownloadModal } from './AppDownloadModal';
import { TutorialGuideModal } from './TutorialGuideModal';
import { recordTutorialOpen } from '../lib/studioAnalytics';

interface TopCornerUtilityActionsProps {
  compact?: boolean;
  onTutorialDownloaded?: () => void;
}

export const TopCornerUtilityActions: React.FC<TopCornerUtilityActionsProps> = ({
  compact = false,
  onTutorialDownloaded,
}) => {
  const [tutorialOpen, setTutorialOpen] = useState(false);
  const [downloadOpen, setDownloadOpen] = useState(false);

  return (
    <>
      <div className="inline-flex items-center gap-1.5 shrink-0">
        <button
          type="button"
          onClick={() => {
            recordTutorialOpen('Tutorial Box');
            setTutorialOpen(true);
          }}
          className={`inline-flex items-center gap-1.5 rounded-lg border border-white/[0.12] bg-[#0d161f] hover:bg-[#152230] hover:border-[#00e5ff]/55 text-slate-100 font-semibold transition-colors whitespace-nowrap shrink-0 ${
            compact ? 'px-2.5 py-1.5 text-xs' : 'px-3 py-2 text-xs'
          }`}
          title="Open Complete Tutorial Box (All Offline & Online Routes + .txt Download)"
          aria-label="Open Complete Tutorial Box"
        >
          <BookText className="w-3.5 h-3.5 text-[#00e5ff] shrink-0" />
          <span className={compact ? 'hidden sm:inline' : ''}>Tutorial</span>
        </button>

        <button
          type="button"
          onClick={() => setDownloadOpen(true)}
          className={`inline-flex items-center gap-1.5 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-bold transition-colors whitespace-nowrap shrink-0 ${
            compact ? 'px-2.5 py-1.5 text-xs' : 'px-3 py-2 text-xs'
          }`}
          title="Download Desktop / Offline App (.EXE Launcher & PWA Install)"
          aria-label="Download App"
        >
          <Download className="w-3.5 h-3.5 shrink-0" />
          <span className={compact ? 'hidden sm:inline' : ''}>Download App</span>
        </button>
      </div>

      <TutorialGuideModal
        open={tutorialOpen}
        onClose={() => setTutorialOpen(false)}
        onDownloaded={onTutorialDownloaded}
      />
      <AppDownloadModal open={downloadOpen} onClose={() => setDownloadOpen(false)} />
    </>
  );
};
