'use client';

import React, { useState, useEffect, useRef } from 'react';
import {
  Send,
  Trash2,
  MessageSquare,
  Loader2,
  Paperclip,
  Pencil,
  Reply,
  SmilePlus,
  X,
  Check,
} from 'lucide-react';

interface TaskCommentsProps {
  taskId: string;
  currentUserId: string;
  taskTitle?: string;
  taskDescription?: string;
  taskStatus?: string;
  /** Bundle-seeded data from the parent (avoids a second fetch on open). */
  initialComments?: any[] | null;
  /** When false the parent bundle is still pending — hold stale content. */
  relationsReady?: boolean;
  /** Hide the section header/wrapper when embedded in activity tabs. */
  bare?: boolean;
  /** Fired whenever the comment list changes (for merged views). */
  onCommentsLoaded?: (comments: any[]) => void;
}

const COLORS = [
  'bg-rose-500', 'bg-blue-500', 'bg-green-500', 'bg-amber-500',
  'bg-purple-500', 'bg-pink-500', 'bg-indigo-500', 'bg-teal-500'
];

const REACTION_EMOJIS = ['👍', '❤️', '🚀', '👀', '🎉'];

const getAvatarColor = (id: string) => {
  if (!id) return COLORS[0];
  let hash = 0;
  for (let i = 0; i < id.length; i++) {
    hash = id.charCodeAt(i) + ((hash << 5) - hash);
  }
  return COLORS[Math.abs(hash) % COLORS.length];
};

function formatRelativeTime(dateString: string) {
  const date = new Date(dateString);
  const now = new Date();
  const diffInSeconds = Math.floor((now.getTime() - date.getTime()) / 1000);

  if (diffInSeconds < 60) return 'Just now';
  if (diffInSeconds < 3600) return `${Math.floor(diffInSeconds / 60)} min ago`;
  if (diffInSeconds < 86400) {
    const hours = Math.floor(diffInSeconds / 3600);
    return `${hours} hour${hours > 1 ? 's' : ''} ago`;
  }
  if (diffInSeconds < 172800) return 'Yesterday';

  return date.toLocaleDateString(undefined, { month: 'short', day: 'numeric' });
}

const uidOf = (c: any): string => String(c.id || c._id || '');
const authorOf = (c: any): string => String(c.authorId?._id || c.authorId?.id || c.authorId || '');

export function TaskComments({ taskId, currentUserId, taskTitle, taskDescription, taskStatus, initialComments, relationsReady = true, bare = false, onCommentsLoaded }: TaskCommentsProps) {
  const [comments, setComments] = useState<any[]>(initialComments ?? []);
  const [loading, setLoading] = useState(!initialComments);
  const [newComment, setNewComment] = useState('');
  const [isSending, setIsSending] = useState(false);
  const [attaching, setAttaching] = useState(false);
  const [focused, setFocused] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editDraft, setEditDraft] = useState('');
  const [replyTo, setReplyTo] = useState<string | null>(null);
  const [replyDraft, setReplyDraft] = useState('');
  const [sendingReply, setSendingReply] = useState(false);
  const [reactPickerFor, setReactPickerFor] = useState<string | null>(null);
  // Inline Kai — comment draft suggestions (auto-runs once on first focus when empty).
  const [kai, setKai] = useState<null | { loading: boolean; error: string | null; ready: boolean }>(null);
  const kaiAuto = useRef(false);
  const kaiDraftRef = useRef('');
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    setEditingId(null);
    setReplyTo(null);
    setReactPickerFor(null);
    setKai(null);
    kaiAuto.current = false;
    kaiDraftRef.current = '';
    if (!relationsReady) return; // bundle pending — hold stale content, no flash
    if (initialComments) {
      setComments(initialComments);
      setLoading(false);
    } else {
      fetchComments();
    }
  }, [taskId, relationsReady, initialComments]);

  // Jira-style: press M (when not typing) to jump into the comment box.
  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      if (e.key !== 'm' && e.key !== 'M') return;
      if (e.metaKey || e.ctrlKey || e.altKey) return;
      const t = e.target as HTMLElement;
      if (t && (t.tagName === 'INPUT' || t.tagName === 'TEXTAREA' || t.isContentEditable)) return;
      e.preventDefault();
      textareaRef.current?.focus();
    }
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, []);

  const loadedRef = useRef(onCommentsLoaded);
  loadedRef.current = onCommentsLoaded;
  useEffect(() => {
    loadedRef.current?.(comments);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [comments]);

  const fetchComments = async () => {
    try {
      setLoading(true);
      const res = await fetch(`/api/v1/tasks/${taskId}/comments`);
      if (res.ok) {
        const json = await res.json();
        setComments(json.data || []);
        onCommentsLoaded?.(json.data || []);
      }
    } catch {
      // Ignore
    } finally {
      setLoading(false);
    }
  };

  const insertChip = (text: string) => {
    setNewComment((prev) => (prev ? `${prev.trimEnd()}\n${text} ` : `${text} `));
    textareaRef.current?.focus();
  };

  const runCommentKai = async () => {
    setKai({ loading: true, error: null, ready: false });
    try {
      const context = [
        `Task title: ${taskTitle || 'Untitled task'}`,
        taskDescription ? `Task description: ${taskDescription}` : '',
        taskStatus ? `Task status: ${taskStatus}` : '',
        'Request: draft a brief, professional status-update comment (2-3 sentences) for this work item, written in first person as the assignee. Return only the comment text, no quotes or preamble.',
      ]
        .filter(Boolean)
        .join('\n');
      const res = await fetch('/api/v1/ai/writing-assistant', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ text: context.slice(0, 4000), action: 'improve' }),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(json.error?.message || json.error || 'Kai could not draft a comment');
      const draft = String(json.data?.result || '').trim();
      if (!draft) throw new Error('Kai returned an empty draft');
      setNewComment((prev) => {
        const prevDraft = kaiDraftRef.current;
        let base = prev;
        if (prevDraft && base.includes(prevDraft)) base = base.replace(prevDraft, '');
        base = base.replace(/\n{3,}/g, '\n\n').trim();
        return base ? `${base}\n${draft}` : draft;
      });
      kaiDraftRef.current = draft;
      if (textareaRef.current) {
        textareaRef.current.style.height = 'auto';
        textareaRef.current.style.height = `${Math.min(textareaRef.current.scrollHeight, 100)}px`;
      }
      setKai({ loading: false, error: null, ready: true });
    } catch (err: any) {
      setKai({ loading: false, error: err?.message || 'Kai failed', ready: false });
    }
  };

  const discardCommentKai = () => {
    const d = kaiDraftRef.current;
    if (d) {
      setNewComment((prev) =>
        prev.includes(d) ? prev.replace(d, '').replace(/\n{3,}/g, '\n\n').trim() : prev
      );
      kaiDraftRef.current = '';
    }
    setKai(null);
  };

  const postComment = async (body: string, parentId?: string) => {
    const res = await fetch(`/api/v1/tasks/${taskId}/comments`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(parentId ? { body, parentId } : { body }),
    });
    if (!res.ok) {
      const json = await res.json().catch(() => ({}));
      throw new Error(json.error?.message || json.error || 'Could not post comment');
    }
    const json = await res.json();
    return json.data;
  };

  const handleAddComment = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    if (!newComment.trim() || isSending) return;

    const bodyText = newComment.trim();
    const tempId = `temp-${Date.now()}`;
    const newCommentObj = {
      id: tempId,
      _id: tempId,
      body: bodyText,
      authorId: currentUserId,
      createdAt: new Date().toISOString(),
      isOptimistic: true,
    };

    setComments((prev) => [...prev, newCommentObj]);
    setNewComment('');
    setKai(null);
    kaiDraftRef.current = '';
    setIsSending(true);

    if (textareaRef.current) {
      textareaRef.current.style.height = 'auto';
    }

    try {
      const created = await postComment(bodyText);
      setComments((prev) => prev.map((c) => (uidOf(c) === tempId ? created : c)));
    } catch {
      setComments((prev) => prev.filter((c) => uidOf(c) !== tempId));
    } finally {
      setIsSending(false);
    }
  };

  const handleReply = async (parentId: string) => {
    const body = replyDraft.trim();
    if (!body || sendingReply) return;
    setSendingReply(true);
    try {
      const created = await postComment(body, parentId);
      setComments((prev) => [...prev, created]);
      setReplyDraft('');
      setReplyTo(null);
    } finally {
      setSendingReply(false);
    }
  };

  const handleEdit = async (commentId: string) => {
    const body = editDraft.trim();
    if (!body) return;
    try {
      const res = await fetch(`/api/v1/tasks/${taskId}/comments/${commentId}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ body }),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(json.error || 'Could not edit comment');
      setComments((prev) =>
        prev.map((c) => (uidOf(c) === commentId ? { ...c, ...json.data } : c))
      );
      setEditingId(null);
    } catch {
      // keep editor open on failure
    }
  };

  const handleDelete = async (commentId: string) => {
    // Optimistic delete
    const previousComments = [...comments];
    setComments(comments.filter((c) => uidOf(c) !== commentId));

    try {
      const res = await fetch(`/api/v1/tasks/${taskId}/comments/${commentId}`, {
        method: 'DELETE',
      });
      if (!res.ok) {
        setComments(previousComments);
      }
    } catch {
      setComments(previousComments);
    }
  };

  const handleReact = async (commentId: string, emoji: string) => {
    setReactPickerFor(null);
    try {
      const res = await fetch(`/api/v1/tasks/${taskId}/comments/${commentId}/reactions`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ emoji }),
      });
      if (!res.ok) return;
      const json = await res.json();
      setComments((prev) =>
        prev.map((c) => (uidOf(c) === commentId ? { ...c, reactions: json.data } : c))
      );
    } catch {
      // best-effort
    }
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if ((e.metaKey || e.ctrlKey) && e.key === 'Enter') {
      e.preventDefault();
      handleAddComment();
    }
  };

  const handleAttachFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files;
    if (!files || files.length === 0) return;
    const file = files[0];
    setAttaching(true);

    try {
      const formData = new FormData();
      formData.append('file', file);
      formData.append('category', 'attachment');

      const res = await fetch(`/api/v1/tasks/${taskId}/attachments`, {
        method: 'POST',
        body: formData,
      });

      if (res.ok) {
        const json = await res.json();
        const att = json.data;
        const linkMarkdown = ` [📎 ${att.name}](${att.url}) `;
        setNewComment((prev) => prev ? `${prev.trimEnd()}${linkMarkdown}` : linkMarkdown.trimStart());
      }
    } catch {
      // best-effort
    } finally {
      setAttaching(false);
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  };

  const renderCommentBody = (text: string) => {
    const parts = text.split(/(@\w+|\[[^\]]+\]\([^\s)]+\))/g);
    return parts.map((part, i) => {
      if (part.startsWith('@')) {
        return <span key={i} className="text-blue-600 font-medium">{part}</span>;
      }
      const match = /^\[([^\]]+)\]\((.+)\)$/.exec(part);
      if (match) {
        return (
          <a
            key={i}
            href={match[2]}
            target="_blank"
            rel="noopener noreferrer"
            className="text-primary hover:underline font-semibold inline-flex items-center gap-1"
          >
            {match[1]}
          </a>
        );
      }
      return <span key={i}>{part}</span>;
    });
  };

  const topLevel = comments.filter((c) => !c.parentId);
  const repliesOf = (id: string) => comments.filter((c) => String(c.parentId) === String(id));

  const renderReactions = (c: any) => {
    const reactions: Record<string, string[]> =
      c.reactions && typeof c.reactions === 'object' ? c.reactions : {};
    const entries = Object.entries(reactions).filter(([, users]) => users.length > 0);
    const cid = uidOf(c);
    return (
      <div className="flex items-center gap-1 mt-1.5 flex-wrap">
        {entries.map(([emoji, users]) => {
          const mine = users.map(String).includes(String(currentUserId));
          return (
            <button
              key={emoji}
              type="button"
              onClick={() => void handleReact(cid, emoji)}
              title={mine ? 'Remove your reaction' : 'React'}
              className={`inline-flex items-center gap-1 px-1.5 py-0.5 rounded-full border text-[12px] transition ${
                mine
                  ? 'border-[#0C66E4] bg-blue-50 text-slate-700'
                  : 'border-slate-200 bg-white text-slate-600 hover:border-slate-300'
              }`}
            >
              <span>{emoji}</span>
              <span className="font-bold tabular-nums">{users.length}</span>
            </button>
          );
        })}
        <div className="relative">
          <button
            type="button"
            onClick={() => setReactPickerFor((prev) => (prev === cid ? null : cid))}
            title="Add reaction"
            aria-label="Add reaction"
            className="p-1 rounded-full text-slate-300 hover:text-amber-500 hover:bg-amber-50 transition opacity-0 group-hover:opacity-100"
          >
            <SmilePlus className="w-3.5 h-3.5" />
          </button>
          {reactPickerFor === cid && (
            <div className="absolute left-0 bottom-full mb-1 z-20 flex items-center gap-0.5 bg-white border border-slate-200 rounded-full shadow-lg px-1.5 py-1">
              {REACTION_EMOJIS.map((emoji) => (
                <button
                  key={emoji}
                  type="button"
                  onClick={() => void handleReact(cid, emoji)}
                  className="p-1 rounded-full hover:bg-slate-100 text-[14px] leading-none transition"
                >
                  {emoji}
                </button>
              ))}
            </div>
          )}
        </div>
      </div>
    );
  };

  const renderComment = (c: any, isReply = false) => {
    const isMe = authorOf(c) === String(currentUserId);
    const cid = uidOf(c);
    const avatarText = authorOf(c) ? authorOf(c).slice(-4).toUpperCase() : '?';
    const kids = isReply ? [] : repliesOf(cid);
    const isEditing = editingId === cid;

    return (
      <div key={cid}>
        <div className="group flex gap-2.5 p-3 bg-slate-50 border border-slate-100 rounded-xl transition-colors hover:bg-slate-100/50">
          <div className={`w-7 h-7 rounded-full flex-shrink-0 flex items-center justify-center text-[10px] font-bold text-white ${getAvatarColor(authorOf(c))}`}>
            {avatarText}
          </div>
          <div className="flex-1 min-w-0">
            <div className="flex items-center justify-between mb-1">
              <div className="flex items-center gap-2">
                <span className="font-semibold text-slate-700">
                  {isMe ? 'You' : 'Team Member'}
                </span>
                <span className="text-[10px] text-slate-400">
                  {formatRelativeTime(c.createdAt)}
                </span>
                {c.updatedAt && c.updatedAt !== c.createdAt && (
                  <span className="text-[10px] text-slate-400 italic">(edited)</span>
                )}
              </div>
              <div className="flex items-center gap-0.5 opacity-0 group-hover:opacity-100 transition-opacity">
                {!isReply && (
                  <button
                    type="button"
                    onClick={() => {
                      setReplyTo((prev) => (prev === cid ? null : cid));
                      setReplyDraft('');
                    }}
                    className="p-1 text-slate-400 hover:text-[#0C66E4] transition-all rounded hover:bg-blue-50"
                    title="Reply"
                  >
                    <Reply className="w-3.5 h-3.5" />
                  </button>
                )}
                {isMe && !c.isOptimistic && (
                  <>
                    <button
                      type="button"
                      onClick={() => {
                        setEditingId(cid);
                        setEditDraft(c.body || '');
                      }}
                      className="p-1 text-slate-400 hover:text-[#0C66E4] transition-all rounded hover:bg-blue-50"
                      title="Edit comment"
                    >
                      <Pencil className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => handleDelete(cid)}
                      className="p-1 text-slate-400 hover:text-rose-600 transition-all rounded hover:bg-rose-50"
                      title="Delete comment"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </>
                )}
              </div>
            </div>
            {isEditing ? (
              <div className="space-y-1.5">
                <textarea
                  value={editDraft}
                  onChange={(e) => setEditDraft(e.target.value)}
                  rows={3}
                  autoFocus
                  className="w-full bg-white border border-[#0C66E4] rounded-lg p-2 text-[12px] text-slate-800 focus:outline-none resize-y"
                />
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => void handleEdit(cid)}
                    disabled={!editDraft.trim()}
                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-[#0C66E4] text-white text-[12px] font-bold disabled:opacity-50 transition"
                  >
                    <Check className="w-3 h-3" /> Save
                  </button>
                  <button
                    type="button"
                    onClick={() => setEditingId(null)}
                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[12px] font-semibold text-slate-500 hover:bg-slate-200/60 transition"
                  >
                    <X className="w-3 h-3" /> Cancel
                  </button>
                </div>
              </div>
            ) : (
              <>
                <div className={`text-slate-800 whitespace-pre-wrap break-words ${c.isOptimistic ? 'opacity-60' : ''}`}>
                  {renderCommentBody(c.body)}
                </div>
                {!c.isOptimistic && renderReactions(c)}
              </>
            )}
          </div>
        </div>

        {/* Replies */}
        {kids.length > 0 && (
          <div className="ml-6 sm:ml-9 mt-1.5 space-y-1.5 border-l-2 border-slate-100 pl-2.5">
            {kids.map((kid) => renderComment(kid, true))}
          </div>
        )}

        {/* Reply box */}
        {replyTo === cid && (
          <div className="ml-6 sm:ml-9 mt-1.5 flex items-start gap-2">
            <input
              value={replyDraft}
              onChange={(e) => setReplyDraft(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter' && !e.shiftKey) {
                  e.preventDefault();
                  void handleReply(cid);
                }
                if (e.key === 'Escape') setReplyTo(null);
              }}
              placeholder={`Reply…`}
              autoFocus
              disabled={sendingReply}
              className="flex-1 bg-white border border-slate-200 rounded-xl px-3 py-2 text-[12px] text-slate-800 placeholder-slate-400 focus:outline-none focus:border-primary"
            />
            <button
              type="button"
              onClick={() => void handleReply(cid)}
              disabled={!replyDraft.trim() || sendingReply}
              className="px-3 py-2 bg-primary hover:bg-primary-hover disabled:opacity-40 text-white rounded-xl text-[12px] font-semibold transition"
            >
              {sendingReply ? '…' : 'Reply'}
            </button>
          </div>
        )}
      </div>
    );
  };

  const body = (
    <>
      <div className="space-y-3 max-h-64 overflow-y-auto pr-1 text-[12px]">
        {loading ? (
          <>
            <div className="animate-pulse flex gap-2.5 p-3 bg-slate-50 border border-slate-100 rounded-xl">
              <div className="w-7 h-7 rounded-full bg-slate-200 flex-shrink-0"></div>
              <div className="flex-1 space-y-2 py-1">
                <div className="h-2 bg-slate-200 rounded w-1/4"></div>
                <div className="h-2 bg-slate-200 rounded w-3/4"></div>
              </div>
            </div>
            <div className="animate-pulse flex gap-2.5 p-3 bg-slate-50 border border-slate-100 rounded-xl">
              <div className="w-7 h-7 rounded-full bg-slate-200 flex-shrink-0"></div>
              <div className="flex-1 space-y-2 py-1">
                <div className="h-2 bg-slate-200 rounded w-1/4"></div>
                <div className="h-2 bg-slate-200 rounded w-1/2"></div>
              </div>
            </div>
          </>
        ) : comments.length === 0 ? (
          <div className="text-center py-6 bg-slate-50 border border-slate-100 rounded-xl">
            <MessageSquare className="w-6 h-6 text-slate-300 mx-auto mb-2" />
            <p className="text-[12px] text-slate-400 font-medium">No comments yet.</p>
            <p className="text-[12px] text-slate-400 mt-0.5">Start the conversation below.</p>
          </div>
        ) : (
          topLevel.map((c) => renderComment(c))
        )}
      </div>

      <form onSubmit={handleAddComment} className="flex flex-col gap-2 pt-2">
        {(focused || newComment) && (
          <div className="flex flex-wrap gap-1.5">
            {['Who is working on this…?', 'Can I get more info…?', 'Status update…'].map((chip) => (
              <button
                key={chip}
                type="button"
                onClick={() => insertChip(chip)}
                className="px-2.5 py-1 rounded-lg border border-slate-200 bg-white hover:border-[#0C66E4] hover:text-[#0C66E4] text-[12px] font-medium text-slate-500 transition"
              >
                {chip}
              </button>
            ))}
          </div>
        )}
        <div className="flex gap-2 items-end">
          <div className="flex-1 relative">
            <textarea
              ref={textareaRef}
              data-comment-input
              value={newComment}
              onFocus={() => {
                setFocused(true);
                if (!kai && !kaiAuto.current && !newComment.trim()) {
                  kaiAuto.current = true;
                  void runCommentKai();
                }
              }}
              onBlur={() => setFocused(false)}
              onChange={(e) => {
                setNewComment(e.target.value);
                e.target.style.height = 'auto';
                e.target.style.height = `${Math.min(e.target.scrollHeight, 100)}px`;
              }}
              onKeyDown={handleKeyDown}
              placeholder="Add a comment... use @username to mention"
              className="w-full bg-slate-50 border border-slate-200 rounded-xl pl-3 pr-14 py-2.5 text-[12px] text-slate-800 focus:outline-none focus:border-primary focus:bg-white resize-none min-h-[40px] max-h-[100px]"
              rows={1}
            />
            <button
              type="button"
              disabled={attaching}
              onClick={() => fileInputRef.current?.click()}
              className="absolute right-2 top-2.5 p-1 text-slate-400 hover:text-primary transition rounded-lg hover:bg-slate-200/50"
              title="Attach file or screenshot"
            >
              {attaching ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin text-primary" />
              ) : (
                <Paperclip className="w-3.5 h-3.5" />
              )}
            </button>
            <button
              type="button"
              onClick={() => void runCommentKai()}
              title="Ask Mako to draft a comment"
              className="absolute right-9 top-2.5 p-1 text-slate-400 hover:text-[#0C66E4] transition rounded-lg hover:bg-slate-200/50"
            >
              <img src="/brand/kai-logo-black.png" alt="Mako" className="w-3.5 h-3.5 object-contain" />
            </button>
            <input
              ref={fileInputRef}
              type="file"
              onChange={handleAttachFile}
              className="hidden"
              accept="image/png,image/jpeg,image/webp,image/gif,application/pdf"
            />
          </div>
          <button
            type="submit"
            disabled={!newComment.trim() || isSending}
            className="px-3 py-2.5 h-[40px] bg-primary hover:bg-primary-hover disabled:opacity-40 text-white rounded-xl text-[12px] font-semibold flex items-center justify-center gap-1.5 transition min-w-[70px]"
          >
            {isSending ? (
              <Loader2 className="w-3.5 h-3.5 animate-spin" />
            ) : (
              <>
                <Send className="w-3.5 h-3.5" />
                <span>Send</span>
              </>
            )}
          </button>
        </div>
        {kai?.loading && (
          <div className="flex items-center gap-2 px-3 py-2 rounded-xl bg-gradient-to-r from-[#EFF4FF] via-[#F5F0FF] to-[#EFF4FF] border border-[#C9D4FE] shadow-[0_0_22px_rgba(99,102,241,0.45)] animate-pulse">
            <img src="/brand/kai-logo-black.png" alt="Kai" className="w-4 h-4 object-contain shrink-0" />
            <span className="text-[11px] font-bold text-[#4338CA]">Kai is drafting a comment…</span>
            <Loader2 className="w-3.5 h-3.5 animate-spin text-[#6366F1] shrink-0" />
          </div>
        )}
        {kai && !kai.loading && kai.error && (
          <div className="flex items-center gap-2 px-3 py-2 rounded-xl bg-rose-50 border border-rose-200 text-[12px] font-medium text-rose-700">
            <span className="flex-1 truncate">{kai.error}</span>
            <button type="button" onClick={() => void runCommentKai()} className="font-bold underline shrink-0">
              Retry
            </button>
            <button type="button" onClick={() => setKai(null)} className="font-bold underline shrink-0">
              Dismiss
            </button>
          </div>
        )}
        {kai?.ready && (
          <div className="flex items-center gap-2 px-3 py-1.5 rounded-xl bg-gradient-to-r from-[#EFF4FF] via-[#F5F0FF] to-[#EFF4FF] border border-[#C9D4FE]">
            <img src="/brand/kai-logo-black.png" alt="Kai" className="w-4 h-4 object-contain shrink-0" />
            <span className="flex-1 text-[11px] font-bold text-[#4338CA]">Kai drafted this comment — edit freely, then Send</span>
            <button
              type="button"
              onClick={() => void runCommentKai()}
              className="px-2.5 py-1 rounded-lg text-[11px] font-semibold text-[#4338CA] hover:bg-white/70 transition"
            >
              Refine
            </button>
            <button
              type="button"
              onClick={discardCommentKai}
              className="px-2.5 py-1 rounded-lg text-[11px] font-semibold text-slate-500 hover:bg-white/70 transition"
            >
              Discard
            </button>
          </div>
        )}
        <div className="text-[10px] text-slate-400 text-right">
          Pro tip: press <kbd className="font-sans font-semibold border border-slate-200 rounded px-1 py-0.5 bg-slate-50">M</kbd> to comment
        </div>
      </form>
    </>
  );

  if (bare) return <div className="flex flex-col space-y-4 w-full">{body}</div>;

  return (
    <div className="border-t border-slate-100 pt-5 flex flex-col space-y-4 w-full">
      <h4 className="text-[12px] font-bold text-slate-800 flex items-center gap-2">
        <MessageSquare className="w-3.5 h-3.5 text-primary" />
        <span>Discussion &amp; Activity</span>
        <span className="text-slate-400 font-normal">({comments.length})</span>
      </h4>
      {body}
    </div>
  );
}
