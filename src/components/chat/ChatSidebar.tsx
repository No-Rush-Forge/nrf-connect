import { Info, MessageSquare, Send, X } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import type { FormEvent } from 'react';
import type { ChatMessage, ConnectionState } from '../../types';
import { cn } from '../../utils/cn';
import { formatTimeLabel } from '../../utils/meeting.utils';
import { Avatar } from '../common/Avatar';

interface ChatSidebarProps {
  messages: ChatMessage[];
  connectionState: ConnectionState;
  isMockMode: boolean;
  onSendMessage: (content: string) => Promise<void>;
  onClose: () => void;
}

const CONNECTION_LABELS: Record<ConnectionState, string> = {
  idle: 'Standby',
  connecting: 'Connecting',
  connected: 'Live WebSocket',
  reconnecting: 'Reconnecting',
  disconnected: 'Local preview',
  failed: 'Connection failed',
};

export function ChatSidebar({
  messages,
  connectionState,
  isMockMode,
  onSendMessage,
  onClose,
}: ChatSidebarProps) {
  const [draft, setDraft] = useState('');
  const [sending, setSending] = useState(false);
  const bottomRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages.length]);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    const text = draft.trim();
    if (!text || sending) return;
    setSending(true);
    setDraft('');
    await onSendMessage(text);
    setSending(false);
  };

  return (
    <aside
      aria-label="Meeting chat"
      className="flex h-full w-full flex-col border-l border-meeting-border bg-meeting-surface text-meeting-text sm:w-[340px]"
    >
      <div className="flex items-center justify-between border-b border-meeting-border px-4 py-3.5">
        <div>
          <h2 className="font-display text-sm font-semibold text-meeting-text">Meeting chat</h2>
          <p className="text-xs text-meeting-text-muted">
            {CONNECTION_LABELS[connectionState]}
            {isMockMode ? ' · Not synced remotely' : ''}
          </p>
        </div>
        <button
          type="button"
          onClick={onClose}
          aria-label="Close chat panel"
          className="rounded-lg p-1.5 text-meeting-text-muted transition-colors hover:bg-meeting-control-hover hover:text-meeting-text"
        >
          <X className="h-4 w-4" aria-hidden="true" />
        </button>
      </div>

      {isMockMode && (
        <div className="mx-3 mt-3 flex items-start gap-2 rounded-lg border border-meeting-border bg-meeting-surface-elevated p-2.5 text-[11px] leading-4 text-meeting-text-muted">
          <Info className="mt-0.5 h-3.5 w-3.5 shrink-0 text-accent" aria-hidden="true" />
          <span>
            Messages stay in this browser tab during development. Real-time room chat will connect
            to Cloudflare Durable Objects WebSockets.
          </span>
        </div>
      )}

      <div className="flex-1 space-y-4 overflow-y-auto px-4 py-4">
        {messages.length === 0 ? (
          <div className="flex h-full flex-col items-center justify-center gap-2 text-center text-meeting-text-muted">
            <MessageSquare className="h-7 w-7 opacity-60" aria-hidden="true" />
            <p className="text-sm font-medium text-meeting-text">No messages yet</p>
            <p className="max-w-[220px] text-xs">
              Share links, meeting notes, or follow-up questions with participants here.
            </p>
          </div>
        ) : (
          messages.map((msg) => (
            <div
              key={msg.id}
              className={cn('flex gap-2.5', msg.isLocal && 'flex-row-reverse')}
            >
              {!msg.isLocal && (
                <Avatar name={msg.senderName} src={msg.senderAvatarUrl} size="xs" className="mt-1" />
              )}
              <div
                className={cn(
                  'max-w-[82%] space-y-1',
                  msg.isLocal ? 'items-end text-right' : 'items-start text-left',
                )}
              >
                <div className="flex items-center gap-1.5 text-[11px] text-meeting-text-muted">
                  <span className="font-medium text-meeting-text">{msg.senderName}</span>
                  <span aria-hidden="true">·</span>
                  <span className="tabular-nums">{formatTimeLabel(msg.createdAt)}</span>
                </div>
                <div
                  className={cn(
                    'rounded-xl px-3 py-2 text-sm leading-relaxed break-words',
                    msg.isLocal
                      ? 'bg-meeting-control-active text-primary-foreground'
                      : 'bg-meeting-surface-elevated text-meeting-text',
                  )}
                >
                  {msg.content}
                </div>
                {msg.isLocal && (
                  <p className="text-[10px] text-meeting-text-muted">
                    {msg.status === 'sending'
                      ? 'Sending...'
                      : msg.status === 'local-only'
                        ? 'Local only'
                        : msg.status === 'failed'
                          ? 'Failed to send'
                          : 'Sent'}
                  </p>
                )}
              </div>
            </div>
          ))
        )}
        <div ref={bottomRef} />
      </div>

      <form
        onSubmit={(e) => void handleSubmit(e)}
        className="border-t border-meeting-border p-3"
      >
        <div className="flex items-center gap-2 rounded-xl border border-meeting-border bg-meeting-bg px-3 py-1.5 focus-within:border-meeting-speaker-ring">
          <input
            type="text"
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            placeholder="Write a message..."
            aria-label="Chat message"
            className="h-8 min-w-0 flex-1 bg-transparent text-sm text-meeting-text placeholder:text-meeting-text-muted focus:outline-none"
          />
          <button
            type="submit"
            disabled={!draft.trim() || sending}
            aria-label="Send message"
            className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-meeting-control-active text-primary-foreground transition-opacity hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-40"
          >
            <Send className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>
      </form>
    </aside>
  );
}
