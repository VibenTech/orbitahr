import { PrismaClient } from '@prisma/client';
import { PayrollSettingsService } from '../services/payrollSettingsService';
import { PayrollService } from '../services/payrollService';
import { Resend } from 'resend';

const prisma = new PrismaClient();
const payrollSettingsService = new PayrollSettingsService();
const payrollService = new PayrollService();

interface PayrollGenerationResult {
  companyId: string;
  companyName: string;
  payrollsGenerated: number;
  errors: string[];
  success: boolean;
}

export class PayrollGenerator {
  private resend: Resend;

  constructor() {
    // Initialize Resend client
    this.resend = new Resend(process.env.RESEND_API_KEY);
  }

  async generatePayrollsForAllCompanies(): Promise<PayrollGenerationResult[]> {
    console.log('Starting payroll generation for all companies...');
    
    const results: PayrollGenerationResult[] = [];
    
    try {
      // Get all companies with payroll settings
      const companies = await prisma.company.findMany({
        include: {
          payrollSettings: true,
          users: {
            where: {
              role: {
                in: ['EMPLOYEE', 'MANAGER', 'HR', 'ADMIN']
              }
            },
            include: {
              position: true,
              department: true
            }
          }
        }
      });

      for (const company of companies) {
        try {
          const result = await this.generatePayrollsForCompany(company);
          results.push(result);
        } catch (error) {
          console.error(`Error generating payrolls for company ${company.name}:`, error);
          results.push({
            companyId: company.id,
            companyName: company.name,
            payrollsGenerated: 0,
            errors: [error instanceof Error ? error.message : 'Unknown error'],
            success: false
          });
        }
      }

      console.log(`Payroll generation completed for ${companies.length} companies`);
      return results;
    } catch (error) {
      console.error('Error in generatePayrollsForAllCompanies:', error);
      throw error;
    }
  }

  async generatePayrollsForCompany(company: any): Promise<PayrollGenerationResult> {
    const result: PayrollGenerationResult = {
      companyId: company.id,
      companyName: company.name,
      payrollsGenerated: 0,
      errors: [],
      success: true
    };

    try {
      // Check if company has payroll settings
      if (!company.payrollSettings) {
        result.errors.push('No payroll settings found');
        result.success = false;
        return result;
      }

      // Check if auto generation is enabled
      if (!company.payrollSettings.autoGeneratePayrolls) {
        console.log(`Auto generation disabled for company: ${company.name}`);
        return result;
      }

      // Check if it's time to generate payrolls
      const shouldGenerateResult = await payrollSettingsService.shouldGeneratePayrolls(company.id);
      if (!shouldGenerateResult.success || !shouldGenerateResult.data.shouldGenerate) {
        console.log(`Not time to generate payrolls for company: ${company.name}`);
        return result;
      }

      // Get current period
      const currentDate = new Date();
      const currentMonth = currentDate.getMonth() + 1;
      const currentYear = currentDate.getFullYear();

      // Check if payrolls already exist for this period
      const existingPayrolls = await prisma.payroll.findMany({
        where: {
          user: {
            companyId: company.id
          },
          month: currentMonth,
          year: currentYear
        }
      });

      if (existingPayrolls.length > 0) {
        console.log(`Payrolls already exist for ${company.name} - ${currentMonth}/${currentYear}`);
        return result;
      }

      // Generate payrolls for all active employees
      let generatedCount = 0;
      for (const user of company.users) {
        try {
          // Skip users without basic salary information
          if (!user.basicSalary || user.basicSalary <= 0) {
            result.errors.push(`User ${user.firstName} ${user.lastName} has no basic salary set`);
            continue;
          }

          // Calculate net salary with default settings
          const baseSalary = Number(user.basicSalary);
          const defaultAllowances = Number(company.payrollSettings.defaultAllowances);
          const defaultDeductions = Number(company.payrollSettings.defaultDeductions);
          const netSalary = baseSalary + defaultAllowances - defaultDeductions;

          // Create payroll record
          const payrollResult = await payrollService.createPayroll({
            userId: user.id,
            month: currentMonth,
            year: currentYear,
            baseSalary: baseSalary,
            allowances: defaultAllowances,
            deductions: defaultDeductions
          }, company.id);

          if (payrollResult.success) {
            generatedCount++;
            console.log(`Generated payroll for ${user.firstName} ${user.lastName} - $${netSalary}`);
          } else {
            result.errors.push(`Failed to create payroll for ${user.firstName} ${user.lastName}: ${payrollResult.message}`);
          }
        } catch (error) {
          const errorMessage = `Error creating payroll for ${user.firstName} ${user.lastName}: ${error instanceof Error ? error.message : 'Unknown error'}`;
          result.errors.push(errorMessage);
          console.error(errorMessage);
        }
      }

      result.payrollsGenerated = generatedCount;

      // Send notifications if enabled
      if (company.payrollSettings.notificationEnabled && generatedCount > 0) {
        console.log(`📧 Sending email notifications for ${company.name}...`);
        await this.sendPayrollNotification(company, generatedCount, currentMonth, currentYear);
      } else if (generatedCount > 0) {
        console.log(`📧 Email notifications disabled for ${company.name}`);
      }

      const pakistanDate = currentDate.toLocaleDateString('en-PK', { 
        timeZone: 'Asia/Karachi',
        day: '2-digit',
        month: '2-digit', 
        year: 'numeric'
      });
      console.log(`Generated ${generatedCount} payrolls for company: ${company.name} on ${pakistanDate} (Pakistan time)`);
      return result;
    } catch (error) {
      result.success = false;
      result.errors.push(error instanceof Error ? error.message : 'Unknown error');
      return result;
    }
  }

  private async sendPayrollNotification(
    company: any,
    payrollsGenerated: number,
    month: number,
    year: number
  ): Promise<void> {
    try {
      // Get users with notification roles
      const notificationUsers = await prisma.user.findMany({
        where: {
          companyId: company.id,
          role: {
            in: company.payrollSettings.notificationRoles
          }
        }
      });

      if (notificationUsers.length === 0) {
        console.log(`No users found for notification roles: ${company.payrollSettings.notificationRoles.join(', ')}`);
        return;
      }

      const monthNames = [
        'January', 'February', 'March', 'April', 'May', 'June',
        'July', 'August', 'September', 'October', 'November', 'December'
      ];

      const emailSubject = `Payroll Generated - ${company.name} - ${monthNames[month - 1]} ${year}`;
      
      const emailBody = company.payrollSettings.emailTemplate || `
        <h2>Payroll Generation Complete</h2>
        <p>Hello,</p>
        <p>Payroll has been automatically generated for <strong>${company.name}</strong>.</p>
        <p><strong>Details:</strong></p>
        <ul>
          <li>Period: ${monthNames[month - 1]} ${year}</li>
          <li>Number of payrolls generated: ${payrollsGenerated}</li>
          <li>Generated on: ${new Date().toLocaleString()}</li>
        </ul>
        <p>Please review the generated payrolls in the system.</p>
        <p>Best regards,<br>WorkSyncPro System</p>
      `;

      // Send email to each notification user
      console.log(`Sending payroll notifications to ${notificationUsers.length} users...`);
      let emailsSent = 0;
      let emailsFailed = 0;
      const failedEmails: string[] = [];

      for (let i = 0; i < notificationUsers.length; i++) {
        const user = notificationUsers[i];
        if (!user) {
          console.error(`[${i + 1}/${notificationUsers.length}] User at index ${i} is undefined, skipping...`);
          continue;
        }
        
        const progress = `[${i + 1}/${notificationUsers.length}]`;
        
        try {
          console.log(`${progress} Sending notification to ${user.email}...`);
          
          const result = await this.resend.emails.send({
            from: process.env.RESEND_FROM_EMAIL || 'noreply@worksyncpro.systems',
            to: user.email,
            subject: emailSubject,
            html: emailBody
          });
          
          emailsSent++;
          console.log(`${progress} ✓ Notification sent successfully to ${user.email} (ID: ${result.data?.id || 'unknown'})`);
        } catch (error) {
          emailsFailed++;
          failedEmails.push(user.email);
          const errorMessage = error instanceof Error ? error.message : 'Unknown error';
          console.error(`${progress} ✗ Failed to send notification to ${user.email}: ${errorMessage}`);
        }
      }

      // Summary
      console.log(`\n📧 Email Notification Summary:`);
      console.log(`   Total recipients: ${notificationUsers.length}`);
      console.log(`   Successfully sent: ${emailsSent}`);
      console.log(`   Failed: ${emailsFailed}`);
      
      if (failedEmails.length > 0) {
        console.log(`   Failed emails: ${failedEmails.join(', ')}`);
      }
    } catch (error) {
      console.error('Error sending payroll notifications:', error);
    }
  }

  async runScheduledJob(): Promise<void> {
    try {
      console.log('Running scheduled payroll generation job...');
      const results = await this.generatePayrollsForAllCompanies();
      
      const totalGenerated = results.reduce((sum, result) => sum + result.payrollsGenerated, 0);
      const successfulCompanies = results.filter(result => result.success).length;
      const failedCompanies = results.filter(result => !result.success).length;
      
      const currentDate = new Date();
      const pakistanDate = currentDate.toLocaleDateString('en-PK', { 
        timeZone: 'Asia/Karachi',
        day: '2-digit',
        month: '2-digit', 
        year: 'numeric'
      });
      const pakistanTime = currentDate.toLocaleTimeString('en-PK', { 
        timeZone: 'Asia/Karachi',
        hour: '2-digit',
        minute: '2-digit',
        second: '2-digit'
      });
      
      console.log(`\n🎯 Payroll Generation Job Completed:`);
      console.log(`   📅 Date: ${pakistanDate} (Pakistan time)`);
      console.log(`   🕐 Time: ${pakistanTime} (Pakistan time)`);
      console.log(`   📊 Total payrolls generated: ${totalGenerated}`);
      console.log(`   ✅ Successful companies: ${successfulCompanies}`);
      console.log(`   ❌ Failed companies: ${failedCompanies}`);
      console.log(`   🏢 Total companies processed: ${results.length}`);
      
      // Log detailed results
      console.log(`\n📋 Detailed Results:`);
      results.forEach((result, index) => {
        const status = result.success ? '✅' : '❌';
        console.log(`   ${status} ${result.companyName}: ${result.payrollsGenerated} payrolls generated`);
        
        if (result.errors.length > 0) {
          console.log(`      ⚠️  Errors: ${result.errors.join(', ')}`);
        }
      });
    } catch (error) {
      console.error('Error in scheduled payroll generation job:', error);
    }
  }
}

// Export function for cron job
export async function runPayrollGenerationJob(): Promise<void> {
  const generator = new PayrollGenerator();
  await generator.runScheduledJob();
}

// If this file is run directly, execute the job
if (require.main === module) {
  runPayrollGenerationJob()
    .then(() => {
      console.log('Payroll generation job completed');
      process.exit(0);
    })
    .catch((error) => {
      console.error('Payroll generation job failed:', error);
      process.exit(1);
    });
}

