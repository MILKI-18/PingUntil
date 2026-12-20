import { useState } from 'react';
import {
  AlertCircle,
  Check,
  CheckCircle2,
  Clock,
  Copy,
  Download,
  ExternalLink,
  History,
  Share2,
  Trash2,
} from 'lucide-react';
import type { DeliveryLog, DeliveryStatus } from '../types';
import {
  buildMailtoUrl,
  buildWhatsAppShareUrl,
  buildWhatsAppUrl,
  formatDateTimeShort,
} from '../utils/schedule';
import { exportLogsToCsv } from '../utils/templates';

interface DeliveryLogViewProps {
  logs: DeliveryLog[];
  onDeleteLog: (logId: string) => void;
}

const STATUS_FILTERS: { value: 'all' | DeliveryStatus; label: string }[] = [
  { value: 'all', label: 'All' },
  { value: 'sent', label: 'Sent' },
  { value: 'manual_ready', label: 'Manual Ready' },
  { value: 'failed', label: 'Failed' },
];

export function DeliveryLogView({ logs, onDeleteLog }: DeliveryLogViewProps) {
  const [filter, setFilter] = useState<'all' | DeliveryStatus>('all');
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const handleCopyLogMessage = async (logId: string, text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedId(logId);
      window.setTimeout(() => setCopiedId((curr) => (curr === logId ? null : curr)), 2000);
    } catch {
      // Clipboard blocked
    }
  };

  const visibleLogs =
    filter === 'all' ? logs : logs.filter((l) => l.deliveryStatus === filter);

  const renderStatus = (status: DeliveryStatus) => {
    if (status === 'sent') {
      return (
        <span className="inline-flex items-center gap-1.5 text-xs font-medium text-emerald-700 whitespace-nowrap">
          <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
          Sent
        </span>
      );
    }
    if (status === 'manual_ready') {
      return (
        <span className="inline-flex items-center gap-1.5 text-xs font-medium text-amber-700 whitespace-nowrap">
          <Clock className="w-3.5 h-3.5 shrink-0" />
          Ready
        </span>
      );
    }
    return (
      <span className="inline-flex items-center gap-1.5 text-xs font-medium text-red-700 whitespace-nowrap">
        <AlertCircle className="w-3.5 h-3.5 shrink-0" />
        Failed
      </span>
    );
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="inline-flex items-center gap-1 p-1 bg-slate-100 rounded-lg">
          {STATUS_FILTERS.map((opt) => (
            <button
              key={opt.value}
              type="button"
              onClick={() => setFilter(opt.value)}
              className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                filter === opt.value
                  ? 'bg-white text-slate-900 shadow-sm'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              {opt.label}
            </button>
          ))}
        </div>
        <div className="flex items-center gap-3">
          <span className="font-mono tabular-nums text-xs text-slate-500">
            {visibleLogs.length} {visibleLogs.length === 1 ? 'entry' : 'entries'}
          </span>
          {visibleLogs.length > 0 && (
            <button
              type="button"
              onClick={() => exportLogsToCsv(visibleLogs)}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-200 rounded-lg hover:bg-slate-50 transition-colors whitespace-nowrap"
            >
              <Download className="w-3.5 h-3.5" />
              Export CSV
            </button>
          )}
        </div>
      </div>

      {visibleLogs.length === 0 ? (
        <div className="bg-white border border-slate-200 rounded-xl p-12 text-center">
          <History className="w-8 h-8 text-slate-400 mx-auto mb-3" />
          <h2 className="font-display text-base font-semibold text-slate-900 mb-1">
            No delivery activity yet
          </h2>
          <p className="text-sm text-slate-600 max-w-sm mx-auto">
            Every scheduled or manual WhatsApp and email reminder attempt will appear here with its delivery outcome.
          </p>
        </div>
      ) : (
        <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50/70 text-xs font-medium text-slate-600">
                  <th className="py-2.5 px-4 whitespace-nowrap">Time</th>
                  <th className="py-2.5 px-4 whitespace-nowrap">Task</th>
                  <th className="py-2.5 px-4 whitespace-nowrap">Channel</th>
                  <th className="py-2.5 px-4 whitespace-nowrap">Recipient</th>
                  <th className="py-2.5 px-4 whitespace-nowrap">Outcome</th>
                  <th className="py-2.5 px-4 text-right whitespace-nowrap">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200 text-sm">
                {visibleLogs.map((log) => {
                  const isExpanded = expandedId === log.id;
                  const manualUrl =
                    log.channel === 'whatsapp'
                      ? buildWhatsAppUrl(log.recipient, log.message)
                      : buildMailtoUrl(log.recipient, `Reminder: ${log.taskTitle}`, log.message);

                  return (
                    <tr key={log.id} className="align-top hover:bg-slate-50/60 transition-colors">
                      <td className="py-3 px-4 font-mono tabular-nums text-xs text-slate-600 whitespace-nowrap">
                        {formatDateTimeShort(log.createdAtMs)}
                      </td>
                      <td className="py-3 px-4 max-w-[260px]">
                        <button
                          type="button"
                          dir="auto"
                          onClick={() => setExpandedId(isExpanded ? null : log.id)}
                          className="font-medium text-slate-900 hover:text-teal-700 text-left transition-colors truncate block max-w-full"
                        >
                          {log.taskTitle}
                        </button>
                        {isExpanded && (
                          <div className="mt-2 space-y-1.5 text-xs text-slate-600">
                            <p
                              dir="auto"
                              className="whitespace-pre-wrap leading-relaxed bg-slate-50 border border-slate-200 rounded-md p-2.5"
                            >
                              {log.message}
                            </p>
                            <p className="text-slate-500">Provider: {log.provider}</p>
                            {log.errorMessage && (
                              <p className="text-amber-800">{log.errorMessage}</p>
                            )}
                          </div>
                        )}
                      </td>
                      <td className="py-3 px-4 text-xs text-slate-700 capitalize whitespace-nowrap">
                        {log.channel}
                      </td>
                      <td className="py-3 px-4 font-mono tabular-nums text-xs text-slate-600 whitespace-nowrap">
                        {log.recipient}
                      </td>
                      <td className="py-3 px-4 whitespace-nowrap" title={log.errorMessage || undefined}>
                        {renderStatus(log.deliveryStatus)}
                        {log.deliveryStatus === 'failed' && log.errorMessage && !isExpanded && (
                          <p className="text-[11px] text-red-700/80 max-w-[160px] truncate mt-0.5">
                            {log.errorMessage}
                          </p>
                        )}
                      </td>
                      <td className="py-3 px-4 text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => void handleCopyLogMessage(log.id, log.message)}
                            title="Copy reminder message"
                            aria-label="Copy reminder message"
                            className="p-1.5 text-slate-400 hover:text-slate-900 hover:bg-slate-100 rounded-md transition-colors"
                          >
                            {copiedId === log.id ? (
                              <Check className="w-3.5 h-3.5 text-emerald-700" />
                            ) : (
                              <Copy className="w-3.5 h-3.5" />
                            )}
                          </button>
                          <a
                            href={buildWhatsAppShareUrl(log.message)}
                            target="_blank"
                            rel="noopener noreferrer"
                            title="Share to WhatsApp group"
                            aria-label="Share to WhatsApp group"
                            className="p-1.5 text-slate-400 hover:text-emerald-700 hover:bg-emerald-50 rounded-md transition-colors"
                          >
                            <Share2 className="w-3.5 h-3.5" />
                          </a>
                          {manualUrl && (
                            <a
                              href={manualUrl}
                              target={log.channel === 'whatsapp' ? '_blank' : undefined}
                              rel={log.channel === 'whatsapp' ? 'noopener noreferrer' : undefined}
                              className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-medium text-slate-700 hover:text-teal-800 hover:bg-slate-100 rounded-md transition-colors"
                            >
                              Open
                              <ExternalLink className="w-3 h-3" />
                            </a>
                          )}
                          <button
                            type="button"
                            onClick={() => onDeleteLog(log.id)}
                            aria-label="Delete log entry"
                            className="p-1.5 text-slate-400 hover:text-red-700 hover:bg-red-50 rounded-md transition-colors"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}
