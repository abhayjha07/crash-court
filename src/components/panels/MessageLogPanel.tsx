import { useMemo, useState } from 'react';
import { Check, Clock, Pin, Search, ShieldAlert, ShieldCheck } from 'lucide-react';
import type { ClueDefinition, MavlinkMessage } from '../../domain/types';
import { ClueStrip } from '../ClueStrip';
import { PanelQuestionBanner } from './PanelQuestionBanner';

interface MessageLogPanelProps {
  messages: readonly MavlinkMessage[];
  currentTimeSec: number;
  clues: readonly ClueDefinition[];
  pinnedClueIds: ReadonlySet<string>;
  onTogglePin: (clueId: string) => void;
  onPinTrigger?: (clue: ClueDefinition, originRect?: DOMRect) => void;
  onJumpToTime: (t: number) => void;
}

export function MessageLogPanel({
  messages,
  currentTimeSec,
  clues,
  pinnedClueIds,
  onTogglePin,
  onPinTrigger,
  onJumpToTime,
}: MessageLogPanelProps) {
  const [query, setQuery] = useState('');
  const [anomaliesOnly, setAnomaliesOnly] = useState(false);

  const isAnomalous = (msg: MavlinkMessage) =>
    !msg.signed || !msg.signatureValid || msg.duplicateSeq;

  const filteredMessages = useMemo(() => {
    const q = query.trim().toLowerCase();
    return messages.filter((msg) => {
      if (anomaliesOnly && !isAnomalous(msg)) {
        return false;
      }
      if (!q) {
        return true;
      }
      return (
        msg.source.toLowerCase().includes(q) ||
        msg.msgType.toLowerCase().includes(q) ||
        msg.command.toLowerCase().includes(q) ||
        (msg.notes ?? '').toLowerCase().includes(q) ||
        String(msg.seq).includes(q)
      );
    });
  }, [messages, query, anomaliesOnly]);

  const matchingClueForMessage = (msg: MavlinkMessage): ClueDefinition | undefined =>
    clues.find(
      (c) => c.timestamp !== undefined && Math.abs(c.timestamp - msg.t) <= 0.25,
    );

  return (
    <div className="space-y-3.5 text-[#2B2118]">
      <PanelQuestionBanner
        question="Did every flight command come from the pilot with a valid cryptographic signature?"
        baseline="Normal: all commands signed & sequential · Suspicious: unsigned, invalid signature, or duplicate seq."
      />

      {/* Filter Bar */}
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-[2px] border border-[#C9B99B] bg-[#EFE5CE] p-2.5">
        <div className="relative min-w-[190px] flex-1">
          <Search className="pointer-events-none absolute top-1/2 left-2.5 h-3.5 w-3.5 -translate-y-1/2 text-[#6B5B4A]" />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Filter source, command, seq, notes..."
            aria-label="Filter MAVLink messages"
            className="w-full rounded-[2px] border border-[#C9B99B] bg-[#F2E9D5] py-1 pr-2.5 pl-8 font-mono text-xs text-[#2B2118] placeholder-[#6B5B4A]/70 focus:border-[#D9A441] focus:outline-none"
          />
        </div>

        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => setAnomaliesOnly(false)}
            aria-pressed={!anomaliesOnly}
            className={`rounded-[2px] border px-2.5 py-1 font-mono text-[11px] font-medium ${
              !anomaliesOnly
                ? 'border-[#2B2118] bg-[#2B2118] text-[#E8DCC2]'
                : 'border-[#C9B99B] bg-[#F2E9D5] text-[#6B5B4A] hover:text-[#2B2118]'
            }`}
          >
            All ({messages.length})
          </button>
          <button
            type="button"
            onClick={() => setAnomaliesOnly(true)}
            aria-pressed={anomaliesOnly}
            className={`rounded-[2px] border px-2.5 py-1 font-mono text-[11px] font-medium ${
              anomaliesOnly
                ? 'border-[#B3261E] bg-[#B3261E] text-[#F2E9D5]'
                : 'border-[#C9B99B] bg-[#F2E9D5] text-[#6B5B4A] hover:text-[#2B2118]'
            }`}
          >
            Anomalies Only ({messages.filter(isAnomalous).length})
          </button>
        </div>
      </div>

      {/* Scrollable MAVLink Ledger Table */}
      <div
        role="region"
        aria-label="MAVLink command and telemetry log table"
        tabIndex={0}
        className="paper-scroll max-h-72 overflow-auto rounded-[2px] border border-[#C9B99B] bg-[#F2E9D5] focus:outline-2 focus:outline-[#D9A441]"
      >
        <table className="w-full border-collapse text-left font-mono text-[11px]">
          <thead className="sticky top-0 z-10 border-b border-[#C9B99B] bg-[#DFD1B4] text-[10px] tracking-wider text-[#2B2118] uppercase">
            <tr>
              <th className="px-2.5 py-2">Time</th>
              <th className="px-2 py-2">Seq</th>
              <th className="px-2.5 py-2">Source</th>
              <th className="px-2.5 py-2">MsgType</th>
              <th className="px-2.5 py-2">Command</th>
              <th className="px-2.5 py-2">Auth / Seq</th>
              <th className="px-2.5 py-2 text-right">Clue</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#D8CBB0]">
            {filteredMessages.map((msg) => {
              const bad = isAnomalous(msg);
              const active = Math.abs(msg.t - currentTimeSec) <= 0.35;
              const matchedClue = matchingClueForMessage(msg);
              const pinned = matchedClue ? pinnedClueIds.has(matchedClue.id) : false;

              return (
                <tr
                  key={msg.id}
                  className={
                    active
                      ? 'bg-[#D9A441]/25'
                      : bad
                        ? 'bg-[#B3261E]/8 hover:bg-[#B3261E]/14'
                        : 'hover:bg-[#E8DCC2]/70'
                  }
                >
                  <td className="px-2.5 py-2 whitespace-nowrap">
                    <button
                      type="button"
                      onClick={() => onJumpToTime(msg.t)}
                      className="inline-flex items-center gap-1 rounded-[2px] border border-[#C9B99B] bg-[#E8DCC2] px-1.5 py-0.5 tabular-nums text-[#2B2118] hover:border-[#4C6E8A]"
                    >
                      <Clock className="h-2.5 w-2.5 text-[#4C6E8A]" />
                      {msg.t.toFixed(1)}s
                    </button>
                  </td>
                  <td className="px-2 py-2 tabular-nums text-[#6B5B4A]">{msg.seq}</td>
                  <td className="px-2.5 py-2 font-semibold text-[#2B2118]">{msg.source}</td>
                  <td className="px-2.5 py-2 text-[#4A3C2E]">{msg.msgType}</td>
                  <td className="px-2.5 py-2">
                    <div className="font-semibold text-[#2B2118]">{msg.command}</div>
                    {msg.notes && (
                      <div className="mt-0.5 font-sans text-[11px] text-[#6B5B4A]">
                        {msg.notes}
                      </div>
                    )}
                  </td>
                  <td className="px-2.5 py-2 whitespace-nowrap">
                    <div className="flex flex-wrap gap-1">
                      {!msg.signed ? (
                        <span className="inline-flex items-center gap-1 rounded-[2px] border border-[#B3261E] bg-[#B3261E]/12 px-1.5 py-0.5 text-[10px] font-bold text-[#B3261E]">
                          <ShieldAlert className="h-2.5 w-2.5" />
                          UNSIGNED
                        </span>
                      ) : !msg.signatureValid ? (
                        <span className="inline-flex items-center gap-1 rounded-[2px] border border-[#B3261E] bg-[#B3261E]/12 px-1.5 py-0.5 text-[10px] font-bold text-[#B3261E]">
                          <ShieldAlert className="h-2.5 w-2.5" />
                          INVALID SIG
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 rounded-[2px] border border-[#5E7F5A]/60 bg-[#5E7F5A]/12 px-1.5 py-0.5 text-[10px] font-semibold text-[#5E7F5A]">
                          <ShieldCheck className="h-2.5 w-2.5" />
                          SIG OK
                        </span>
                      )}
                      {msg.duplicateSeq && (
                        <span className="rounded-[2px] border border-[#B3261E] bg-[#B3261E]/12 px-1.5 py-0.5 text-[10px] font-bold text-[#B3261E]">
                          DUP SEQ
                        </span>
                      )}
                    </div>
                  </td>
                  <td className="px-2.5 py-2 text-right whitespace-nowrap">
                    {matchedClue ? (
                      pinned ? (
                        <button
                          type="button"
                          onClick={() => onTogglePin(matchedClue.id)}
                          className="inline-flex items-center gap-1 rounded-[2px] border border-[#5E7F5A] bg-[#E8DCC2] px-2 py-0.5 font-stamp text-[10px] font-semibold text-[#5E7F5A]"
                        >
                          <Check className="h-2.5 w-2.5" />
                          PINNED ✓
                        </button>
                      ) : (
                        <button
                          type="button"
                          onClick={(e) => {
                            onPinTrigger?.(matchedClue, e.currentTarget.getBoundingClientRect());
                            onTogglePin(matchedClue.id);
                          }}
                          className="brass-tag rounded-[2px] px-2 py-0.5 font-sans text-[10px]"
                        >
                          <Pin className="h-2.5 w-2.5" />
                          Pin
                        </button>
                      )
                    ) : (
                      <span className="text-[#6B5B4A]/50">—</span>
                    )}
                  </td>
                </tr>
              );
            })}
            {filteredMessages.length === 0 && (
              <tr>
                <td colSpan={7} className="px-3 py-6 text-center font-sans text-xs text-[#6B5B4A]">
                  No MAVLink frames match the current filter.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>

      <ClueStrip
        clues={clues}
        pinnedClueIds={pinnedClueIds}
        onTogglePin={onTogglePin}
        onPinTrigger={onPinTrigger}
        onJumpToTime={onJumpToTime}
      />
    </div>
  );
}
