'use client';

import React, { useState, useEffect, useRef } from 'react';
import { Send, Trash2, MessageSquare, Loader2, Paperclip } from 'lucide-react';

interface TaskCommentsProps {
  taskId: string;
  currentUserId: string;
}

const COLORS = [
  'bg-rose-500', 'bg-blue-500', 'bg-green-500', 'bg-amber-500', 
  'bg-purple-500', 'bg-pink-500', 'bg-indigo-500', 'bg-teal-500'
];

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

export function TaskComments({ taskId, currentUserId }: TaskCommentsProps) {
  const [comments, setComments] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [newComment, setNewComment] = useState('');
  const [isSending, setIsSending] = useState(false);
  const [attaching, setAttaching] = useState(false);
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    fetchComments();
  }, [taskId]);

  const fetchComments = async () => {
    try {
      setLoading(true);
      const res = await fetch(`/api/v1/tasks/${taskId}/comments`);
      if (res.ok) {
        const json = await res.json();
        setComments(json.data || []);
      }
    } catch {
      // Ignore
    } finally {
      setLoading(false);
    }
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
    setIsSending(true);
    
    if (textareaRef.current) {
      textareaRef.current.style.height = 'auto';
    }

    try {
      const res = await fetch(`/api/v1/tasks/${taskId}/comments`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ body: bodyText }),
      });
      if (res.ok) {
        const json = await res.json();
        setComments((prev) => prev.map(c => c.id === tempId ? json.data : c));
      } else {
        setComments((prev) => prev.filter(c => c.id !== tempId));
      }
    } catch {
      setComments((prev) => prev.filter(c => c.id !== tempId));
    } finally {
      setIsSending(false);
    }
  };

  const handleDelete = async (commentId: string) => {
    // Optimistic delete
    const previousComments = [...comments];
    setComments(comments.filter(c => (c.id || c._id) !== commentId));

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

  return (
    <div className="border-t border-slate-100 pt-5 flex flex-col space-y-4 w-full">
      <h4 className="text-xs font-bold text-slate-800 flex items-center gap-2">
        <MessageSquare className="w-3.5 h-3.5 text-primary" />
        <span>Discussion &amp; Activity</span>
        <span className="text-slate-400 font-normal">({comments.length})</span>
      </h4>

      <div className="space-y-3 max-h-64 overflow-y-auto pr-1 text-xs">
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
            <p className="text-xs text-slate-400 font-medium">No comments yet.</p>
            <p className="text-[11px] text-slate-400 mt-0.5">Start the conversation below.</p>
          </div>
        ) : (
          comments.map((c) => {
            const isMe = c.authorId === currentUserId;
            const cid = c.id || c._id;
            const avatarText = c.authorId ? c.authorId.slice(-4).toUpperCase() : '?';
            
            return (
              <div key={cid} className="group flex gap-2.5 p-3 bg-slate-50 border border-slate-100 rounded-xl transition-colors hover:bg-slate-100/50">
                <div className={`w-7 h-7 rounded-full flex-shrink-0 flex items-center justify-center text-[10px] font-bold text-white ${getAvatarColor(c.authorId)}`}>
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
                    </div>
                    {isMe && !c.isOptimistic && (
                      <button
                        type="button"
                        onClick={() => handleDelete(cid)}
                        className="opacity-0 group-hover:opacity-100 p-1 text-slate-400 hover:text-rose-600 transition-all rounded hover:bg-rose-50"
                        title="Delete comment"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>
                  <div className={`text-slate-800 whitespace-pre-wrap break-words ${c.isOptimistic ? 'opacity-60' : ''}`}>
                    {renderCommentBody(c.body)}
                  </div>
                </div>
              </div>
            );
          })
        )}
      </div>

      <form onSubmit={handleAddComment} className="flex flex-col gap-2 pt-2">
        <div className="flex gap-2 items-end">
          <div className="flex-1 relative">
            <textarea
              ref={textareaRef}
              value={newComment}
              onChange={(e) => {
                setNewComment(e.target.value);
                e.target.style.height = 'auto';
                e.target.style.height = `${Math.min(e.target.scrollHeight, 100)}px`;
              }}
              onKeyDown={handleKeyDown}
              placeholder="Add a comment... use @username to mention"
              className="w-full bg-slate-50 border border-slate-200 rounded-xl pl-3 pr-8 py-2.5 text-xs text-slate-800 focus:outline-none focus:border-primary focus:bg-white resize-none min-h-[40px] max-h-[100px]"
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
            className="px-3 py-2.5 h-[40px] bg-primary hover:bg-primary-hover disabled:opacity-40 text-white rounded-xl text-xs font-semibold flex items-center justify-center gap-1.5 transition min-w-[70px]"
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
        <div className="text-[10px] text-slate-400 text-right">
          Pro tip: press <kbd className="font-sans font-semibold border border-slate-200 rounded px-1 py-0.5 bg-slate-50">Cmd + Enter</kbd> to send
        </div>
      </form>
    </div>
  );
}
