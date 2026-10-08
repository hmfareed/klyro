import { Job } from 'bullmq';
import { processRoadmapExportJob } from '@klyro/core';

export async function processRoadmapExportWorker(job: Job): Promise<any> {
  const { name, data } = job;
  console.log(`[roadmap-export-worker] Processing job "${name}" with data:`, data);

  const { jobId } = data;
  if (!jobId) {
    throw new Error('jobId is required for roadmap export worker job');
  }

  const result = await processRoadmapExportJob(jobId, data);
  console.log(`[roadmap-export-worker] Export job ${jobId} finished with status: ${result.status}`);
  return result;
}
