import cron from 'node-cron';
import { runPayrollGenerationJob } from './payrollGenerator';

export class CronJobManager {
  private jobs: Map<string, cron.ScheduledTask> = new Map();

  constructor() {
    // Payroll generation job disabled
    // this.setupPayrollGenerationJob();
  }

  private setupPayrollGenerationJob(): void {
    // Payroll generation job disabled
    console.log('Payroll generation cron job is disabled');
    return;
    
    // Run payroll generation job every hour to check for specific dates
    // This allows for more precise timing when specific payroll generation dates are set
    const payrollJob = cron.schedule('0 * * * *', async () => {
      console.log('Running scheduled payroll generation job...');
      try {
        await runPayrollGenerationJob();
      } catch (error) {
        console.error('Scheduled payroll generation job failed:', error);
      }
    }, {
      scheduled: false, // Don't start automatically
      timezone: 'UTC'
    });

    this.jobs.set('payroll-generation', payrollJob);
    console.log('Payroll generation cron job configured (hourly to check for specific dates)');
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

