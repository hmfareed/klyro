'use client';

import React, { useState, useRef, useEffect, useCallback } from 'react';
import {
  Sparkles, Send, Loader2, Trash2, Plus, MessageSquare,
  AlertCircle, Calendar, ListTodo, FileText, Search,
  ChevronRight, Bot, User, Paperclip, Clock, ArrowRight,
  Folder, X, TrendingUp, LayoutGrid, ChevronDown,
  Check, Menu, SquarePen, PenSquare, Mic, Square,
  Volume2, VolumeX, Radio, Zap,
} from 'lucide-react';
import type { AiChatResponse, AiConversationSummary, AiMessageRecord, AiEventDraft, AiTaskDraft, AiAttachmentMeta } from '@klyro/types';
import { SharkAvatar } from './SharkAvatar';

interface ChatMessage {
  id: string; role: 'user' | 'assistant'; content: string; intent?: string;
  citations?: AiChatResponse['citations']; eventDraft?: AiEventDraft | null;
  scheduledMeeting?: any | null; isScheduling?: boolean; scheduleError?: string | null;
  taskDraft?: AiTaskDraft | null; createdTask?: any | null; isCreatingTask?: boolean; createTaskError?: string | null;
  attachments?: AiAttachmentMeta[];
  createdAt: string; isLoading?: boolean;
}
interface PendingAttachment {
  id: string;
  file: File;
  name: string;
  size: number;
  mimeType: string;
  text?: string;
  truncated?: boolean;
  status: 'uploading' | 'ready' | 'error';
  error?: string;
}
const MAX_FILES = 5;
const ATTACH_ACCEPT = '.txt,.md,.markdown,.json,.csv,.tsv,.yaml,.yml,.xml,.js,.ts,.jsx,.tsx,.py,.go,.rs,.java,.cpp,.c,.h,.css,.html,.sql,.sh,.pdf,image/*';
function formatSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}
function cleanTextForSpeech(text: string): string {
  if (!text) return '';
  return text
    .replace(/```[\s\S]*?```/g, ' Here is the code. ')
    .replace(/`([^`]+)`/g, '$1')
    .replace(/\[([^\]]+)\]\([^)]+\)/g, '$1')
    .replace(/https?:\/\/\S+/g, '')
    .replace(/^#{1,6}\s+/gm, '')
    .replace(/[*_]{1,3}([^*_]+)[*_]{1,3}/g, '$1')
    .replace(/^[•\-\*]\s+/gm, '')
    .replace(/^\d+\.\s+/gm, '')
    .replace(/^>\s+/gm, '')
    .replace(/\|[^|\n]+\|/g, '')
    .replace(/\n+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}
interface MakoFullscreenPageProps {
  workspaceId: string; projectId?: string; onClose: () => void;
  onMeetingScheduled?: (meeting: any) => void;
  onTaskCreated?: (task: any) => void;
}
function formatRelativeTime(iso: string): string {
  const d = new Date(iso), diff = Date.now() - d.getTime();
  const m = Math.floor(diff/60000), h = Math.floor(diff/3600000), dy = Math.floor(diff/86400000);
  if (m < 1) return 'Just now'; if (m < 60) return `${m}m ago`;
  if (h < 24) return `${h}h ago`; if (dy === 1) return 'Yesterday'; return `${dy}d ago`;
}
function groupByDate(convs: AiConversationSummary[]): { label: string; items: AiConversationSummary[] }[] {
  const now = new Date(), today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const yest = new Date(today.getTime()-86400000), week = new Date(today.getTime()-7*86400000), month = new Date(today.getTime()-30*86400000);
  const gs = [{label:'Today',items:[]},{label:'Yesterday',items:[]},{label:'Previous 7 days',items:[]},{label:'Previous 30 days',items:[]},{label:'Older',items:[]}] as {label:string;items:AiConversationSummary[]}[];
  for (const c of convs) {
    const cd = new Date(c.updatedAt), cday = new Date(cd.getFullYear(), cd.getMonth(), cd.getDate());
    if (cday >= today) gs[0].items.push(c); else if (cday >= yest) gs[1].items.push(c);
    else if (cday >= week) gs[2].items.push(c); else if (cday >= month) gs[3].items.push(c); else gs[4].items.push(c);
  }
  return gs.filter(g => g.items.length > 0);
}
const INTENT_META: Record<string,{label:string;icon:React.ElementType;color:string}> = {
  project_summary:{label:'Project Summary',icon:TrendingUp,color:'text-purple-500'},
  blockers:{label:'Blockers',icon:AlertCircle,color:'text-red-500'},
  standup:{label:'Standup',icon:Calendar,color:'text-blue-500'},
  sprint_digest:{label:'Sprint Digest',icon:Zap,color:'text-amber-500'},
  task_breakdown:{label:'Task Breakdown',icon:ListTodo,color:'text-emerald-500'},
  writing_assist:{label:'Writing',icon:FileText,color:'text-amber-500'},
  release_notes:{label:'Release Notes',icon:Sparkles,color:'text-indigo-500'},
  task_search:{label:'Search',icon:Search,color:'text-cyan-500'},
  schedule_event:{label:'Calendar Schedule',icon:Calendar,color:'text-purple-600'},
  create_task:{label:'Task Proposal',icon:ListTodo,color:'text-emerald-500'},
  freeform:{label:'Mako',icon:Sparkles,color:'text-violet-500'},
};
const CARDS = [
  {title:'Summarize project',desc:'Get a quick overview of progress and recent updates.',prompt:'Summarize the current project progress',icon:FileText,bg:'bg-blue-50 dark:bg-blue-950/40',ic:'text-blue-600 dark:text-blue-400'},
  {title:'Sprint digest & health',desc:'Analyze sprint burndown, velocity and rollover risks.',prompt:'Give me a sprint digest and burndown health report',icon:Zap,bg:'bg-amber-50 dark:bg-amber-950/40',ic:'text-amber-500 dark:text-amber-400'},
  {title:'Schedule team sync',desc:'Book a meeting or standup on your calendar.',prompt:'Schedule a 30-minute team sync for tomorrow at 2 PM',icon:Calendar,bg:'bg-purple-50 dark:bg-purple-950/40',ic:'text-purple-600 dark:text-purple-400'},
  {title:'Find blockers',desc:"Detect issues and risks slowing down your team.",prompt:'What is currently blocked or at risk?',icon:AlertCircle,bg:'bg-red-50 dark:bg-red-950/40',ic:'text-red-500 dark:text-red-400'},
  {title:'Draft release notes',desc:'Turn changes into clear release notes.',prompt:'Generate release notes for completed work',icon:Sparkles,bg:'bg-emerald-50 dark:bg-emerald-950/40',ic:'text-emerald-600 dark:text-emerald-400'},
];
type MdBlock = {type:'code';lang:string;body:string}|{type:'lines';lines:string[]};
function parseBlocks(content: string): MdBlock[] {
  const blocks: MdBlock[] = [], raw = content.split('\n'); let i = 0, lb: string[] = [];
  while (i < raw.length) {
    const fm = raw[i].match(/^```(\w*)$/);
    if (fm) {
      if (lb.length) { blocks.push({type:'lines',lines:lb}); lb=[]; }
      const lang = fm[1]||'text', body: string[] = []; i++;
      while (i<raw.length && !raw[i].match(/^```$/)) { body.push(raw[i]); i++; }
      blocks.push({type:'code',lang,body:body.join('\n')});
    } else { lb.push(raw[i]); } i++;
  }
  if (lb.length) blocks.push({type:'lines',lines:lb}); return blocks;
}
function ri(t: string): string {
  return t.replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;')
    .replace(/\*\*(.+?)\*\*/g,'<strong>$1</strong>').replace(/_(.+?)_/g,'<em>$1</em>')
    .replace(/`(.+?)`/g,'<code class="px-1 py-0.5 bg-slate-100 dark:bg-slate-800 rounded text-[10px] font-mono">$1</code>');
}
function RenderLines({ lines: rl }: { lines: string[] }) {
  const el: React.ReactNode[] = []; let i = 0;
  while (i < rl.length) {
    const line = rl[i];
    if (!line.trim()) { el.push(<div key={i} className="h-1.5"/>); i++; continue; }
    const h3=line.match(/^###\s+(.*)/),h2=line.match(/^##\s+(.*)/),h1=line.match(/^#\s+(.*)/);
    if (h3){el.push(<p key={i} className="font-bold text-slate-900 dark:text-zinc-100 mt-2 text-xs" dangerouslySetInnerHTML={{__html:ri(h3[1])}}/>);i++;continue;}
    if (h2){el.push(<p key={i} className="font-bold text-slate-900 dark:text-zinc-100 mt-3 text-[13px]" dangerouslySetInnerHTML={{__html:ri(h2[1])}}/>);i++;continue;}
    if (h1){el.push(<p key={i} className="font-bold text-slate-900 dark:text-zinc-100 mt-3 text-sm" dangerouslySetInnerHTML={{__html:ri(h1[1])}}/>);i++;continue;}
    if (line.match(/^\d+\.\s+(.*)/)) {
      const its:string[]=[];
      while(i<rl.length&&rl[i].match(/^\d+\.\s+(.*)/)){its.push(rl[i].match(/^\d+\.\s+(.*)/)?.[1]??'');i++;}
      el.push(<ol key={'ol'+i} className="list-decimal list-inside space-y-0.5 pl-1">{its.map((t,j)=><li key={j} className="text-sm leading-relaxed" dangerouslySetInnerHTML={{__html:ri(t)}}/>)}</ol>);continue;
    }
    if (line.match(/^[-*]\s+(.*)/)) {
      const its:string[]=[];
      while(i<rl.length&&rl[i].match(/^[-*]\s+(.*)/)){its.push(rl[i].match(/^[-*]\s+(.*)/)?.[1]??'');i++;}
      el.push(<ul key={'ul'+i} className="space-y-0.5 pl-1">{its.map((t,j)=><li key={j} className="flex gap-1.5 items-start text-sm leading-relaxed"><span className="text-violet-400 mt-0.5 shrink-0">•</span><span dangerouslySetInnerHTML={{__html:ri(t)}}/></li>)}</ul>);continue;
    }
    el.push(<p key={i} className="text-sm leading-relaxed" dangerouslySetInnerHTML={{__html:ri(line)}}/>); i++;
  }
  return <>{el}</>;
}
function RenderMessage({content}:{content:string}) {
  const blocks=parseBlocks(content);
  return (<div className="space-y-2">{blocks.map((b,i)=>b.type==='code'?(<div key={i} className="rounded-xl overflow-hidden border border-slate-200 dark:border-slate-700">{b.lang&&b.lang!=='text'&&(<div className="px-4 py-1.5 bg-slate-100 dark:bg-slate-800 text-[10px] font-mono font-bold text-slate-500 border-b border-slate-200 dark:border-slate-700">{b.lang}</div>)}<pre className="p-4 bg-slate-50 dark:bg-slate-900 overflow-x-auto"><code className="text-[12px] font-mono text-slate-800 dark:text-zinc-200 whitespace-pre">{b.body}</code></pre></div>):(<RenderLines key={i} lines={b.lines}/>))}</div>);
}
export function MakoFullscreenPage({workspaceId,projectId,onClose,onMeetingScheduled,onTaskCreated}:MakoFullscreenPageProps) {
  const [messages,setMessages]=useState<ChatMessage[]>([]);
  const [input,setInput]=useState('');
  const [isLoading,setIsLoading]=useState(false);
  const [conversationId,setConversationId]=useState<string|null>(null);
  const [conversations,setConversations]=useState<AiConversationSummary[]>([]);
  const [sidebarOpen,setSidebarOpen]=useState(true);
  const [selProjId,setSelProjId]=useState<string|undefined>(projectId);
  const [projects,setProjects]=useState<Array<{id:string;name:string;key?:string}>>([]);
  const [projDDOpen,setProjDDOpen]=useState(false);
  const [projAware,setProjAware]=useState(true);
  const projDDRef=useRef<HTMLDivElement>(null);
  const bottomRef=useRef<HTMLDivElement>(null);
  const inputRef=useRef<HTMLTextAreaElement>(null);
  const fileInputRef=useRef<HTMLInputElement>(null);
  const [pendingFiles,setPendingFiles]=useState<PendingAttachment[]>([]);

  // Voice synthesis & Live conversation mode
  const [soundEnabled, setSoundEnabled] = useState(true);
  const [liveMode, setLiveMode] = useState(false);
  const [isSpeaking, setIsSpeaking] = useState(false);
  const [speakingMessageId, setSpeakingMessageId] = useState<string | null>(null);

  // 3-second silence detection & Voice Activity Detection (VAD)
  const [hasSpoken, setHasSpoken] = useState(false);
  const [silenceCountdown, setSilenceCountdown] = useState<number | null>(null);

  const soundEnabledRef = useRef(true);
  const liveModeRef = useRef(false);
  const isSpeakingRef = useRef(false);
  const isLoadingRef = useRef(false);
  const listeningRef = useRef(false);
  const lastSpeechRef = useRef('');
  const currentUtteranceRef = useRef<SpeechSynthesisUtterance | null>(null);

  const hasSpokenRef = useRef(false);
  const silenceTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const countdownIntervalRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const lastVoiceTimeRef = useRef(0);
  const audioCtxRef = useRef<AudioContext | null>(null);
  const analyserRef = useRef<AnalyserNode | null>(null);
  const animFrameRef = useRef<number | null>(null);

  useEffect(() => { soundEnabledRef.current = soundEnabled; }, [soundEnabled]);
  useEffect(() => { liveModeRef.current = liveMode; }, [liveMode]);
  useEffect(() => { isSpeakingRef.current = isSpeaking; }, [isSpeaking]);
  useEffect(() => { isLoadingRef.current = isLoading; }, [isLoading]);

  useEffect(()=>{bottomRef.current?.scrollIntoView({behavior:'smooth'});},[messages]);
  useEffect(()=>{if(workspaceId)loadConvs();},[workspaceId]);
  useEffect(()=>{
    if(!workspaceId)return; let m=true;
    fetch(`/api/v1/workspaces/${workspaceId}/projects`).then(r=>r.ok?r.json():null).then(j=>{
      if(!j||!m)return;
      const items=Array.isArray(j)?j:j.data||[];
      setProjects(items.map((p:any)=>({id:p.id||p._id?.toString()||String(p._id),name:p.name||'Untitled project',key:p.key||''})));
    }).catch(()=>{});
    return()=>{m=false;};
  },[workspaceId]);
  useEffect(()=>{
    const h=(e:MouseEvent)=>{if(projDDRef.current&&!projDDRef.current.contains(e.target as Node))setProjDDOpen(false);};
    document.addEventListener('mousedown',h); return()=>document.removeEventListener('mousedown',h);
  },[]);

  useEffect(()=>{
    const onKeyDown=(e:KeyboardEvent)=>{if(e.key==='Escape')onClose();};
    window.addEventListener('keydown',onKeyDown);
    return()=>window.removeEventListener('keydown',onKeyDown);
  },[onClose]);

  const curProj=projects.find(p=>p.id===selProjId);
  const loadConvs=useCallback(async()=>{
    try{const u=`/api/v1/ai/conversations?workspaceId=${workspaceId}&limit=50`;
    const r=await fetch(u);if(r.ok){const j=await r.json();setConversations(j.data||[]);}}catch{}
  },[workspaceId]);

  const loadConv=async(id:string)=>{
    try{const r=await fetch(`/api/v1/ai/conversations/${id}`);if(!r.ok)return;
    const j=await r.json();const data=j.data as{conversation:AiConversationSummary;messages:AiMessageRecord[]};
    setConversationId(id);
    setMessages(data.messages.map(m=>({
      id:m.id,role:m.role,content:m.content,intent:m.intent,
      citations:m.citations as AiChatResponse['citations'],
      eventDraft:m.eventDraft,scheduledMeeting:m.scheduledMeeting,
      taskDraft:m.taskDraft || null,createdTask:m.createdTask || null,
      attachments:m.attachments,createdAt:m.createdAt
    })));}catch{}
  };
  const delConv=async(id:string,e:React.MouseEvent)=>{
    e.stopPropagation();
    try{await fetch(`/api/v1/ai/conversations/${id}`,{method:'DELETE'});
    setConversations(prev=>prev.filter(c=>c.id!==id));if(conversationId===id)newChat();}catch{}
  };
  const newChat=()=>{
    stopSpeaking();
    if(silenceTimerRef.current){clearTimeout(silenceTimerRef.current);silenceTimerRef.current=null;}
    if(countdownIntervalRef.current){clearInterval(countdownIntervalRef.current);countdownIntervalRef.current=null;}
    setSilenceCountdown(null);
    setMessages([]);setConversationId(null);setInput('');setPendingFiles([]);setTimeout(()=>inputRef.current?.focus(),100);
  };
  const confirmMtg=async(msgId:string,draft:AiEventDraft)=>{
    if(!workspaceId)return;
    setMessages(prev=>prev.map(m=>m.id===msgId?{...m,isScheduling:true,scheduleError:null}:m));
    try{
      const agenda=(draft.agenda||[]).map((t,i)=>({id:`ag-${Date.now()}-${i}`,text:t,done:false,order:i}));
      const r=await fetch(`/api/v1/workspaces/${workspaceId}/meetings`,{method:'POST',headers:{'Content-Type':'application/json'},
        body:JSON.stringify({title:draft.title,projectId:draft.projectId||projectId||undefined,
          scheduledStart:draft.scheduledStart,scheduledEnd:draft.scheduledEnd,
          timezone:draft.timezone||Intl.DateTimeFormat().resolvedOptions().timeZone||'UTC',
          notes:draft.notes||'',agenda,participantIds:draft.participantIds||[]})});
      const j=await r.json();if(!r.ok)throw new Error(j.error?.message||j.error||'Failed');
      setMessages(prev=>prev.map(m=>m.id===msgId?{...m,isScheduling:false,scheduledMeeting:j.data}:m));
      try{onMeetingScheduled?.(j.data);}catch{}
    }catch(e:any){setMessages(prev=>prev.map(m=>m.id===msgId?{...m,isScheduling:false,scheduleError:e.message||'Failed'}:m));}
  };
  const confirmTask=async(msgId:string,draft:AiTaskDraft)=>{
    if(!workspaceId)return;
    setMessages(prev=>prev.map(m=>m.id===msgId?{...m,isCreatingTask:true,createTaskError:null}:m));
    try{
      const targetProj=draft.projectId||selProjId||projectId;
      const endpoint=targetProj?`/api/v1/projects/${targetProj}/tasks`:`/api/v1/workspaces/${workspaceId}/tasks`;
      const r=await fetch(endpoint,{
        method:'POST',
        headers:{'Content-Type':'application/json'},
        body:JSON.stringify({
          title:draft.title,
          description:draft.description||'',
          priority:draft.priority||'medium',
          dueDate:draft.dueDate||undefined,
          projectId:targetProj||undefined,
        })
      });
      const j=await r.json();if(!r.ok)throw new Error(j.error?.message||j.error||'Failed');
      setMessages(prev=>prev.map(m=>m.id===msgId?{...m,isCreatingTask:false,createdTask:j.data}:m));
      try{onTaskCreated?.(j.data);}catch{}
      try{
        fetch(`/api/v1/ai/messages/${msgId}`,{
          method:'PATCH',
          headers:{'Content-Type':'application/json'},
          body:JSON.stringify({createdTask:j.data}),
        }).catch(()=>{});
      }catch{}
    }catch(e:any){setMessages(prev=>prev.map(m=>m.id===msgId?{...m,isCreatingTask:false,createTaskError:e.message||'Failed'}:m));}
  };
  const attachFiles=async(fileList:FileList|File[])=>{
    const files=Array.from(fileList);
    if(!files.length)return;
    const available=MAX_FILES-pendingFiles.length;
    if(available<=0)return;
    const toAdd=files.slice(0,available);
    const initialItems:PendingAttachment[]=toAdd.map(f=>({
      id:`att-${Date.now()}-${Math.random().toString(36).slice(2,7)}`,
      file:f,
      name:f.name,
      size:f.size,
      mimeType:f.type||'application/octet-stream',
      status:'uploading' as const,
    }));
    setPendingFiles(prev=>[...prev,...initialItems]);
    for(const item of initialItems){
      try{
        const fd=new FormData();
        fd.append('file',item.file);
        const res=await fetch('/api/v1/ai/attachments',{method:'POST',body:fd});
        const json=await res.json().catch(()=>({}));
        if(!res.ok)throw new Error(json.error?.message||json.error||'Failed to read file');
        setPendingFiles(prev=>prev.map(p=>p.id===item.id?{
          ...p,
          status:'ready' as const,
          text:json.data?.text||'',
          truncated:json.data?.truncated||false,
          size:json.data?.size||item.size,
        }:p));
      }catch(err:any){
        setPendingFiles(prev=>prev.map(p=>p.id===item.id?{
          ...p,
          status:'error' as const,
          error:err.message||'Failed to read file',
        }:p));
      }
    }
  };
  const removePending=(id:string)=>{setPendingFiles(prev=>prev.filter(p=>p.id!==id));};
  // Voice synthesis (Text-to-speech)
  useEffect(() => {
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      try { window.speechSynthesis.getVoices(); } catch {}
      window.speechSynthesis.onvoiceschanged = () => {
        try { window.speechSynthesis.getVoices(); } catch {}
      };
    }
    return () => {
      if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
        try { window.speechSynthesis.cancel(); } catch {}
      }
    };
  }, []);

  const getPreferredVoice = useCallback((): SpeechSynthesisVoice | null => {
    if (typeof window === 'undefined' || !('speechSynthesis' in window)) return null;
    const voices = window.speechSynthesis.getVoices();
    if (!voices.length) return null;
    return (
      voices.find(v => v.lang.startsWith('en') && (v.name.includes('Natural') || v.name.includes('Google') || v.name.includes('Jenny') || v.name.includes('Samantha') || v.name.includes('Online'))) ||
      voices.find(v => v.lang.startsWith('en-US')) ||
      voices.find(v => v.lang.startsWith('en')) ||
      voices[0] ||
      null
    );
  }, []);

  const stopSpeaking = useCallback(() => {
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      try { window.speechSynthesis.cancel(); } catch {}
    }
    setIsSpeaking(false);
    setSpeakingMessageId(null);
    currentUtteranceRef.current = null;
  }, []);

  const speak = useCallback((text: string, onFinish?: () => void) => {
    if (typeof window === 'undefined' || !('speechSynthesis' in window)) {
      onFinish?.();
      return;
    }
    stopSpeaking();
    const cleaned = cleanTextForSpeech(text);
    if (!cleaned) {
      onFinish?.();
      return;
    }
    try {
      const utter = new SpeechSynthesisUtterance(cleaned);
      utter.rate = 1.05;
      utter.pitch = 1.0;
      const voice = getPreferredVoice();
      if (voice) utter.voice = voice;

      utter.onstart = () => {
        setIsSpeaking(true);
      };
      utter.onend = () => {
        setIsSpeaking(false);
        setSpeakingMessageId(null);
        currentUtteranceRef.current = null;
        onFinish?.();
      };
      utter.onerror = () => {
        setIsSpeaking(false);
        setSpeakingMessageId(null);
        currentUtteranceRef.current = null;
        onFinish?.();
      };

      currentUtteranceRef.current = utter;
      window.speechSynthesis.speak(utter);
    } catch {
      setIsSpeaking(false);
      onFinish?.();
    }
  }, [stopSpeaking, getPreferredVoice]);

  const replayMessage = (id: string, content: string) => {
    if (speakingMessageId === id) {
      stopSpeaking();
      return;
    }
    stopSpeaking();
    setSpeakingMessageId(id);
    speak(content, () => {
      setSpeakingMessageId(null);
    });
  };

  const send = async (txt?: string) => {
    stopSpeaking();
    clearSilenceTimers();
    const readyFiles = pendingFiles.filter(f => f.status === 'ready' && f.text);
    const text = (txt ?? input).trim();
    if ((!text && readyFiles.length === 0) || isLoading || pendingFiles.some(f => f.status === 'uploading')) return;
    const sentMessageText = text || (readyFiles.length ? `Analyze the attached file${readyFiles.length > 1 ? 's' : ''}` : '');
    cancelVoiceRef.current = true;
    try { if (recorderRef.current?.state === 'recording') recorderRef.current.stop(); } catch {}
    setInput('');
    const currentAttachments: AiAttachmentMeta[] = readyFiles.map(f => ({
      name: f.name,
      mimeType: f.mimeType,
      size: f.size,
    }));
    setPendingFiles([]);
    const um: ChatMessage = { id: `u-${Date.now()}`, role: 'user', content: sentMessageText, attachments: currentAttachments.length > 0 ? currentAttachments : undefined, createdAt: new Date().toISOString() };
    const lm: ChatMessage = { id: `l-${Date.now()}`, role: 'assistant', content: '', createdAt: new Date().toISOString(), isLoading: true };
    setMessages(prev => [...prev, um, lm]);
    setIsLoading(true);
    try {
      const r = await fetch('/api/v1/ai/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Accept: 'text/event-stream' },
        body: JSON.stringify({
          message: sentMessageText,
          workspaceId: workspaceId || undefined,
          projectId: selProjId || undefined,
          projectAware: projAware !== false,
          conversationId: conversationId || undefined,
          stream: true,
          attachments: readyFiles.map(f => ({
            name: f.name,
            mimeType: f.mimeType,
            size: f.size,
            text: f.text!,
          })),
        })
      });

      if (!r.ok) {
        const errJson = await r.json().catch(() => ({}));
        throw new Error(errJson.error?.message || errJson.error || `HTTP ${r.status}`);
      }

      let finalAnswer = '';
      const contentType = r.headers.get('content-type') || '';

      if (contentType.includes('text/event-stream') && r.body) {
        const reader = r.body.getReader();
        const decoder = new TextDecoder();
        let buffer = '';

        while (true) {
          const { done, value } = await reader.read();
          if (done) break;
          buffer += decoder.decode(value, { stream: true });
          const lines = buffer.split('\n');
          buffer = lines.pop() ?? '';

          for (const line of lines) {
            const trimmed = line.trim();
            if (!trimmed.startsWith('data:')) continue;
            const dataStr = trimmed.slice(5).trim();
            if (dataStr === '[DONE]') continue;
            try {
              const event = JSON.parse(dataStr);
              if (event.type === 'start') {
                if (event.intent) {
                  setMessages(prev => prev.map(m => m.id === lm.id ? { ...m, intent: event.intent } : m));
                }
              } else if (event.type === 'chunk') {
                finalAnswer += event.text;
                setMessages(prev => prev.map(m => m.id === lm.id ? { ...m, content: finalAnswer } : m));
              } else if (event.type === 'done') {
                finalAnswer = event.answer || finalAnswer;
                if (event.conversationId) setConversationId(event.conversationId);
                loadConvs();
                setMessages(prev => prev.map(m => m.id === lm.id ? {
                  id: event.messageId || m.id,
                  role: 'assistant' as const,
                  content: finalAnswer,
                  intent: event.intent,
                  citations: event.citations,
                  eventDraft: event.eventDraft,
                  taskDraft: event.taskDraft || null,
                  createdAt: event.createdAt || new Date().toISOString(),
                  isLoading: false,
                } : m));
              } else if (event.type === 'error') {
                throw new Error(event.error);
              }
            } catch (pErr: any) {
              if (pErr.message && !pErr.message.includes('JSON')) {
                throw pErr;
              }
            }
          }
        }
      } else {
        const j = await r.json();
        const data = j.data as AiChatResponse;
        finalAnswer = data.answer;
        if (!conversationId) setConversationId(data.conversationId);
        loadConvs();
        setMessages(prev => prev.map(m => m.isLoading ? {
          id: data.messageId,
          role: 'assistant' as const,
          content: data.answer,
          intent: data.intent,
          citations: data.citations,
          eventDraft: data.eventDraft,
          taskDraft: data.taskDraft || null,
          createdAt: new Date().toISOString(),
          isLoading: false
        } : m));
      }

      // Voice playback: speak back if sound is enabled or in live conversation mode
      if (finalAnswer && (soundEnabledRef.current || liveModeRef.current)) {
        speak(finalAnswer, () => {
          if (liveModeRef.current) {
            setTimeout(() => {
              if (liveModeRef.current && !isLoadingRef.current) {
                startListening();
              }
            }, 350);
          }
        });
      }
    } catch (e: any) {
      setMessages(prev => prev.map(m => m.isLoading ? {
        id: `e-${Date.now()}`,
        role: 'assistant' as const,
        content: `Sorry, I hit an error: ${e.message}`,
        createdAt: new Date().toISOString(),
        isLoading: false
      } : m));
    } finally {
      setIsLoading(false);
      setTimeout(() => inputRef.current?.focus(), 100);
    }
  };
  const onKey = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      send();
    }
  };

  // Voice input — supports both real-time browser speech recognition (zero-latency streaming)
  // and server-side transcription fallback via Gemini / Whisper.
  const [voiceSupported, setVoiceSupported] = useState(false);
  const [listening, setListening] = useState(false);
  const [transcribing, setTranscribing] = useState(false);
  const [recSeconds, setRecSeconds] = useState(0);
  const [voiceError, setVoiceError] = useState<string | null>(null);
  const recorderRef = useRef<MediaRecorder | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const recogRef = useRef<any>(null);
  const speechRecognizedRef = useRef(false);
  const voiceBaseRef = useRef('');
  const chunksRef = useRef<Blob[]>([]);
  const cancelVoiceRef = useRef(false);
  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const MAX_REC_SECONDS = 120;

  const clearSilenceTimers = useCallback(() => {
    if (silenceTimerRef.current) {
      clearTimeout(silenceTimerRef.current);
      silenceTimerRef.current = null;
    }
    if (countdownIntervalRef.current) {
      clearInterval(countdownIntervalRef.current);
      countdownIntervalRef.current = null;
    }
    setSilenceCountdown(null);
  }, []);

  const resetSilenceTimer = useCallback(() => {
    if (!hasSpokenRef.current || !listeningRef.current) return;
    clearSilenceTimers();

    let countdown = 3;
    setSilenceCountdown(3);

    countdownIntervalRef.current = setInterval(() => {
      // If voice activity was recorded within the last 600ms, pause/keep countdown refreshed at 3
      if (Date.now() - lastVoiceTimeRef.current < 600) {
        countdown = 3;
        setSilenceCountdown(3);
        return;
      }
      countdown -= 1;
      if (countdown <= 0) {
        if (countdownIntervalRef.current) {
          clearInterval(countdownIntervalRef.current);
          countdownIntervalRef.current = null;
        }
        setSilenceCountdown(null);
      } else {
        setSilenceCountdown(countdown);
      }
    }, 1000);

    silenceTimerRef.current = setTimeout(() => {
      clearSilenceTimers();
      if (listeningRef.current && hasSpokenRef.current && !isLoadingRef.current) {
        const textToSend = lastSpeechRef.current.trim() || inputRef.current?.value.trim() || '';
        stopVoice();
        if (textToSend) {
          send(textToSend);
        }
      }
    }, 3000);
  }, [clearSilenceTimers]);

  useEffect(() => {
    const w = typeof window !== 'undefined' ? (window as any) : null;
    const hasMedia = typeof navigator !== 'undefined' && !!navigator.mediaDevices?.getUserMedia;
    const hasSR = !!(w?.SpeechRecognition || w?.webkitSpeechRecognition);
    setVoiceSupported(hasMedia || hasSR);
    return () => {
      cancelVoiceRef.current = true;
      clearSilenceTimers();
      if (animFrameRef.current) cancelAnimationFrame(animFrameRef.current);
      if (audioCtxRef.current) {
        try { audioCtxRef.current.close(); } catch {}
      }
      try { recogRef.current?.abort(); } catch {}
      try { recorderRef.current?.stop(); } catch {}
      streamRef.current?.getTracks().forEach(t => t.stop());
      if (timerRef.current) clearInterval(timerRef.current);
    };
  }, [clearSilenceTimers]);

  const resizeInput = () => {
    const el = inputRef.current;
    if (el) { el.style.height = 'auto'; el.style.height = Math.min(el.scrollHeight, 160) + 'px'; }
  };

  const cleanupVoice = () => {
    clearSilenceTimers();
    if (timerRef.current) { clearInterval(timerRef.current); timerRef.current = null; }
    if (animFrameRef.current) { cancelAnimationFrame(animFrameRef.current); animFrameRef.current = null; }
    if (audioCtxRef.current) {
      try { audioCtxRef.current.close(); } catch {}
      audioCtxRef.current = null;
    }
    analyserRef.current = null;
    try { recogRef.current?.stop(); } catch {}
    recogRef.current = null;
    streamRef.current?.getTracks().forEach(t => t.stop());
    streamRef.current = null;
    recorderRef.current = null;
    setListening(false);
    listeningRef.current = false;
    setRecSeconds(0);
    setHasSpoken(false);
    hasSpokenRef.current = false;
  };

  const stopVoice = () => {
    clearSilenceTimers();
    try { recogRef.current?.stop(); } catch {}
    try { if (recorderRef.current?.state === 'recording') recorderRef.current.stop(); } catch {}
  };

  const cancelVoice = () => {
    cancelVoiceRef.current = true;
    clearSilenceTimers();
    try { recogRef.current?.abort(); } catch {}
    stopVoice();
  };

  const startListening = async () => {
    if (transcribing || listeningRef.current) return;
    stopSpeaking();
    clearSilenceTimers();
    setVoiceError(null);
    cancelVoiceRef.current = false;
    speechRecognizedRef.current = false;
    hasSpokenRef.current = false;
    setHasSpoken(false);
    lastSpeechRef.current = '';
    lastVoiceTimeRef.current = 0;

    if (typeof navigator === 'undefined' || !navigator.mediaDevices?.getUserMedia) {
      setVoiceError('Voice recording requires microphone permissions on a secure (HTTPS or localhost) page');
      return;
    }

    voiceBaseRef.current = input && !/\s$/.test(input) ? input + ' ' : input;

    // 1. Browser Speech Recognition (live streaming dictation)
    const w = typeof window !== 'undefined' ? (window as any) : null;
    const SR = w?.SpeechRecognition || w?.webkitSpeechRecognition;
    if (SR) {
      try {
        const rec = new SR();
        rec.lang = navigator.language || 'en-US';
        rec.interimResults = true;
        rec.continuous = true;
        rec.onresult = (ev: any) => {
          let t = '';
          for (let i = 0; i < ev.results.length; i++) t += ev.results[i][0]?.transcript || '';
          const full = (voiceBaseRef.current + t).trim();
          if (t.trim()) {
            speechRecognizedRef.current = true;
            hasSpokenRef.current = true;
            setHasSpoken(true);
            lastVoiceTimeRef.current = Date.now();
            lastSpeechRef.current = full;
            setInput(full);
            setTimeout(resizeInput, 0);

            // Auto-send when no voice/speech is heard for 3 seconds
            resetSilenceTimer();
          }
        };
        rec.onspeechstart = () => {
          lastVoiceTimeRef.current = Date.now();
          hasSpokenRef.current = true;
          setHasSpoken(true);
          clearSilenceTimers();
        };
        rec.onspeechend = () => {
          if (hasSpokenRef.current) {
            resetSilenceTimer();
          }
        };
        rec.onerror = () => {};
        recogRef.current = rec;
        rec.start();
      } catch {}
    }

    // 2. MediaRecorder capture + Web Audio API real-time sound activity monitor
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      streamRef.current = stream;

      // Monitor audio energy levels for physical voice activity
      try {
        const AudioCtx = window.AudioContext || (window as any).webkitAudioContext;
        if (AudioCtx) {
          const actx = new AudioCtx();
          audioCtxRef.current = actx;
          const source = actx.createMediaStreamSource(stream);
          const analyser = actx.createAnalyser();
          analyser.fftSize = 256;
          analyser.smoothingTimeConstant = 0.3;
          source.connect(analyser);
          analyserRef.current = analyser;

          const dataArray = new Uint8Array(analyser.frequencyBinCount);
          const monitorAudio = () => {
            if (!recorderRef.current || recorderRef.current.state !== 'recording') return;
            analyser.getByteFrequencyData(dataArray);
            let sum = 0;
            for (let i = 0; i < dataArray.length; i++) sum += dataArray[i];
            const avg = sum / dataArray.length;

            if (avg > 12) {
              lastVoiceTimeRef.current = Date.now();
              if (!hasSpokenRef.current && (speechRecognizedRef.current || chunksRef.current.length > 0)) {
                hasSpokenRef.current = true;
                setHasSpoken(true);
              }
            }
            animFrameRef.current = requestAnimationFrame(monitorAudio);
          };
          animFrameRef.current = requestAnimationFrame(monitorAudio);
        }
      } catch {}

      const pref = ['audio/webm;codecs=opus', 'audio/webm', 'audio/mp4', 'audio/ogg;codecs=opus'];
      const mime = pref.find(m => typeof MediaRecorder !== 'undefined' && MediaRecorder.isTypeSupported(m));
      const rec = mime ? new MediaRecorder(stream, { mimeType: mime }) : new MediaRecorder(stream);
      chunksRef.current = [];
      rec.ondataavailable = e => { if (e.data && e.data.size > 0) chunksRef.current.push(e.data); };
      rec.onstop = async () => {
        const type = rec.mimeType || mime || 'audio/webm';
        const blob = new Blob(chunksRef.current, { type });
        const cancelled = cancelVoiceRef.current;
        const gotLiveSpeech = speechRecognizedRef.current;
        cleanupVoice();
        if (cancelled) return;

        if (gotLiveSpeech) {
          const toSend = lastSpeechRef.current.trim() || inputRef.current?.value.trim() || '';
          if (toSend && !isLoadingRef.current) {
            send(toSend);
          }
          return;
        }

        if (blob.size === 0) return;

        setTranscribing(true);
        try {
          const fd = new FormData();
          fd.append('audio', blob, `voice.${type.includes('mp4') ? 'm4a' : type.includes('ogg') ? 'ogg' : 'webm'}`);
          const r = await fetch('/api/v1/ai/transcribe', { method: 'POST', body: fd });
          const j = await r.json().catch(() => ({}));
          if (!r.ok) throw new Error(j.error?.message || j.error || 'Transcription failed');
          const text = (j.data?.text || '').trim();
          if (!text) {
            setVoiceError('No speech detected');
          } else {
            setInput(prev => (prev && !/\s$/.test(prev) ? prev + ' ' : prev) + text);
            setTimeout(resizeInput, 0);
            if (!isLoadingRef.current) {
              send(text);
            }
          }
        } catch (e: any) {
          setVoiceError(e.message || 'Transcription failed');
        } finally {
          setTranscribing(false);
          setTimeout(() => inputRef.current?.focus(), 50);
        }
      };
      recorderRef.current = rec;
      rec.start(250);
      setListening(true);
      listeningRef.current = true;
      setRecSeconds(0);
      timerRef.current = setInterval(() => {
        setRecSeconds(s => {
          if (s + 1 >= MAX_REC_SECONDS) {
            stopVoice();
          }
          return s + 1;
        });
      }, 1000);
    } catch (e: any) {
      cleanupVoice();
      setVoiceError(e?.name === 'NotAllowedError' || e?.name === 'SecurityError' ? 'Microphone access denied' : e?.name === 'NotFoundError' ? 'No microphone found' : 'Could not start microphone');
    }
  };

  const toggleVoice = () => {
    if (transcribing) return;
    if (listening) {
      stopVoice();
    } else {
      startListening();
    }
  };

  const toggleLiveMode = () => {
    const next = !liveMode;
    setLiveMode(next);
    liveModeRef.current = next;
    if (next) {
      setSoundEnabled(true);
      soundEnabledRef.current = true;
      stopSpeaking();
      if (!listening && !isLoading) {
        startListening();
      }
    } else {
      clearSilenceTimers();
      stopSpeaking();
      if (listening) {
        stopVoice();
      }
    }
  };
  const empty=messages.length===0;
  const grouped=groupByDate(conversations);
  return (
    <div className="fixed inset-0 z-50 flex bg-white dark:bg-[#0A0A0A] font-sans">
      {/* SIDEBAR */}
      <aside className={`${sidebarOpen?'w-64':'w-0'} shrink-0 flex flex-col bg-[#F7F8FA] dark:bg-[#111111] border-r border-slate-200 dark:border-zinc-800 transition-all duration-300 overflow-hidden`}>
        <div className="h-14 px-4 flex items-center justify-between border-b border-slate-200 dark:border-zinc-800 shrink-0">
          <div className="flex items-center gap-2.5">
            <SharkAvatar thinking={isLoading} size={36} />
            <span className="text-lg font-bold tracking-tight text-slate-800 dark:text-zinc-100">Mako</span>
          </div>
          <button onClick={newChat} title="New chat" className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 dark:hover:text-white hover:bg-slate-200 dark:hover:bg-zinc-700 transition"><SquarePen className="w-4 h-4"/></button>
        </div>
        <div className="px-3 py-3 shrink-0">
          <button onClick={newChat} className="w-full flex items-center gap-2.5 px-3 py-2.5 rounded-xl bg-gradient-to-r from-violet-600 to-indigo-600 hover:from-violet-700 hover:to-indigo-700 text-white text-[13px] font-semibold shadow-sm transition">
            <Plus className="w-4 h-4 shrink-0"/>New chat
          </button>
        </div>
        <div className="flex-1 overflow-y-auto px-2 pb-4 min-h-0">
          <div className="px-2 pt-1 pb-2 flex items-center gap-1.5 text-[11px] font-bold text-slate-500 dark:text-zinc-400 select-none"><Clock className="w-3.5 h-3.5"/>Recents</div>
          {conversations.length===0?(
            <div className="px-3 py-8 text-center">
              <MessageSquare className="w-6 h-6 text-slate-300 dark:text-zinc-600 mx-auto mb-2"/>
              <p className="text-[12px] text-slate-400 dark:text-zinc-500">No conversations yet</p>
              <p className="text-[11px] text-slate-400 dark:text-zinc-600 mt-0.5">Start chatting with Mako!</p>
            </div>
          ):(
            grouped.map(g=>(
              <div key={g.label} className="mb-3">
                <div className="px-2 py-1.5 text-[10px] font-bold uppercase tracking-wider text-slate-400 dark:text-zinc-500 select-none">{g.label}</div>
                <div className="space-y-0.5">
                  {g.items.map(c=>(
                    <div key={c.id} onClick={()=>loadConv(c.id)} className={`group relative flex items-center gap-2 px-2.5 py-2 rounded-lg cursor-pointer transition ${conversationId===c.id?'bg-violet-50 dark:bg-violet-950/30 text-violet-700 dark:text-violet-300':'text-slate-700 dark:text-zinc-300 hover:bg-slate-100 dark:hover:bg-zinc-800'}`}>
                      <MessageSquare className="w-3.5 h-3.5 shrink-0 text-slate-400 dark:text-zinc-500"/>
                      <div className="flex-1 min-w-0 pr-5">
                        <div className="text-[12px] leading-snug truncate">{c.title}</div>
                        <div className="text-[10px] text-slate-400 dark:text-zinc-500">{formatRelativeTime(c.updatedAt)}</div>
                      </div>
                      <button onClick={e=>delConv(c.id,e)} className="absolute right-1.5 opacity-0 group-hover:opacity-100 p-1 rounded text-slate-400 hover:text-red-500 dark:hover:text-red-400 transition" title="Delete"><Trash2 className="w-3 h-3"/></button>
                    </div>
                  ))}
                </div>
              </div>
            ))
          )}
        </div>
      </aside>
      {/* MAIN */}
      <div className="flex-1 flex flex-col min-w-0 overflow-hidden">
        {/* Top bar */}
        <header className="h-14 flex items-center justify-between px-4 border-b border-slate-200 dark:border-zinc-800 shrink-0 bg-white dark:bg-[#0A0A0A]">
          <div className="flex items-center gap-2.5">
            <button onClick={()=>setSidebarOpen(v=>!v)} className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-zinc-800 transition"><Menu className="w-4 h-4"/></button>
            {!sidebarOpen&&(<div className="flex items-center gap-2.5 mr-2"><SharkAvatar thinking={isLoading} size={36} /><span className="text-base font-bold text-slate-800 dark:text-zinc-100">Mako</span></div>)}
            {/* Project dropdown */}
            <div className="relative" ref={projDDRef}>
              <button type="button" onClick={()=>setProjDDOpen(v=>!v)} className="flex items-center gap-1.5 text-[12px] font-medium text-slate-600 dark:text-zinc-300 hover:text-slate-900 dark:hover:text-white bg-slate-50 dark:bg-zinc-900 border border-slate-200 dark:border-zinc-700 rounded-lg px-2.5 py-1.5 transition">
                <Folder className="w-3.5 h-3.5 text-violet-500 shrink-0"/>
                <span className="max-w-[140px] truncate">{curProj?curProj.name:'All projects'}</span>
                <ChevronDown className={`w-3 h-3 text-slate-400 transition-transform ${projDDOpen?'rotate-180':''}`}/>
              </button>
              {projDDOpen&&(
                <div className="absolute left-0 top-full mt-1.5 w-64 bg-white dark:bg-zinc-900 border border-slate-200 dark:border-zinc-700 rounded-xl shadow-xl z-50 py-1.5">
                  <div className="px-3 py-1.5 text-[10px] font-bold text-slate-400 uppercase tracking-wider">Project Scope</div>
                  <button type="button" onClick={()=>{setSelProjId(undefined);setProjDDOpen(false);}} className={`w-full flex items-center justify-between px-3 py-2 text-left text-[13px] hover:bg-slate-50 dark:hover:bg-zinc-800 transition ${!selProjId?'text-violet-600 dark:text-violet-400 font-semibold':'text-slate-700 dark:text-zinc-300'}`}>
                    <div className="flex items-center gap-2"><LayoutGrid className="w-3.5 h-3.5 text-slate-400 shrink-0"/><span>All projects</span></div>
                    {!selProjId&&<Check className="w-3.5 h-3.5 text-violet-600"/>}
                  </button>
                  <div className="my-1 border-t border-slate-100 dark:border-zinc-800"/>
                  <div className="max-h-52 overflow-y-auto">
                    {projects.map(p=>{const s=selProjId===p.id;return(
                      <button key={p.id} type="button" onClick={()=>{setSelProjId(p.id);setProjDDOpen(false);}} className={`w-full flex items-center justify-between px-3 py-2 text-left text-[13px] hover:bg-slate-50 dark:hover:bg-zinc-800 transition ${s?'text-violet-600 dark:text-violet-400 font-semibold':'text-slate-700 dark:text-zinc-300'}`}>
                        <div className="flex items-center gap-2 truncate"><Folder className="w-3.5 h-3.5 text-violet-500 shrink-0"/><span className="truncate">{p.name}</span></div>
                        {s&&<Check className="w-3.5 h-3.5 text-violet-600 shrink-0"/>}
                      </button>);
                    })}
                  </div>
                </div>
              )}
            </div>
            {/* Project-aware toggle */}
            <button
              type="button"
              role="switch"
              aria-checked={projAware}
              aria-label="Toggle project-aware context"
              onClick={()=>setProjAware(v=>!v)}
              className="inline-flex items-center gap-2 transition"
              title={projAware?'Project-aware context enabled: Mako uses live tasks, meetings, and calendar data from your workspace. Click to pause.':'Project context paused: Mako answers as a general copilot without reading workspace data. Click to enable.'}
            >
              <span className={`text-[11px] font-semibold transition ${projAware?'text-violet-600 dark:text-violet-400':'text-slate-500 dark:text-slate-400'}`}>
                Project-aware
              </span>
              <span className={`relative w-8 h-[18px] rounded-full transition-colors shrink-0 ${projAware?'bg-violet-600':'bg-slate-300 dark:bg-zinc-600'}`}>
                <span className={`absolute top-[2px] w-[14px] h-[14px] rounded-full bg-white shadow transition-all ${projAware?'left-[16px]':'left-[2px]'}`}/>
              </span>
            </button>
          </div>
          <div className="flex items-center gap-2">
            {/* Live Voice mode toggle */}
            <button
              type="button"
              onClick={toggleLiveMode}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-[12px] font-semibold border transition ${
                liveMode
                  ? 'bg-violet-600 text-white border-violet-600 shadow-sm shadow-violet-500/20'
                  : 'bg-slate-50 dark:bg-zinc-900 text-slate-600 dark:text-zinc-300 border-slate-200 dark:border-zinc-700 hover:text-slate-900 dark:hover:text-white'
              }`}
              title={liveMode ? 'Live Voice active: hands-free listening and real-time talking. Click to pause.' : 'Start Live Voice conversation: speak naturally and hear Mako speak back.'}
            >
              <span className="relative flex h-2 w-2">
                {liveMode && <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75" />}
                <span className={`relative inline-flex rounded-full h-2 w-2 ${liveMode ? 'bg-emerald-400' : 'bg-slate-400'}`} />
              </span>
              <Radio className="w-3.5 h-3.5" />
              <span>Live Voice</span>
            </button>

            {/* Sound toggle */}
            <button
              type="button"
              onClick={() => {
                const next = !soundEnabled;
                setSoundEnabled(next);
                if (!next) stopSpeaking();
              }}
              className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-zinc-800 transition"
              title={soundEnabled ? 'Voice responses enabled. Click to mute.' : 'Voice responses muted. Click to enable sound.'}
            >
              {soundEnabled ? <Volume2 className="w-4 h-4 text-violet-600 dark:text-violet-400" /> : <VolumeX className="w-4 h-4" />}
            </button>

            <button onClick={newChat} className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-slate-50 dark:bg-zinc-900 border border-slate-200 dark:border-zinc-700 text-[12px] font-medium text-slate-600 dark:text-zinc-300 hover:text-slate-900 dark:hover:text-white transition">
              <PenSquare className="w-3.5 h-3.5"/>New chat
            </button>
            <button onClick={onClose} title="Return to workspace" className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-zinc-800 transition"><X className="w-4 h-4"/></button>
          </div>
        </header>
        {/* Chat body */}
        <div className="flex-1 flex flex-col min-h-0 relative overflow-hidden">
          <div className="flex-1 overflow-y-auto min-h-0 pb-36">
            {empty?(
              <div className="flex flex-col items-center px-6 pt-16 pb-8 max-w-2xl mx-auto w-full">
                <h1 className="text-[28px] sm:text-[32px] font-bold text-slate-900 dark:text-zinc-50 mb-2.5 text-center tracking-tight">What can I help you ship today?</h1>
                <p className="text-sm text-slate-500 dark:text-zinc-400 text-center mb-8 max-w-sm leading-relaxed">
                  {projAware?"I'm Mako — your agile teammate keeping tasks, meetings, and deadlines in sight. Ask anything about your workspace.":"I'm Mako — your AI copilot. Project context is paused."}
                </p>
                <div className="grid grid-cols-2 gap-3 w-full mb-8">
                  {CARDS.map(card=>{const Icon=card.icon;return(
                    <button key={card.prompt} onClick={()=>send(card.prompt)} className="flex items-start gap-3 p-4 bg-white dark:bg-zinc-900/80 border border-slate-200 dark:border-zinc-700/80 rounded-2xl hover:border-violet-300 dark:hover:border-violet-700 hover:shadow-md transition text-left">
                      <div className={`w-9 h-9 rounded-xl ${card.bg} flex items-center justify-center shrink-0`}><Icon className={`w-[18px] h-[18px] ${card.ic}`}/></div>
                      <div className="flex-1 min-w-0"><p className="text-[13px] font-semibold text-slate-800 dark:text-zinc-100 leading-tight mb-1">{card.title}</p><p className="text-[12px] text-slate-500 dark:text-zinc-400 leading-snug">{card.desc}</p></div>
                    </button>);
                  })}
                </div>
                {conversations.length>0&&(
                  <div className="w-full border border-slate-200 dark:border-zinc-700/80 rounded-2xl overflow-hidden">
                    <div className="flex items-center gap-1.5 px-4 py-3 bg-slate-50 dark:bg-zinc-900 border-b border-slate-200 dark:border-zinc-700/80 text-[12px] font-semibold text-slate-600 dark:text-zinc-400">
                      <Clock className="w-3.5 h-3.5"/>Recent conversations
                    </div>
                    <div className="divide-y divide-slate-100 dark:divide-zinc-800">
                      {conversations.slice(0,4).map(c=>(
                        <button key={c.id} onClick={()=>loadConv(c.id)} className="w-full flex items-center gap-3 px-4 py-3 bg-white dark:bg-zinc-900/50 hover:bg-slate-50 dark:hover:bg-zinc-800 text-left transition group">
                          <div className="w-8 h-8 rounded-xl bg-violet-50 dark:bg-violet-950/50 flex items-center justify-center shrink-0"><MessageSquare className="w-4 h-4 text-violet-600 dark:text-violet-400"/></div>
                          <div className="flex-1 min-w-0"><p className="text-[13px] font-medium text-slate-800 dark:text-zinc-100 truncate">{c.title}</p><p className="text-[11px] text-slate-400 dark:text-zinc-500 mt-0.5">{formatRelativeTime(c.updatedAt)}</p></div>
                          <ArrowRight className="w-4 h-4 text-slate-300 dark:text-zinc-600 group-hover:text-violet-400 transition"/>
                        </button>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            ):(
              <div className="max-w-3xl mx-auto w-full px-6 py-6 space-y-6">
                {messages.map(msg=>(
                  <div key={msg.id} className={`flex gap-3 ${msg.role==='user'?'justify-end':'justify-start'}`}>
                    {msg.role==='assistant'&&(
                      <span className="mt-0.5 shrink-0">
                        <SharkAvatar thinking={msg.isLoading} size={32} src="/brand/shark-logo.svg" />
                      </span>
                    )}
                    <div className={`flex flex-col gap-1 max-w-[82%] ${msg.role==='user'?'items-end':'items-start'}`}>
                      {msg.role==='assistant'&&(
                        <div className={`flex items-center gap-1.5 ${msg.isLoading && !msg.content ? 'h-8' : 'mb-0.5'}`}>
                          {msg.isLoading && !msg.content ? (
                            <span className="text-[12px] font-medium text-slate-400 dark:text-zinc-400">
                              Thinking<span className="thinking-ellipsis" aria-hidden />
                            </span>
                          ) : (
                            <>
                              <span className="text-[12px] font-semibold text-slate-800 dark:text-zinc-200">Mako</span>
                              {msg.intent&&msg.intent!=='freeform'&&INTENT_META[msg.intent]&&(
                                <span className="inline-flex items-center gap-1 text-[11px] text-slate-400 dark:text-zinc-500 font-medium">
                                  <span>·</span>
                                  {React.createElement(INTENT_META[msg.intent].icon,{className:`w-3 h-3 ${INTENT_META[msg.intent].color}`})}
                                  <span>{INTENT_META[msg.intent].label}</span>
                                </span>
                              )}
                              {!msg.isLoading && (
                                <button
                                  type="button"
                                  onClick={() => replayMessage(msg.id, msg.content)}
                                  title={speakingMessageId === msg.id ? "Stop reading" : "Listen to response"}
                                  className={`ml-1 p-1 rounded-md transition ${speakingMessageId === msg.id ? 'text-violet-600 bg-violet-100 dark:bg-violet-900/40' : 'text-slate-400 hover:text-slate-600 dark:hover:text-zinc-300'}`}
                                >
                                  {speakingMessageId === msg.id ? <Square className="w-2.5 h-2.5 fill-current text-violet-600" /> : <Volume2 className="w-3.5 h-3.5" />}
                                </button>
                              )}
                            </>
                          )}
                        </div>
                      )}
                      <div className={`${msg.isLoading && !msg.content ? 'hidden' : ''} rounded-2xl px-4 py-3 ${msg.role==='user'?'bg-gradient-to-br from-violet-600 to-indigo-600 text-white rounded-tr-sm shadow-md shadow-violet-200/60 dark:shadow-violet-950/40':'bg-white dark:bg-zinc-900 border border-slate-200 dark:border-zinc-700 text-slate-800 dark:text-zinc-200 rounded-tl-sm shadow-sm'}`}>
                        {msg.isLoading && !msg.content ? (
                          <div className="flex gap-1 py-1"><span className="w-2 h-2 rounded-full bg-violet-400 animate-bounce" style={{animationDelay:'0ms'}}/><span className="w-2 h-2 rounded-full bg-violet-400 animate-bounce" style={{animationDelay:'150ms'}}/><span className="w-2 h-2 rounded-full bg-violet-400 animate-bounce" style={{animationDelay:'300ms'}}/></div>
                        ):msg.role==='user'?(
                          <div>
                            {msg.attachments && msg.attachments.length > 0 && (
                              <div className="flex flex-wrap gap-1.5 mb-2">
                                {msg.attachments.map((att, i) => (
                                  <div key={i} className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-white/20 text-white text-[11px] font-medium backdrop-blur-sm">
                                    <FileText className="w-3 h-3 shrink-0" />
                                    <span className="truncate max-w-[150px]">{att.name}</span>
                                    <span className="opacity-75 text-[10px]">{formatSize(att.size)}</span>
                                  </div>
                                ))}
                              </div>
                            )}
                            <p className="text-sm leading-relaxed">{msg.content}</p>
                          </div>
                        ):(
                          <div>
                            <RenderMessage content={msg.content}/>
                            {msg.isLoading && (
                              <span className="inline-block w-1.5 h-4 bg-violet-500 animate-pulse ml-0.5 align-middle rounded-xs" />
                            )}
                          </div>
                        )}
                      </div>
                      {(msg.eventDraft||msg.scheduledMeeting)&&(
                        <div className="w-full mt-1 rounded-2xl border border-violet-200 dark:border-violet-900/50 bg-gradient-to-b from-violet-50/80 to-white dark:from-violet-950/20 dark:to-zinc-900 p-4 shadow-sm space-y-3">
                          <div className="flex items-center justify-between border-b border-violet-100 dark:border-violet-900/40 pb-2.5">
                            <div className="flex items-center gap-1.5 text-[13px] font-bold text-violet-900 dark:text-violet-300"><Calendar className="w-4 h-4 text-violet-600 dark:text-violet-400"/><span>{msg.scheduledMeeting?'Calendar Event Confirmed':'Proposed Calendar Event'}</span></div>
                            <span className={`text-[11px] font-semibold px-2 py-0.5 rounded-full border ${msg.scheduledMeeting?'bg-emerald-100 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300 border-emerald-200 dark:border-emerald-800':'bg-violet-100 dark:bg-violet-950/60 text-violet-700 dark:text-violet-300 border-violet-200 dark:border-violet-800'}`}>{msg.scheduledMeeting?'Confirmed':'Pending'}</span>
                          </div>
                          <p className="font-bold text-slate-900 dark:text-zinc-100">{msg.scheduledMeeting?.title||msg.eventDraft?.title}</p>
                          <div className="flex items-center gap-2 text-[13px] text-slate-600 dark:text-zinc-300">
                            <Clock className="w-3.5 h-3.5 text-violet-500 shrink-0"/>
                            <span>{new Date(msg.scheduledMeeting?.scheduledStart||msg.eventDraft?.scheduledStart||'').toLocaleDateString('en-US',{weekday:'short',month:'short',day:'numeric'})}{' · '}{new Date(msg.scheduledMeeting?.scheduledStart||msg.eventDraft?.scheduledStart||'').toLocaleTimeString('en-US',{hour:'numeric',minute:'2-digit'})}{' – '}{new Date(msg.scheduledMeeting?.scheduledEnd||msg.eventDraft?.scheduledEnd||'').toLocaleTimeString('en-US',{hour:'numeric',minute:'2-digit'})}</span>
                          </div>
                          {msg.scheduleError&&(<div className="flex items-center gap-1.5 p-2.5 bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-800 rounded-xl text-[12px] text-red-700 dark:text-red-300"><AlertCircle className="w-3.5 h-3.5 shrink-0"/><span>{msg.scheduleError}</span></div>)}
                          {!msg.scheduledMeeting?(
                            <button onClick={()=>confirmMtg(msg.id,msg.eventDraft!)} disabled={msg.isScheduling} className="w-full flex items-center justify-center gap-2 py-2.5 bg-violet-600 hover:bg-violet-700 disabled:opacity-50 text-white rounded-xl text-[13px] font-semibold transition">
                              {msg.isScheduling?<><Loader2 className="w-3.5 h-3.5 animate-spin"/><span>Scheduling...</span></>:<><Calendar className="w-3.5 h-3.5"/><span>Confirm and Add to Calendar</span></>}
                            </button>
                          ):(<a href="/workspace?tab=Calendar" className="w-full flex items-center justify-center gap-2 py-2.5 bg-violet-600 hover:bg-violet-700 text-white rounded-xl text-[13px] font-semibold transition"><Calendar className="w-3.5 h-3.5"/><span>View in Calendar</span></a>)}
                        </div>
                      )}
                      {(msg.taskDraft||msg.createdTask)&&(
                        <div className="w-full mt-2 rounded-2xl border border-emerald-200 dark:border-emerald-900/50 bg-gradient-to-b from-emerald-50/80 to-white dark:from-emerald-950/20 dark:to-zinc-900 p-4 shadow-sm space-y-3">
                          <div className="flex items-center justify-between border-b border-emerald-100 dark:border-emerald-900/40 pb-2.5">
                            <div className="flex items-center gap-1.5 text-[13px] font-bold text-emerald-900 dark:text-emerald-300">
                              <ListTodo className="w-4 h-4 text-emerald-600 dark:text-emerald-400"/>
                              <span>{msg.createdTask ? 'Task Created' : 'Proposed Task'}</span>
                            </div>
                            <div className="flex items-center gap-2">
                              <span
                                className={`text-[11px] font-semibold uppercase px-2 py-0.5 rounded-full border ${
                                  (msg.createdTask?.priority || msg.taskDraft?.priority) === 'urgent'
                                    ? 'bg-red-100 dark:bg-red-950/60 text-red-700 dark:text-red-300 border-red-200 dark:border-red-800'
                                    : (msg.createdTask?.priority || msg.taskDraft?.priority) === 'high'
                                    ? 'bg-amber-100 dark:bg-amber-950/60 text-amber-700 dark:text-amber-300 border-amber-200 dark:border-amber-800'
                                    : 'bg-emerald-100 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300 border-emerald-200 dark:border-emerald-800'
                                }`}
                              >
                                {(msg.createdTask?.priority || msg.taskDraft?.priority || 'medium')}
                              </span>
                              <span
                                className={`text-[11px] font-semibold px-2 py-0.5 rounded-full border ${
                                  msg.createdTask
                                    ? 'bg-emerald-100 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300 border-emerald-200 dark:border-emerald-800'
                                    : 'bg-zinc-100 dark:bg-zinc-800 text-zinc-700 dark:text-zinc-300 border-zinc-200 dark:border-zinc-700'
                                }`}
                              >
                                {msg.createdTask ? 'Confirmed' : 'Pending'}
                              </span>
                            </div>
                          </div>
                          <p className="font-bold text-slate-900 dark:text-zinc-100">
                            {msg.createdTask?.title || msg.taskDraft?.title}
                          </p>
                          <div className="flex flex-wrap items-center gap-3 text-[13px] text-slate-600 dark:text-zinc-300">
                            {(msg.createdTask?.projectName || msg.taskDraft?.projectName) && (
                              <div className="flex items-center gap-1.5">
                                <Folder className="w-3.5 h-3.5 text-emerald-500 shrink-0" />
                                <span>{msg.createdTask?.projectName || msg.taskDraft?.projectName}</span>
                              </div>
                            )}
                            {(msg.createdTask?.dueDate || msg.taskDraft?.dueDate) && (
                              <div className="flex items-center gap-1.5">
                                <Clock className="w-3.5 h-3.5 text-emerald-500 shrink-0" />
                                <span>
                                  Due {new Date(msg.createdTask?.dueDate || msg.taskDraft?.dueDate!).toLocaleDateString('en-US', {
                                    month: 'short',
                                    day: 'numeric',
                                  })}
                                </span>
                              </div>
                            )}
                          </div>
                          {msg.createTaskError && (
                            <div className="flex items-center gap-1.5 p-2.5 bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-800 rounded-xl text-[12px] text-red-700 dark:text-red-300">
                              <AlertCircle className="w-3.5 h-3.5 shrink-0" />
                              <span>{msg.createTaskError}</span>
                            </div>
                          )}
                          {!msg.createdTask ? (
                            <button
                              onClick={() => confirmTask(msg.id, msg.taskDraft!)}
                              disabled={msg.isCreatingTask}
                              className="w-full flex items-center justify-center gap-2 py-2.5 bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 text-white rounded-xl text-[13px] font-semibold transition shadow-sm"
                            >
                              {msg.isCreatingTask ? (
                                <>
                                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                                  <span>Creating task...</span>
                                </>
                              ) : (
                                <>
                                  <ListTodo className="w-3.5 h-3.5" />
                                  <span>Confirm & Create Task</span>
                                </>
                              )}
                            </button>
                          ) : (
                            <div className="w-full flex items-center justify-between p-2.5 bg-emerald-50 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-800/50 rounded-xl text-[13px] text-emerald-800 dark:text-emerald-300">
                              <span className="flex items-center gap-2 font-medium">
                                <Check className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
                                Task successfully added to Klyro
                              </span>
                              {msg.createdTask.key && (
                                <span className="font-mono font-bold text-xs bg-emerald-200/60 dark:bg-emerald-900/60 px-2 py-0.5 rounded-lg">
                                  {msg.createdTask.key}
                                </span>
                              )}
                            </div>
                          )}
                        </div>
                      )}
                      {msg.citations&&msg.citations.length>0&&(
                        <div className="flex flex-wrap gap-1 px-1">
                          {msg.citations.slice(0,6).map((c,i)=>(<span key={`${c.id}-${i}`} className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-slate-100 dark:bg-zinc-800 border border-slate-200 dark:border-zinc-700 text-[11px] font-medium text-slate-500 dark:text-zinc-400" title={c.label}><ChevronRight className="w-2.5 h-2.5 text-violet-400"/>{c.key||c.label.slice(0,20)}</span>))}
                        </div>
                      )}
                    </div>
                    {msg.role==='user'&&(<div className="w-8 h-8 rounded-xl bg-slate-100 dark:bg-zinc-800 flex items-center justify-center shrink-0 mt-0.5"><User className="w-4 h-4 text-slate-500 dark:text-zinc-400"/></div>)}
                  </div>
                ))}
                <div ref={bottomRef}/>
              </div>
            )}
          </div>
          {/* Input */}
          <div className="absolute bottom-0 inset-x-0 z-10 px-6 py-4 bg-gradient-to-t from-white dark:from-[#0A0A0A] via-white/95 dark:via-[#0A0A0A]/95 to-transparent">
            <div className="max-w-3xl mx-auto">
              {pendingFiles.length>0&&(
                <div className="flex flex-wrap gap-2 mb-2 px-1">
                  {pendingFiles.map(f=>(
                    <div key={f.id} title={f.error||f.name} className={`flex items-center gap-1.5 max-w-[220px] pl-2.5 pr-1.5 py-1 rounded-xl border text-[12px] ${f.status==='error'?'bg-red-50 dark:bg-red-950/30 border-red-200 dark:border-red-800 text-red-600 dark:text-red-300':'bg-slate-50 dark:bg-zinc-800 border-slate-200 dark:border-zinc-700 text-slate-700 dark:text-zinc-200'}`}>
                      {f.status==='uploading'?<Loader2 className="w-3.5 h-3.5 shrink-0 animate-spin text-violet-500"/>:f.status==='error'?<AlertCircle className="w-3.5 h-3.5 shrink-0"/>:<FileText className="w-3.5 h-3.5 shrink-0 text-violet-500"/>}
                      <span className="truncate">{f.status==='error'?`${f.name} — ${f.error}`:f.name}</span>
                      {f.status==='ready'&&<span className="text-[10px] text-slate-400 shrink-0">{formatSize(f.size)}</span>}
                      <button type="button" onClick={()=>removePending(f.id)} title="Remove" className="p-0.5 rounded-md text-slate-400 hover:text-red-500 shrink-0"><X className="w-3 h-3"/></button>
                    </div>
                  ))}
                </div>
              )}
              {/* Speaking indicator & interrupt banner */}
              {isSpeaking && (
                <div className="flex items-center justify-between px-4 py-2 mb-2 rounded-2xl bg-violet-50/90 dark:bg-violet-950/60 border border-violet-200/80 dark:border-violet-800/60 text-[12px] text-violet-800 dark:text-violet-200 shadow-sm backdrop-blur-sm">
                  <div className="flex items-center gap-2.5">
                    <div className="flex items-end gap-1 h-3.5">
                      <span className="w-1 bg-violet-600 dark:bg-violet-400 rounded-full animate-pulse h-3" />
                      <span className="w-1 bg-violet-600 dark:bg-violet-400 rounded-full animate-pulse h-2" style={{ animationDelay: '150ms' }} />
                      <span className="w-1 bg-violet-600 dark:bg-violet-400 rounded-full animate-pulse h-3.5" style={{ animationDelay: '300ms' }} />
                      <span className="w-1 bg-violet-600 dark:bg-violet-400 rounded-full animate-pulse h-2" style={{ animationDelay: '450ms' }} />
                    </div>
                    <span className="font-semibold">Mako is speaking…</span>
                  </div>
                  <button
                    type="button"
                    onClick={stopSpeaking}
                    className="px-2.5 py-1 rounded-lg bg-violet-100 hover:bg-violet-200 dark:bg-violet-900/60 dark:hover:bg-violet-900 text-violet-800 dark:text-violet-200 font-semibold text-[11px] transition flex items-center gap-1 shadow-sm"
                  >
                    <Square className="w-2.5 h-2.5 fill-current" />
                    <span>Interrupt</span>
                  </button>
                </div>
              )}
              <div className="flex items-end gap-3 bg-white dark:bg-zinc-900 border border-slate-200 dark:border-zinc-700 rounded-[28px] px-5 py-3 focus-within:border-violet-400 dark:focus-within:border-violet-600 transition shadow-lg dark:shadow-black/30">
                <div className="flex-1 flex items-center gap-3 min-w-0 -translate-y-px">
                <input ref={fileInputRef} type="file" multiple className="hidden" accept={ATTACH_ACCEPT} onChange={e=>{if(e.target.files)attachFiles(e.target.files);e.target.value='';}}/>
                <button type="button" onClick={()=>fileInputRef.current?.click()} disabled={isLoading||pendingFiles.length>=MAX_FILES} title={pendingFiles.length>=MAX_FILES?`Up to ${MAX_FILES} files per message`:'Attach files (text, code, CSV/JSON, PDF, images)'} className="text-slate-500 dark:text-zinc-400 hover:text-violet-600 shrink-0 disabled:opacity-40 disabled:cursor-not-allowed transition"><Paperclip className="w-4 h-4"/></button>
                <textarea ref={inputRef} rows={1} value={input}
                  onChange={e=>{
                    if(isSpeaking)stopSpeaking();
                    setInput(e.target.value);
                    e.target.style.height='auto';
                    e.target.style.height=Math.min(e.target.scrollHeight,160)+'px';
                  }}
                  onKeyDown={onKey}
                  placeholder={projAware?'Ask Mako anything about your project, calendar, or tasks…':'Ask Mako anything (project context paused)…'}
                  disabled={isLoading}
                  className="flex-1 resize-none text-sm text-slate-900 dark:text-zinc-100 placeholder-slate-400 dark:placeholder-zinc-500 bg-transparent focus:outline-none min-h-[24px] max-h-[160px] leading-relaxed"
                  style={{height:'24px'}}/>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  {listening&&(
                    <>
                      <span className="text-[11px] font-semibold tabular-nums text-red-500 select-none">{Math.floor(recSeconds/60)}:{String(recSeconds%60).padStart(2,'0')}</span>
                      {silenceCountdown !== null && (
                        <span className="px-1.5 py-0.5 rounded-full bg-violet-100 dark:bg-violet-900/60 text-violet-700 dark:text-violet-300 text-[10px] font-bold tabular-nums animate-pulse" title="Auto-sending on silence">
                          {silenceCountdown}s
                        </span>
                      )}
                      <button type="button" onClick={cancelVoice} title="Cancel recording" className="w-8 h-8 rounded-full flex items-center justify-center text-slate-400 hover:text-red-500 hover:bg-slate-100 dark:hover:bg-zinc-800 transition"><X className="w-4 h-4"/></button>
                    </>
                  )}
                  <button type="button" onClick={toggleVoice} disabled={isLoading||transcribing} title={transcribing?'Transcribing…':listening?'Stop and transcribe':'Speak your message'} className={`w-8 h-8 rounded-full flex items-center justify-center transition disabled:opacity-60 ${listening?'bg-red-500 text-white animate-pulse':'text-slate-500 dark:text-zinc-400 hover:text-violet-600 hover:bg-slate-100 dark:hover:bg-zinc-800'}`}>
                    {transcribing?<Loader2 className="w-4 h-4 animate-spin"/>:listening?<Square className="w-3 h-3 fill-current"/>:<Mic className="w-4 h-4"/>}
                  </button>
                  <button onClick={()=>send()} disabled={(!input.trim()&&!pendingFiles.some(f=>f.status==='ready'))||isLoading||pendingFiles.some(f=>f.status==='uploading')} className="w-8 h-8 rounded-full bg-gradient-to-br from-violet-600 to-indigo-600 hover:from-violet-700 hover:to-indigo-700 disabled:opacity-40 disabled:cursor-not-allowed text-white flex items-center justify-center transition shadow-sm">
                    {isLoading?<Loader2 className="w-3.5 h-3.5 animate-spin"/>:<Send className="w-3.5 h-3.5"/>}
                  </button>
                </div>
              </div>
              {voiceError?(
                <p className="text-[11px] text-red-500 text-center mt-2">{voiceError}</p>
              ):listening&&silenceCountdown!==null?(
                <p className="text-[11px] text-violet-600 dark:text-violet-400 font-semibold text-center mt-2 select-none animate-pulse">
                  Silence detected — sending in {silenceCountdown}s… (or click square to send now)
                </p>
              ):listening&&hasSpoken?(
                <p className="text-[11px] text-violet-600 dark:text-violet-400 font-medium text-center mt-2 select-none">
                  Listening… auto-sends 3 seconds after you stop talking
                </p>
              ):listening?(
                <p className="text-[11px] text-red-500 text-center mt-2 select-none">
                  Listening… speak your message (auto-sends 3s after you stop talking)
                </p>
              ):transcribing?(
                <p className="text-[11px] text-violet-500 text-center mt-2 select-none">Transcribing…</p>
              ):isSpeaking?(
                <p className="text-[11px] text-violet-600 dark:text-violet-400 text-center mt-2 select-none">Mako is speaking… speak or click Interrupt to pause</p>
              ):(
                <p className="text-[11px] text-slate-400 dark:text-zinc-500 text-center mt-2 select-none">Mako can make mistakes. Review important information carefully.</p>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
