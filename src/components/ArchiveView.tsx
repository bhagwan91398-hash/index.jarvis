import { Archive, Download, FolderOpen, Trash2 } from 'lucide-react';
import type { MissionArchiveRecord } from '../types/jarvis';

interface ArchiveViewProps {
  records: MissionArchiveRecord[];
  onRestore: (record: MissionArchiveRecord) => void;
  onExportOne: (record: MissionArchiveRecord) => void;
  onExportAll: () => void;
  onDelete: (id: string) => void;
}

export default function ArchiveView({
  records,
  onRestore,
  onExportOne,
  onExportAll,
  onDelete,
}: ArchiveViewProps) {
  return (
    <section className="flex-1 hud-panel hud-brackets p-4 sm:p-5 flex flex-col gap-4 min-h-[420px] lg:max-h-[calc(100vh-176px)]">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#00F0FF]/20 pb-3">
        <div className="flex items-center gap-2">
          <Archive className="w-4 h-4 text-[#00F0FF]" />
          <h2 className="font-hud text-sm tracking-[0.14em] text-[#E6FAFF]">
            Mission Archive · {records.length} Saved
          </h2>
        </div>

        <button
          type="button"
          disabled={records.length === 0}
          onClick={onExportAll}
          className="inline-flex items-center gap-1.5 px-4 py-2 border border-[#FFB800]/50 hover:border-[#FFB800] disabled:opacity-35 bg-[#FFB800]/10 text-[#FFB800] font-mono-hud text-xs transition-colors cursor-pointer disabled:cursor-not-allowed whitespace-nowrap shrink-0"
        >
          <Download className="w-3.5 h-3.5" />
          Export All Reports
        </button>
      </div>

      {records.length === 0 ? (
        <div className="flex-1 flex flex-col items-center justify-center text-center p-8 space-y-2">
          <div className="font-hud text-sm tracking-wider text-[#00F0FF]">
            Archive Empty
          </div>
          <p className="text-sm text-[#8FD4E6] max-w-md leading-relaxed">
            Save any Strategist battle plan, Wingman pitch session, Visual Scanner rating, Sandbox progress, or Maps scan to view, restore, or export reports here.
          </p>
        </div>
      ) : (
        <div className="flex-1 overflow-y-auto hud-scroll grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-3 content-start">
          {records.map((rec) => (
            <div
              key={rec.id}
              className="border border-[#00F0FF]/25 bg-[#040B14] p-3.5 flex flex-col justify-between gap-3"
            >
              <div className="space-y-1.5">
                <div className="flex items-center justify-between gap-2 font-mono-hud text-[11px] text-[#8FD4E6]">
                  <span className="uppercase text-[#00F0FF]">{rec.protocol}</span>
                  <span>{rec.savedAt}</span>
                </div>
                <div className="text-sm font-semibold text-[#E6FAFF] truncate" title={rec.title}>
                  {rec.title}
                </div>
                <p className="text-xs text-[#9CDCEB] line-clamp-2 leading-relaxed">
                  {rec.summary}
                </p>
              </div>

              <div className="flex items-center justify-between gap-2 pt-2 border-t border-[#00F0FF]/15">
                <button
                  type="button"
                  onClick={() => onRestore(rec)}
                  className="inline-flex items-center gap-1.5 px-2.5 py-1 border border-[#00F0FF]/35 hover:border-[#00F0FF] text-xs font-mono-hud text-[#00F0FF] cursor-pointer whitespace-nowrap"
                >
                  <FolderOpen className="w-3.5 h-3.5" />
                  Open
                </button>

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => onExportOne(rec)}
                    className="inline-flex items-center gap-1 px-2.5 py-1 border border-[#FFB800]/35 hover:border-[#FFB800] text-xs font-mono-hud text-[#FFB800] cursor-pointer whitespace-nowrap"
                  >
                    <Download className="w-3.5 h-3.5" />
                    Export
                  </button>
                  <button
                    type="button"
                    onClick={() => onDelete(rec.id)}
                    className="p-1.5 text-[#8FD4E6]/70 hover:text-[#FF6B81] cursor-pointer"
                    title="Delete record"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
    </section>
  );
}
