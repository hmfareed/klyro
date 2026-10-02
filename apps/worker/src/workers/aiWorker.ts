import { Job } from 'bullmq';
import { generateMeetingSummary, generateDailyStandup, generateProjectSummary } from '@klyro/core';

export async function processAiJob(job: Job): Promise<any> {
  const { name, data } = job;
  console.log(`[ai-worker] Processing AI job "${name}" with data:`, data);

  switch (name) {
    case 'meeting.ended':
    case 'ai.meeting.summary': {
      const { meetingId, userId } = data;
      if (!meetingId || !userId) {
        throw new Error('meetingId and userId are required for meeting summary job');
      }
      console.log(`[ai-worker] Generating automated post-meeting summary for ${meetingId}...`);
      const result = await generateMeetingSummary(userId, meetingId, true);
      console.log(`[ai-worker] Post-meeting summary generated for "${result.meetingTitle}". Tasks extracted: ${result.extractedTasks.length}`);
      return { status: 'completed', meetingId, extractedTasksCount: result.extractedTasks.length };
    }

    case 'ai.standup.generate': {
      const { userId, workspaceId, projectId } = data;
      if (!userId || !workspaceId) {
        throw new Error('userId and workspaceId are required for standup job');
      }
      const standup = await generateDailyStandup(userId, workspaceId, projectId);
      return { status: 'completed', summary: standup.summaryText };
    }

    case 'ai.project.summary': {
      const { userId, projectId } = data;
      if (!userId || !projectId) {
        throw new Error('userId and projectId are required for project summary job');
      }
      const summary = await generateProjectSummary(userId, projectId);
      return { status: 'completed', progress: summary.progressPercent };
    }

    default:
      console.log(`[ai-worker] Unrecognized AI job name: ${name}`);
      return { status: 'ignored', name };
  }
}
