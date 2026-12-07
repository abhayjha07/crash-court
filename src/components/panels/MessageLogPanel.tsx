import { useMemo, useState } from 'react';
import { BookmarkCheck, BookmarkPlus, Search, ShieldAlert, ShieldCheck } from 'lucide-react';
import type { ClueDefinition, MavlinkMessage } from '../../domain/types';
import { ClueStrip } from '../ClueStrip';

interface MessageLogPanelProps {
  messages: readonly MavlinkMessage[];
  currentTimeSec: number;
  clues: readonly ClueDefinition[];
  pinnedClueIds: ReadonlySet<string>;
  onTogglePin: (clueId: string) => void;
  onJumpToTime: (t: number) => void;
}

export function MessageLogPanel({
  messages,
  currentTimeSec,
  clues,
  pinnedClueIds,
  onTogglePin,
  onJumpToTime,
}: MessageLogPanelProps) {
  const [searchQuery, setSearchQuery] = useState('');
  const [anomaliesOnly, setAnomaliesOnly] = useState(false);

  const isAnomaly = (m: MavlinkMessage) =>
    !m.signed || !m.signatureValid || m.duplicateSeq;

  const filteredMessages = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return messages.filter((msg) => {
      if (anomaliesOnly && !isAnomaly(msg)) {
        return false;
      }
      if (!q) {
        return true;
      }
      return (
        msg.source.toLowerCase().includes(q) ||
        msg.msgType.toLowerCase().includes(q) ||
        msg.command.toLowerCase().includes(q) ||
        (msg.notes?.toLowerCase().includes(q) ?? false) ||
        String(msg.seq).includes(q)
      );
    });
  }, [messages, searchQuery, anomaliesOnly]);

  const anomalyCount = messages.filter(isAnomaly).length;

  const findClueForMessage = (msg: MavlinkMessage): ClueDefinition | undefined =>
    clues.find((c) => c.timestamp !== undefined && Math.abs(c.timestamp - msg.t) < 0.01);

  return (
    <div className="space-y-4">
      <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
        <div className="relative flex-1">
          <Search className="pointer-events-none absolute top-2.5 left-2.5 h-4 w-4 text-[#94A3B8]" />
          <input
            type="search"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Filter by source, seq, msgType, command..."
            aria-label="Filter MAVLink messages"
            className="w-full rounded border border-[#1F2937] bg-[#0B0F14] py-1.5 pr-3 pl-8 text-sm text-[#E5E7EB] placeholder:text-[#94A3B8]/60"
          />
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setAnomaliesOnly(false)}
            aria-pressed={!anomaliesOnly}
            className={`rounded border px-2.5 py-1.5 text-xs font-medium ${
              !anomaliesOnly
                ? 'border-[#38BDF8] bg-[#38BDF8]/15 text-[#38BDF8]'
                : 'border-[#1F2937] bg-[#0B0F14] text-[#94A3B8] hover:text-[#E5E7EB]'
            }`}
          >
            All ({messages.length})
          </button>
          <button
            type="button"
            onClick={() => setAnomaliesOnly(true)}
            aria-pressed={anomaliesOnly}
            className={`rounded border px-2.5 py-1.5 text-xs font-medium ${
              anomaliesOnly
                ? 'border-[#EF4444] bg-[#EF4444]/15 text-[#EF4444]'
                : 'border-[#1F2937] bg-[#0B0F14] text-[#94A3B8] hover:text-[#E5E7EB]'
            }`}
          >
            Anomalies Only ({anomalyCount})
          </button>
        </div>
      </div>

      <div
        tabIndex={0}
        role="region"
        aria-labelledby="mavlink-table-caption"
        className="forensic-scroll max-h-80 overflow-auto rounded-md border border-[#1F2937] bg-[#0B0F14]"
      >
        <table className="w-full border-separate border-spacing-0 text-left text-xs">
          <caption id="mavlink-table-caption" className="sr-only">
            MAVLink command and telemetry log entries
          </caption>
          <thead className="sticky top-0 z-10 bg-[#11161D] text-[11px] tracking-wider text-[#94A3B8] uppercase">
            <tr>
              <th scope="col" className="border-b border-[#1F2937] px-2.5 py-2">
                Time
              </th>
              <th scope="col" className="border-b border-[#1F2937] px-2.5 py-2">
                Seq
              </th>
              <th scope="col" className="border-b border-[#1F2937] px-2.5 py-2">
                Source
              </th>
              <th scope="col" className="border-b border-[#1F2937] px-2.5 py-2">
                MsgType
              </th>
              <th scope="col" className="border-b border-[#1F2937] px-2.5 py-2">
                Command
              </th>
              <th scope="col" className="border-b border-[#1F2937] px-2.5 py-2">
                Auth / Seq
              </th>
              <th scope="col" className="border-b border-[#1F2937] px-2.5 py-2 text-right">
                Clue
              </th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#1F2937]">
            {filteredMessages.length === 0 ? (
              <tr>
                <td colSpan={7} className="px-3 py-6 text-center text-[#94A3B8]">
                  No MAVLink messages match the current filter.
                </td>
              </tr>
            ) : (
              filteredMessages.map((msg) => {
                const anomalous = isAnomaly(msg);
                const isNearCursor = Math.abs(msg.t - currentTimeSec) <= 0.5;
                const matchingClue = findClueForMessage(msg);
                const isPinned = matchingClue ? pinnedClueIds.has(matchingClue.id) : false;

                return (
                  <tr
                    key={msg.id}
                    className={`transition-colors ${
                      anomalous
                        ? 'bg-[#EF4444]/8 hover:bg-[#EF4444]/14'
                        : isNearCursor
                          ? 'bg-[#38BDF8]/10'
                          : 'hover:bg-[#11161D]'
                    }`}
                  >
                    <td className="border-b border-[#1F2937]/60 px-2.5 py-2 font-mono tabular-nums whitespace-nowrap">
                      <button
                        type="button"
                        onClick={() => onJumpToTime(msg.t)}
                        className="text-[#38BDF8] hover:underline"
                        title={`Jump scrubber to ${msg.t.toFixed(1)}s`}
                      >
                        {msg.t.toFixed(1)}s
                      </button>
                    </td>
                    <td className="border-b border-[#1F2937]/60 px-2.5 py-2 font-mono tabular-nums text-[#E5E7EB]">
                      #{msg.seq}
                    </td>
                    <td className="border-b border-[#1F2937]/60 px-2.5 py-2 whitespace-nowrap text-[#E5E7EB]">
                      {msg.source}
                    </td>
                    <td className="border-b border-[#1F2937]/60 px-2.5 py-2 font-mono whitespace-nowrap text-[#94A3B8]">
                      {msg.msgType}
                    </td>
                    <td className="border-b border-[#1F2937]/60 px-2.5 py-2 text-[#E5E7EB]">
                      <div className="font-mono">{msg.command}</div>
                      {msg.notes && (
                        <div className="mt-0.5 text-[11px] text-[#94A3B8]">{msg.notes}</div>
                      )}
                    </td>
                    <td className="border-b border-[#1F2937]/60 px-2.5 py-2 whitespace-nowrap">
                      <div className="flex flex-wrap gap-1">
                        {!msg.signed ? (
                          <span className="inline-flex items-center gap-1 rounded border border-[#EF4444]/50 bg-[#EF4444]/15 px-1.5 py-0.5 font-mono text-[10px] text-[#EF4444]">
                            <ShieldAlert className="h-3 w-3" />
                            UNSIGNED
                          </span>
                        ) : !msg.signatureValid ? (
                          <span className="inline-flex items-center gap-1 rounded border border-[#EF4444]/50 bg-[#EF4444]/15 px-1.5 py-0.5 font-mono text-[10px] text-[#EF4444]">
                            <ShieldAlert className="h-3 w-3" />
                            INVALID SIG
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1 rounded border border-emerald-500/40 bg-emerald-500/10 px-1.5 py-0.5 font-mono text-[10px] text-emerald-400">
                            <ShieldCheck className="h-3 w-3" />
                            SIG OK
                          </span>
                        )}
                        {msg.duplicateSeq && (
                          <span className="rounded border border-[#F59E0B]/50 bg-[#F59E0B]/15 px-1.5 py-0.5 font-mono text-[10px] text-[#F59E0B]">
                            DUP SEQ
                          </span>
                        )}
                      </div>
                    </td>
                    <td className="border-b border-[#1F2937]/60 px-2.5 py-2 text-right whitespace-nowrap">
                      {matchingClue ? (
                        <button
                          type="button"
                          onClick={() => onTogglePin(matchingClue.id)}
                          aria-pressed={isPinned}
                          className={`inline-flex items-center gap-1 rounded border px-2 py-1 text-[11px] font-medium ${
                            isPinned
                              ? 'border-[#38BDF8] bg-[#38BDF8]/20 text-[#38BDF8]'
                              : 'border-[#1F2937] bg-[#11161D] text-[#E5E7EB] hover:border-[#38BDF8]/60'
                          }`}
                        >
                          {isPinned ? (
                            <>
                              <BookmarkCheck className="h-3 w-3" />
                              Pinned
                            </>
                          ) : (
                            <>
                              <BookmarkPlus className="h-3 w-3" />
                              Pin Clue
                            </>
                          )}
                        </button>
                      ) : (
                        <span className="text-[11px] text-[#94A3B8]/50">—</span>
                      )}
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>

      <ClueStrip
        clues={clues}
        pinnedClueIds={pinnedClueIds}
        onTogglePin={onTogglePin}
        onJumpToTime={onJumpToTime}
      />
    </div>
  );
}
