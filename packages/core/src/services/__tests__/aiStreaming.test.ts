import { describe, it, expect } from 'vitest';
import {
  detectIntent,
  getFastPathResponse,
  streamAiChatMessage,
  processAiChatMessage,
} from '../aiChatService';
import { simulateStreaming, callLlmWithHistoryStream } from '../aiService';
import type { AiChatStreamEvent } from '@klyro/types';

describe('AI Streaming and Intent Service', () => {
  describe('detectIntent', () => {
    it('detects create_task intent', () => {
      expect(detectIntent('Create a new task for API rate limiting')).toBe('create_task');
      expect(detectIntent('Add a ticket to fix navbar bug')).toBe('create_task');
      expect(detectIntent('file a bug for database timeout')).toBe('create_task');
    });

    it('detects schedule_event intent', () => {
      expect(detectIntent('Schedule a standup meeting tomorrow at 10am')).toBe('schedule_event');
      expect(detectIntent('Plan a sync call with the frontend team')).toBe('schedule_event');
      expect(detectIntent('Put sprint review on my calendar')).toBe('schedule_event');
    });

    it('detects project_summary, blockers, and standup intents', () => {
      expect(detectIntent('Summarize the project status')).toBe('project_summary');
      expect(detectIntent('What are the current blockers?')).toBe('blockers');
      expect(detectIntent('Generate daily standup update')).toBe('standup');
    });

    it('detects task_breakdown, writing_assist, and release_notes intents', () => {
      expect(detectIntent('Breakdown this task into subtasks')).toBe('task_breakdown');
      expect(detectIntent('Rewrite this task description to be more actionable')).toBe('writing_assist');
      expect(detectIntent('Generate release notes for version 1.2')).toBe('release_notes');
    });

    it('defaults to freeform for general conversational dialogue', () => {
      expect(detectIntent('What is TypeScript strict mode?')).toBe('freeform');
      expect(detectIntent('How do I optimize MongoDB indexes?')).toBe('freeform');
    });
  });

  describe('simulateStreaming', () => {
    it('yields chunks sequentially and resolves complete accumulated text', async () => {
      const input = 'Mako is Klyro\'s developer platform assistant.';
      const chunks: string[] = [];
      const result = await simulateStreaming(input, (chunk) => {
        chunks.push(chunk);
      }, 0);

      expect(result).toBe(input);
      expect(chunks.length).toBeGreaterThan(1);
      expect(chunks.join('')).toBe(input);
    });
  });

  describe('callLlmWithHistoryStream', () => {
    it('streams tokens and returns complete text', async () => {
      const chunks: string[] = [];
      const result = await callLlmWithHistoryStream(
        [{ role: 'user', content: 'Hello' }],
        'You are Mako.',
        (chunk) => {
          chunks.push(chunk);
        }
      );

      expect(typeof result).toBe('string');
      expect(result.length).toBeGreaterThan(0);
      expect(chunks.length).toBeGreaterThan(0);
      expect(chunks.join('')).toBe(result);
    });
  });

  describe('streamAiChatMessage', () => {
    it('streams fast-path greeting with start, chunk, and done events', async () => {
      const events: AiChatStreamEvent[] = [];
      const res = await streamAiChatMessage('user-1', {
        message: 'hello',
        workspaceId: 'ws-1',
      }, (event) => {
        events.push(event);
      });

      expect(res.answer).toBeTruthy();
      expect(events[0]?.type).toBe('start');
      const chunkEvents = events.filter((e) => e.type === 'chunk');
      expect(chunkEvents.length).toBeGreaterThan(0);

      const doneEvent = events.find((e) => e.type === 'done');
      expect(doneEvent).toBeDefined();
      if (doneEvent && doneEvent.type === 'done') {
        expect(doneEvent.answer).toBe(res.answer);
        expect(doneEvent.conversationId).toBe(res.conversationId);
      }
    });

    it('streams task proposal and preps taskDraft', async () => {
      const events: AiChatStreamEvent[] = [];
      const res = await streamAiChatMessage('user-1', {
        message: 'Create task Fix production payment webhook with urgent priority',
        workspaceId: 'ws-1',
      }, (event) => {
        events.push(event);
      });

      expect(res.intent).toBe('create_task');
      expect(res.taskDraft).toBeDefined();
      expect(res.taskDraft?.title).toContain('Fix production payment webhook');
      expect(res.taskDraft?.priority).toBe('urgent');

      const doneEvent = events.find((e) => e.type === 'done');
      expect(doneEvent).toBeDefined();
      if (doneEvent && doneEvent.type === 'done') {
        expect(doneEvent.taskDraft).toBeDefined();
        expect(doneEvent.taskDraft?.priority).toBe('urgent');
      }
    });

    it('streams calendar event proposal and preps eventDraft', async () => {
      const events: AiChatStreamEvent[] = [];
      const res = await streamAiChatMessage('user-1', {
        message: 'Schedule a team standup tomorrow at 9am',
        workspaceId: 'ws-1',
      }, (event) => {
        events.push(event);
      });

      expect(res.intent).toBe('schedule_event');
      expect(res.eventDraft).toBeDefined();
      expect(res.eventDraft?.title).toBeTruthy();

      const doneEvent = events.find((e) => e.type === 'done');
      expect(doneEvent).toBeDefined();
      if (doneEvent && doneEvent.type === 'done') {
        expect(doneEvent.eventDraft).toBeDefined();
      }
    });

    it('streams freeform conversational multi-turn chat', async () => {
      const events: AiChatStreamEvent[] = [];
      const res = await streamAiChatMessage('user-1', {
        message: 'How should our team structure our sprint backlog?',
        workspaceId: 'ws-1',
      }, (event) => {
        events.push(event);
      });

      expect(res.answer).toBeTruthy();
      expect(events.some((e) => e.type === 'chunk')).toBe(true);
      expect(events.some((e) => e.type === 'done')).toBe(true);
    }, 45000);
  });
});
