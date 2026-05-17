/** Shared HTML body for payroll statement notification emails (single send + batch). */

const MONTH_NAMES = [
  'January', 'February', 'March', 'April', 'May', 'June',
  'July', 'August', 'September', 'October', 'November', 'December',
] as const;

export type PayslipStatementEmailUser = {
  firstName: string;
  lastName: string;
  email: string;
  department?: { name: string | null } | null;
  position?: { title: string | null } | null;
};

export function payslipMonthName(month: number): string {
  return MONTH_NAMES[month - 1] ?? String(month);
}

export function buildPayslipStatementEmailHtml(params: {
  user: PayslipStatementEmailUser;
  periodMonth: number;
  periodYear: number;
  baseSalary: unknown;
  allowances: unknown;
  deductions: unknown;
  netSalary: unknown;
  status: string;
  payDate?: Date | null;
}): string {
  const { user, periodMonth, periodYear, baseSalary, allowances, deductions, netSalary, status, payDate } = params;
  const monthName = payslipMonthName(periodMonth);
  const payDateRow =
    payDate != null
      ? `
                <div class="detail-row">
                  <span class="label">Pay Date:</span>
                  <span class="value">${new Date(payDate).toLocaleDateString()}</span>
                </div>
                `
      : '';

  return `
        <!DOCTYPE html>
        <html>
        <head>
          <meta charset="utf-8">
          <title>Payroll Statement</title>
          <style>
            body { font-family: 'Segoe UI', Tahoma, Geneva, Verdana, sans-serif; line-height: 1.6; color: #333; margin: 0; padding: 0; }
            .container { max-width: 650px; margin: 0 auto; padding: 20px; background: #f8fafc; }
            .header { background: linear-gradient(135deg, #059669, #047857); color: white; padding: 30px 20px; text-align: center; border-radius: 12px 12px 0 0; box-shadow: 0 4px 6px rgba(0, 0, 0, 0.1); }
            .header h1 { margin: 0; font-size: 28px; font-weight: 700; }
            .header h2 { margin: 8px 0 0 0; font-size: 18px; font-weight: 400; opacity: 0.9; }
            .content { background: white; padding: 40px; border-radius: 0 0 12px 12px; box-shadow: 0 4px 6px rgba(0, 0, 0, 0.1); }
            .payroll-details { background: #f8fafc; padding: 25px; border-radius: 10px; margin: 25px 0; border: 1px solid #e2e8f0; }
            .payroll-details h3 { margin: 0 0 20px 0; color: #1e293b; font-size: 20px; font-weight: 600; }
            .detail-row { display: table; width: 100%; padding: 12px 0; border-bottom: 1px solid #e2e8f0; }
            .detail-row:last-child { border-bottom: none; font-weight: 600; font-size: 16px; background: #f1f5f9; margin: 10px -15px -15px -15px; padding: 15px; border-radius: 0 0 8px 8px; }
            .label { display: table-cell; width: 140px; color: #64748b; font-weight: 500; vertical-align: top; padding-right: 15px; }
            .value { display: table-cell; color: #1e293b; font-weight: 500; vertical-align: top; word-break: break-word; }
            .status { display: inline-block; padding: 6px 14px; border-radius: 20px; font-size: 12px; font-weight: 600; text-transform: uppercase; letter-spacing: 0.5px; }
            .status-pending { background: #fef3c7; color: #92400e; }
            .status-processed { background: #dbeafe; color: #1e40af; }
            .status-paid { background: #d1fae5; color: #065f46; }
            .footer { text-align: center; margin-top: 35px; color: #64748b; font-size: 14px; line-height: 1.5; }
            .footer p { margin: 5px 0; }
            .greeting { font-size: 16px; margin-bottom: 20px; }
            .amount { font-family: 'Courier New', monospace; font-weight: 600; }
            .email-link { color: #2563eb; text-decoration: none; }
            .email-link:hover { text-decoration: underline; }
          </style>
        </head>
        <body>
          <div class="container">
            <div class="header">
              <h1>WorkSyncPro</h1>
              <h2>Payroll Statement</h2>
            </div>
            <div class="content">
              <div class="greeting">
                <p>Dear <strong>${user.firstName} ${user.lastName}</strong>,</p>
                <p>Please find your payroll statement for <strong>${monthName} ${periodYear}</strong> below:</p>
              </div>

              <div class="payroll-details">
                <h3>Payroll Details</h3>
                <div class="detail-row">
                  <span class="label">Employee:</span>
                  <span class="value">${user.firstName} ${user.lastName}</span>
                </div>
                <div class="detail-row">
                  <span class="label">Email:</span>
                  <span class="value"><a href="mailto:${user.email}" class="email-link">${user.email}</a></span>
                </div>
                <div class="detail-row">
                  <span class="label">Department:</span>
                  <span class="value">${user.department?.name || 'N/A'}</span>
                </div>
                <div class="detail-row">
                  <span class="label">Position:</span>
                  <span class="value">${user.position?.title || 'N/A'}</span>
                </div>
                <div class="detail-row">
                  <span class="label">Pay Period:</span>
                  <span class="value">${monthName} ${periodYear}</span>
                </div>
                <div class="detail-row">
                  <span class="label">Base Salary:</span>
                  <span class="value amount">$${Number(baseSalary).toLocaleString()}</span>
                </div>
                <div class="detail-row">
                  <span class="label">Allowances:</span>
                  <span class="value amount">$${Number(allowances).toLocaleString()}</span>
                </div>
                <div class="detail-row">
                  <span class="label">Deductions:</span>
                  <span class="value amount">$${Number(deductions).toLocaleString()}</span>
                </div>
                <div class="detail-row">
                  <span class="label">Net Salary:</span>
                  <span class="value amount">$${Number(netSalary).toLocaleString()}</span>
                </div>
                <div class="detail-row">
                  <span class="label">Status:</span>
                  <span class="value">
                    <span class="status status-${status.toLowerCase()}">${status}</span>
                  </span>
                </div>
                ${payDateRow}
              </div>

              <p style="margin-top: 25px; padding: 15px; background: #f0f9ff; border-left: 4px solid #0ea5e9; border-radius: 4px;">
                <strong>Note:</strong> If you have any questions about this payroll statement, please contact your HR department.
              </p>

              <div class="footer">
                <p>This is an automated message from WorkSyncPro HR Management System.</p>
                <p>Generated on: ${new Date().toLocaleString()}</p>
              </div>
            </div>
          </div>
        </body>
        </html>
      `;
}
