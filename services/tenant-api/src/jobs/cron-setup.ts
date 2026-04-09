import cron from 'node-cron';

export class CronJobManager {
  private jobs: Map<string, cron.ScheduledTask> = new Map();

  constructor() {
    // Payroll generation job disabled
    // this.setupPayrollGenerationJob();
  }

  startAllJobs(): void {
    console.log('Starting all cron jobs...');
    this.jobs.forEach((job, name) => {
      job.start();
      console.log(`Started cron job: ${name}`);
    });
  }

  stopAllJobs(): void {
    console.log('Stopping all cron jobs...');
    this.jobs.forEach((job, name) => {
      job.stop();
      console.log(`Stopped cron job: ${name}`);
    });
  }

  startJob(jobName: string): void {
    const job = this.jobs.get(jobName);
    if (job) {
      job.start();
      console.log(`Started cron job: ${jobName}`);
    } else {
      console.error(`Cron job not found: ${jobName}`);
    }
  }

  stopJob(jobName: string): void {
    const job = this.jobs.get(jobName);
    if (job) {
      job.stop();
      console.log(`Stopped cron job: ${jobName}`);
    } else {
      console.error(`Cron job not found: ${jobName}`);
    }
  }

  getJobStatus(): { [key: string]: boolean } {
    const status: { [key: string]: boolean } = {};
    this.jobs.forEach((job, name) => {
      // For now, we'll assume jobs are running if they exist in the map
      // The actual status checking would require additional tracking
      status[name] = true;
    });
    return status;
  }
}

// Export singleton instance
export const cronJobManager = new CronJobManager();

