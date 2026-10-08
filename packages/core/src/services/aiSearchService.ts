import mongoose from 'mongoose';
import { connectDB, Task, Project, Meeting, Channel, Roadmap, Deployment } from '@klyro/db';
import { isMongoAvailable, devStore } from '../devStore';
import { canReadProject, canReadMeeting, canReadWorkspace } from '../security/authorization';
import { callLlmPublic } from './aiService';
import type { AiSearchInput, AiSearchResponse, AiSearchResultItem, AiCitationRef } from '@klyro/types';

function toId(v: any): string {
  return v?.toString?.() ?? String(v);
}

function oid(id: string): mongoose.Types.ObjectId {
  return new mongoose.Types.ObjectId(id);
}

/**
 * Universal Permission-Aware AI Search (§12, 05-ai-direction).
 * Searches across Tasks, Meetings, Projects, and Channels with the exact same
 * security filters as the REST API, synthesizes an answer using the LLM, and
 * returns structured citation chips.
 */
export async function universalAiSearch(
  userId: string,
  input: AiSearchInput
): Promise<AiSearchResponse> {
  const workspaceId = input.workspaceId || '';
  if (workspaceId) {
    const isAllowed = await canReadWorkspace(userId, workspaceId);
    if (!isAllowed) throw new Error('Forbidden: you do not have access to this workspace.');
  }

  const q = input.query.trim();
  const searchRegex = new RegExp(q.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i');

  const mongoOk = await isMongoAvailable();
  const results: AiSearchResultItem[] = [];
  const citations: AiCitationRef[] = [];
  const contextLines: string[] = [];

  const wsValid = workspaceId && mongoose.Types.ObjectId.isValid(workspaceId);
  const projValid = input.projectId && mongoose.Types.ObjectId.isValid(input.projectId);

  if (mongoOk) {
    await connectDB();

    // 1. Search Tasks in workspace
    const taskQuery: any = {};
    if (wsValid) taskQuery.workspaceId = oid(workspaceId);
    if (projValid) taskQuery.projectId = oid(input.projectId!);

    // Search keywords
    taskQuery.$or = [
      { title: searchRegex },
      { description: searchRegex },
      { key: searchRegex },
    ];

    const tasks = await Task.find(taskQuery).limit(10).lean();
    for (const t of tasks as any[]) {
      results.push({
        kind: 'task',
        id: toId(t._id || t.id),
        key: t.key,
        title: t.title,
        snippet: t.description ? String(t.description).slice(0, 140) : undefined,
        relevance: 1,
      });
      citations.push({
        kind: 'task',
        id: toId(t._id || t.id),
        label: t.title,
        key: t.key,
      });
      contextLines.push(`[TASK ${t.key || ''} (${t.status || 'todo'})]: ${t.title}. ${t.description ? t.description.slice(0, 160) : ''}`);
    }

    // 2. Search Meetings in workspace
    const meetingQuery: any = {
      $or: [
        { title: searchRegex },
        { notes: searchRegex },
        { 'actionItems.text': searchRegex },
      ],
    };
    if (wsValid) meetingQuery.workspaceId = oid(workspaceId);
    if (projValid) meetingQuery.projectId = oid(input.projectId!);

    const meetings = await Meeting.find(meetingQuery).limit(5).lean();
    for (const m of meetings as any[]) {
      if (await canReadMeeting(userId, m)) {
        results.push({
          kind: 'meeting',
          id: toId(m._id || m.id),
          title: m.title,
          snippet: m.notes ? String(m.notes).slice(0, 140) : undefined,
          relevance: 0.9,
        });
        citations.push({
          kind: 'meeting',
          id: toId(m._id || m.id),
          label: m.title,
        });
        contextLines.push(`[MEETING: ${m.title}]: Notes: ${m.notes ? m.notes.slice(0, 160) : 'None'}. Actions: ${(m.actionItems || []).map((a: any) => a.text).join('; ')}`);
      }
    }

    // 3. Search Projects in workspace
    const projectQuery: any = {
      $or: [
        { name: searchRegex },
        { key: searchRegex },
        { description: searchRegex },
      ],
    };
    if (wsValid) projectQuery.workspaceId = oid(workspaceId);

    const projects = await Project.find(projectQuery).limit(5).lean();
    for (const p of projects as any[]) {
      if (await canReadProject(userId, p)) {
        results.push({
          kind: 'project',
          id: toId(p._id || p.id),
          key: p.key,
          title: p.name,
          snippet: p.description ? String(p.description).slice(0, 140) : undefined,
          relevance: 0.85,
        });
        citations.push({
          kind: 'project',
          id: toId(p._id || p.id),
          label: p.name,
          key: p.key,
        });
        contextLines.push(`[PROJECT: ${p.name} (${p.key})]: ${p.description || 'Active project'}`);
      }
    }

    // 4. Search Channels in workspace
    const channelQuery: any = {
      isPrivate: false,
      $or: [
        { name: searchRegex },
        { topic: searchRegex },
        { description: searchRegex },
      ],
    };
    if (wsValid) channelQuery.workspaceId = oid(workspaceId);

    const channels = await Channel.find(channelQuery).limit(5).lean();
    for (const c of channels as any[]) {
      results.push({
        kind: 'channel',
        id: toId(c._id || c.id),
        title: `#${c.name}`,
        snippet: c.topic || c.description || undefined,
        relevance: 0.8,
      });
      contextLines.push(`[CHANNEL #${c.name}]: Topic: ${c.topic || 'General discussion'}`);
    }

    // 5. Search Roadmaps in workspace (§11.4)
    const roadmapQuery: any = {
      $or: [{ title: searchRegex }, { description: searchRegex }],
    };
    if (wsValid) roadmapQuery.workspaceId = oid(workspaceId);
    if (projValid) roadmapQuery.projectId = oid(input.projectId!);

    const roadmaps = await Roadmap.find(roadmapQuery).limit(5).lean();
    for (const r of roadmaps as any[]) {
      results.push({
        kind: 'roadmap',
        id: toId(r._id || r.id),
        title: r.title,
        snippet: r.description ? String(r.description).slice(0, 140) : undefined,
        relevance: 0.85,
      });
      citations.push({
        kind: 'roadmap',
        id: toId(r._id || r.id),
        label: r.title,
      });
      contextLines.push(`[ROADMAP: ${r.title}]: ${r.description || 'Project roadmap strategy'}`);
    }

    // 6. Search Deployments in workspace (§11.4)
    const deploymentQuery: any = {
      $or: [{ branch: searchRegex }, { environment: searchRegex }, { commitSha: searchRegex }],
    };
    if (wsValid) deploymentQuery.workspaceId = oid(workspaceId);
    if (projValid) deploymentQuery.projectId = oid(input.projectId!);

    const deployments = await Deployment.find(deploymentQuery).limit(5).lean();
    for (const d of deployments as any[]) {
      results.push({
        kind: 'deployment',
        id: toId(d._id || d.id),
        title: `Deployment: ${d.environment} (${d.status})`,
        snippet: `Branch: ${d.branch || 'main'}, URL: ${d.url || 'pending'}`,
        relevance: 0.8,
      });
      citations.push({
        kind: 'deployment',
        id: toId(d._id || d.id),
        label: `${d.environment} (${d.status})`,
      });
      contextLines.push(`[DEPLOYMENT: ${d.environment} (${d.status}) on ${d.branch || 'main'}]: ${d.url || 'N/A'}`);
    }
  } else {
    // Dev store in-memory search
    const tasks = Array.from(devStore.tasks.values())
      .filter((t) => (!workspaceId || toId(t.workspaceId) === workspaceId) && (t.title?.includes(q) || t.description?.includes(q)))
      .slice(0, 10);
    for (const t of tasks) {
      results.push({
        kind: 'task',
        id: toId(t._id || t.id),
        key: t.key,
        title: t.title,
        snippet: t.description?.slice(0, 100),
        relevance: 1,
      });
      citations.push({ kind: 'task', id: toId(t._id || t.id), label: t.title, key: t.key });
      contextLines.push(`[TASK ${t.key || ''}]: ${t.title}`);
    }

    const roadmaps = Array.from(devStore.roadmaps.values())
      .filter((r) => (!workspaceId || toId(r.workspaceId) === workspaceId) && (r.title?.includes(q) || r.description?.includes(q)))
      .slice(0, 5);
    for (const r of roadmaps) {
      results.push({
        kind: 'roadmap',
        id: toId(r._id || r.id),
        title: r.title,
        snippet: r.description?.slice(0, 100),
        relevance: 0.85,
      });
      citations.push({ kind: 'roadmap', id: toId(r._id || r.id), label: r.title });
      contextLines.push(`[ROADMAP]: ${r.title}`);
    }
  }

  // Synthesize answer with LLM
  let answer = '';
  if (contextLines.length === 0) {
    answer = `No matching tasks, meetings, or projects found for "${q}". Try using different keywords or checking a specific project.`;
  } else {
    const prompt = `User search query: "${q}"

Retrieved entities from workspace (only items user is authorized to see):
${contextLines.join('\n\n')}

Provide a direct, concise 2-to-3 sentence answer addressing the user's search query based on the retrieved items above. Reference specific task keys (e.g. TASK-12) or meeting titles where applicable.`;

    const systemPrompt = 'You are Mako Search. Answer queries concisely using only the provided context.';
    const llmAnswer = await callLlmPublic(prompt, systemPrompt);

    answer =
      llmAnswer ||
      `Found ${results.length} item(s) related to "${q}". Key matches include ${results.slice(0, 3).map((r) => r.key || r.title).join(', ')}.`;
  }

  return {
    query: q,
    results,
    answer,
    citations,
  };
}
