import { useMemo, useState } from 'react';
import { Check, Clock, Pin, Search, ShieldAlert, ShieldCheck } from 'lucide-react';
import type { ClueDefinition, MavlinkMessage } from '../../domain/types';
import { playPinSnap, playSwitchClick } from '../../lib/soundFx';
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
    <div className="space-y-5 text-[#F2F0EA]">
      <PanelQuestionBanner
        question="Did every flight command come from the pilot with a valid cryptographic signature?"
        baseline="Normal: all commands signed & sequential · Suspicious: unsigned, invalid signature, or duplicate seq."
      />

      {/* Filter Bar */}
      <div className="flex flex-wrap items-center justify-between gap-2.5 border border-[#141920] bg-[#080A0D] p-3">
        <div className="relative min-w-[190px] flex-1">
          <Search className="pointer-events-none absolute top-1/2 left-2.5 h-3.5 w-3.5 -translate-y-1/2 text-[#A6B0BC]" />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Filter source, command, seq..."
            aria-label="Filter MAVLink messages"
            className="w-full border border-[#242930] bg-[#0D0F12] py-1.5 pr-2.5 pl-8 font-mono text-xs text-[#F2F0EA] placeholder-[#7A838E] focus:border-[#FF4D1A] focus:outline-none"
          />
        </div>

        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => {
              playSwitchClick();
              setAnomaliesOnly(false);
            }}
            aria-pressed={!anomaliesOnly}
            className={`border px-2.5 py-1 font-mono text-[11px] font-semibold ${
              !anomaliesOnly
                ? 'border-[#F2F0EA] bg-[#F2F0EA] text-[#0A0B0D]'
                : 'border-[#242930] bg-[#0D0F12] text-[#A6B0BC] hover:text-[#F2F0EA]'
            }`}
          >
            ALL ({messages.length})
          </button>
          <button
            type="button"
            onClick={() => {
              playSwitchClick();
              setAnomaliesOnly(true);
            }}
            aria-pressed={anomaliesOnly}
            className={`border px-2.5 py-1 font-mono text-[11px] font-semibold ${
              anomaliesOnly
                ? 'border-[#FF4D1A] bg-[#FF4D1A] text-[#0A0B0D]'
                : 'border-[#242930] bg-[#0D0F12] text-[#A6B0BC] hover:text-[#FF4D1A]'
            }`}
          >
            ANOMALIES ({messages.filter(isAnomalous).length})
          </button>
        </div>
      </div>

      {/* Scrollable MAVLink Log */}
      <div
        role="region"
        aria-label="MAVLink command and telemetry log table"
        tabIndex={0}
        className="hw-scroll max-h-80 overflow-auto border border-[#141920] bg-[#080A0D] focus:outline-2 focus:outline-[#FF4D1A]"
      >
        <table className="w-full border-collapse text-left font-mono text-[11px]">
          <thead className="sticky top-0 z-10 border-b border-[#242930] bg-[#141920] text-[10px] tracking-wider text-[#A6B0BC] uppercase">
            <tr>
              <th className="px-3 py-2.5">Time</th>
              <th className="px-2.5 py-2.5">Seq</th>
              <th className="px-3 py-2.5">Source</th>
              <th className="px-3 py-2.5">MsgType</th>
              <th className="px-3 py-2.5">Command</th>
              <th className="px-3 py-2.5">Auth / Seq</th>
              <th className="px-3 py-2.5 text-right">Clue</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#1A1E24]">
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
                      ? 'bg-[#E2B753]/16'
                      : bad
                        ? 'bg-[#EF4444]/10 hover:bg-[#EF4444]/16'
                        : 'hover:bg-[#141920]'
                  }
                >
                  <td className="px-3 py-2.5 whitespace-nowrap">
                    <button
                      type="button"
                      onClick={() => {
                        playSwitchClick();
                        onJumpToTime(msg.t);
                      }}
                      className="inline-flex items-center gap-1 border border-[#242930] bg-[#0D0F12] px-1.5 py-0.5 tabular-nums text-[#F2F0EA] hover:border-[#6CA6D9]"
                    >
                      <Clock className="h-2.5 w-2.5 text-[#6CA6D9]" />
                      {msg.t.toFixed(1)}s
                    </button>
                  </td>
                  <td className="px-2.5 py-2.5 tabular-nums text-[#A6B0BC]">{msg.seq}</td>
                  <td className="px-3 py-2.5 font-semibold text-[#F2F0EA]">{msg.source}</td>
                  <td className="px-3 py-2.5 text-[#A6B0BC]">{msg.msgType}</td>
                  <td className="px-3 py-2.5">
                    <div className="font-semibold text-[#F2F0EA]">{msg.command}</div>
                    {msg.notes && (
                      <div className="mt-0.5 font-sans text-[11px] text-[#D5DBE2]">
                        {msg.notes}
                      </div>
                    )}
                  </td>
                  <td className="px-3 py-2.5 whitespace-nowrap">
                    <div className="flex flex-wrap gap-1">
                      {!msg.signed ? (
                        <span className="inline-flex items-center gap-1 border border-[#EF4444]/65 bg-[#EF4444]/15 px-1.5 py-0.5 text-[10px] font-bold text-[#EF4444]">
                          <ShieldAlert className="h-2.5 w-2.5" />
                          UNSIGNED
                        </span>
                      ) : !msg.signatureValid ? (
                        <span className="inline-flex items-center gap-1 border border-[#EF4444]/65 bg-[#EF4444]/15 px-1.5 py-0.5 text-[10px] font-bold text-[#EF4444]">
                          <ShieldAlert className="h-2.5 w-2.5" />
                          INVALID SIG
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 border border-[#3FB950]/55 bg-[#3FB950]/12 px-1.5 py-0.5 text-[10px] font-semibold text-[#3FB950]">
                          <ShieldCheck className="h-2.5 w-2.5" />
                          SIG OK
                        </span>
                      )}
                      {msg.duplicateSeq && (
                        <span className="border border-[#FF4D1A]/65 bg-[#FF4D1A]/15 px-1.5 py-0.5 text-[10px] font-bold text-[#FF4D1A]">
                          DUP SEQ
                        </span>
                      )}
                    </div>
                  </td>
                  <td className="px-3 py-2.5 text-right whitespace-nowrap">
                    {matchedClue ? (
                      pinned ? (
                        <button
                          type="button"
                          onClick={() => {
                            playSwitchClick();
                            onTogglePin(matchedClue.id);
                          }}
                          className="inline-flex items-center gap-1 border border-[#3FB950] bg-[#3FB950]/18 px-2 py-0.5 font-mono text-[10px] font-bold text-[#3FB950]"
                        >
                          <Check className="h-2.5 w-2.5" />
                          PINNED
                        </button>
                      ) : (
                        <button
                          type="button"
                          onClick={(e) => {
                            playPinSnap();
                            onPinTrigger?.(matchedClue, e.currentTarget.getBoundingClientRect());
                            onTogglePin(matchedClue.id);
                          }}
                          className="group inline-flex items-center gap-1 border border-[#FF4D1A] bg-[#FF4D1A]/18 px-2 py-0.5 font-mono text-[10px] font-bold text-[#F2F0EA] hover:bg-[#FF4D1A] hover:text-[#0A0B0D]"
                        >
                          <Pin className="h-2.5 w-2.5 text-[#FF4D1A] group-hover:text-[#0A0B0D]" />
                          Pin
                        </button>
                      )
                    ) : (
                      <span className="text-[#7A838E]/50">—</span>
                    )}
                  </td>
                </tr>
              );
            })}
            {filteredMessages.length === 0 && (
              <tr>
                <td colSpan={7} className="px-3 py-6 text-center font-sans text-xs text-[#A6B0BC]">
                  No sample MAVLink messages match. Clear the search and select All to see all messages.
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
