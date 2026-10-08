import { Worker, Job } from 'bullmq';
import Redis from 'ioredis';
import { processAiJob } from './workers/aiWorker';
import { processRoadmapExportWorker } from './workers/roadmapExportWorker';

const REDIS_URL = process.env.REDIS_URL || 'redis://localhost:6379';
const connection = new Redis(REDIS_URL, { maxRetriesPerRequest: null });

console.log('[worker] Initializing Klyro background worker...');

const worker = new Worker(
  'klyro-events',
  async (job: Job) => {
    console.log(`[worker] Processing job ${job.id} of type ${job.name}`);
    if (job.name.startsWith('ai.') || job.name === 'meeting.ended') {
      return processAiJob(job);
    }
    if (job.name === 'roadmap.export') {
      return processRoadmapExportWorker(job);
    }
    return { status: 'processed', jobId: job.id };
  },
  { connection }
);


worker.on('completed', (job) => {
  console.log(`[worker] Job ${job.id} has completed!`);
});

worker.on('failed', (job, err) => {
  console.error(`[worker] Job ${job?.id} failed with error ${err.message}`);
});
