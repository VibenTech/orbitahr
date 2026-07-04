'use client';

import { useState, useEffect } from 'react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Switch } from '@/components/ui/switch';
import { Textarea } from '@/components/ui/textarea';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Badge } from '@/components/ui/badge';
import { Separator } from '@/components/ui/separator';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { Calendar, Clock, Mail, Settings, DollarSign, Users, AlertTriangle, CheckCircle } from 'lucide-react';
import { usePayrollSettings, useUpdatePayrollSettings, useNextPayrollDate } from '@/lib/hooks/use-payroll-settings';
import { useUser } from '@/lib/stores/auth-store';
import { useHasPermission } from '@/components/auth/permission-guard';
import { z } from 'zod';
import { toast } from 'sonner';
import { LIMITS, optionalLongText, validateForm } from '@/lib/validation/limits';
import { useTranslation } from 'react-i18next';

interface PayrollSettings {
  id: string;
  payrollCycle: 'monthly' | 'bi-weekly' | 'weekly';
  payrollDay: number;
  payrollDayOfWeek?: number;
  specificPayrollDay?: number; // Day of month (1-31)
  autoGeneratePayrolls: boolean;
  notificationEnabled: boolean;
  notificationRoles: string[];
  emailTemplate?: string;
  defaultAllowances: number;
  defaultDeductions: number;
  taxRate: number;
  socialSecurityRate: number;
  medicareRate: number;
  currency: string;
}

const payrollSettingsSchema = z.object({
  payrollCycle: z.enum(['monthly', 'bi-weekly', 'weekly']).optional(),
  payrollDay: z.coerce.number().int().min(1).max(31).optional().nullable(),
  payrollDayOfWeek: z.coerce.number().int().min(0).max(6).optional().nullable(),
  specificPayrollDay: z.coerce.number().int().min(1).max(31).optional().nullable(),
  autoGeneratePayrolls: z.boolean().optional(),
  notificationEnabled: z.boolean().optional(),
  notificationRoles: z.array(z.string()).optional(),
  emailTemplate: optionalLongText("Email template", LIMITS.LONG),
  defaultAllowances: z.coerce.number({ invalid_type_error: "Default allowances must be a number" }).min(0, "Default allowances cannot be negative").max(LIMITS.MONEY_MAX, "Default allowances limit exceeded"),
  defaultDeductions: z.coerce.number({ invalid_type_error: "Default deductions must be a number" }).min(0, "Default deductions cannot be negative").max(LIMITS.MONEY_MAX, "Default deductions limit exceeded"),
  taxRate: z.coerce.number({ invalid_type_error: "Tax rate must be a number" }).min(0, "Tax rate cannot be negative").max(100, "Tax rate cannot exceed 100%"),
  socialSecurityRate: z.coerce.number({ invalid_type_error: "Social Security rate must be a number" }).min(0, "Social Security rate cannot be negative").max(100, "Social Security rate cannot exceed 100%"),
  medicareRate: z.coerce.number({ invalid_type_error: "Medicare rate must be a number" }).min(0, "Medicare rate cannot be negative").max(100, "Medicare rate cannot exceed 100%"),
  currency: z.string().min(3, "Currency must be exactly 3 characters").max(3, "Currency must be exactly 3 characters"),
})

export function PayrollSettings() {
  const { t } = useTranslation();
  const user = useUser();
  const hasPermission = useHasPermission();
  const { data: settings, isLoading: settingsLoading } = usePayrollSettings();
  const { data: nextPayrollData, isLoading: nextPayrollLoading } = useNextPayrollDate();
  const updateSettingsMutation = useUpdatePayrollSettings();

  const [formData, setFormData] = useState<Partial<PayrollSettings>>({});
  const [hasChanges, setHasChanges] = useState(false);

  useEffect(() => {
    if (settings) {
      setFormData(settings);
    }
  }, [settings]);

  useEffect(() => {
    if (settings && formData) {
      const changed = Object.keys(formData).some(key => {
        const formValue = formData[key as keyof PayrollSettings];
        const originalValue = settings[key as keyof PayrollSettings];
        return formValue !== originalValue;
      });
      setHasChanges(changed);
    }
  }, [formData, settings]);

  const handleInputChange = (field: keyof PayrollSettings, value: any) => {
    setFormData(prev => ({
      ...prev,
      [field]: value
    }));
  };

  const handleNotificationRoleToggle = (role: string) => {
    const currentRoles = formData.notificationRoles || [];
    const newRoles = currentRoles.includes(role)
      ? currentRoles.filter(r => r !== role)
      : [...currentRoles, role];
    
    handleInputChange('notificationRoles', newRoles);
  };

  const handleSave = async () => {
    const validation = validateForm(payrollSettingsSchema, formData);
    if (!validation.success) {
      toast.error(validation.firstError);
      return;
    }
    try {
      await updateSettingsMutation.mutateAsync(formData);
      setHasChanges(false);
    } catch (error) {
      // Error is handled by the mutation
    }
  };

  const getMonthName = (month: number) => {
    const months = [
      t('settings.payroll.months.january', 'January'),
      t('settings.payroll.months.february', 'February'),
      t('settings.payroll.months.march', 'March'),
      t('settings.payroll.months.april', 'April'),
      t('settings.payroll.months.may', 'May'),
      t('settings.payroll.months.june', 'June'),
      t('settings.payroll.months.july', 'July'),
      t('settings.payroll.months.august', 'August'),
      t('settings.payroll.months.september', 'September'),
      t('settings.payroll.months.october', 'October'),
      t('settings.payroll.months.november', 'November'),
      t('settings.payroll.months.december', 'December')
    ];
    return months[month - 1] || '';
  };

  const getDayName = (day: number) => {
    const days = [
      t('settings.payroll.days.sunday', 'Sunday'),
      t('settings.payroll.days.monday', 'Monday'),
      t('settings.payroll.days.tuesday', 'Tuesday'),
      t('settings.payroll.days.wednesday', 'Wednesday'),
      t('settings.payroll.days.thursday', 'Thursday'),
      t('settings.payroll.days.friday', 'Friday'),
      t('settings.payroll.days.saturday', 'Saturday')
    ];
    return days[day] || '';
  };

  if (settingsLoading) {
    return (
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Settings className="h-5 w-5" />
            {t("settings.payroll.title", "Payroll Settings")}
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="flex items-center justify-center py-8">
            <div className="text-muted-foreground">{t("settings.payroll.loading", "Loading payroll settings...")}</div>
          </div>
        </CardContent>
      </Card>
    );
  }

  if (!hasPermission('settings:edit')) {
    return (
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Settings className="h-5 w-5" />
            {t("settings.payroll.title", "Payroll Settings")}
          </CardTitle>
        </CardHeader>
        <CardContent>
          <Alert>
            <AlertTriangle className="h-4 w-4" />
            <AlertDescription>
              {t("settings.payroll.no_permission", "You don't have permission to access payroll settings. Only HR and Admin users can configure payroll settings.")}
            </AlertDescription>
          </Alert>
        </CardContent>
      </Card>
    );
  }

  return (
    <div className="space-y-6">
      {/* Next Payroll Date Card */}
      {nextPayrollData && (
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Calendar className="h-5 w-5" />
              {t("settings.payroll.next_date_title", "Next Payroll Date")}
            </CardTitle>
            <CardDescription>
              {t("settings.payroll.next_date_desc", "Information about the next scheduled payroll generation")}
            </CardDescription>
          </CardHeader>
          <CardContent>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <div className="flex items-center gap-2">
                <Clock className="h-4 w-4 text-muted-foreground" />
                <div>
                  <p className="text-sm font-medium">{t("settings.payroll.next_gen", "Next Generation")}</p>
                  <p className="text-sm text-muted-foreground">
                    {new Date(nextPayrollData.nextPayrollDate).toLocaleDateString()}
                  </p>
                </div>
              </div>
              <div className="flex items-center gap-2">
                <Settings className="h-4 w-4 text-muted-foreground" />
                <div>
                  <p className="text-sm font-medium">{t("settings.payroll.cycle", "Cycle")}</p>
                  <p className="text-sm text-muted-foreground capitalize">
                    {nextPayrollData.payrollCycle}
                  </p>
                </div>
              </div>
              <div className="flex items-center gap-2">
                <CheckCircle className="h-4 w-4 text-muted-foreground" />
                <div>
                  <p className="text-sm font-medium">{t("settings.payroll.auto_gen", "Auto Generation")}</p>
                  <Badge variant={formData.autoGeneratePayrolls ? "default" : "secondary"}>
                    {formData.autoGeneratePayrolls ? t("settings.payroll.enabled", "Enabled") : t("settings.payroll.disabled", "Disabled")}
                  </Badge>
                </div>
              </div>
            </div>
          </CardContent>
        </Card>
      )}

      {/* Payroll Settings Form */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Settings className="h-5 w-5" />
            {t("settings.payroll.config_title", "Payroll Configuration")}
          </CardTitle>
          <CardDescription>
            {t("settings.payroll.config_desc", "Configure payroll generation schedule, notifications, and default values")}
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-6">
          {/* Payroll Cycle Settings */}
          <div className="space-y-4">
            <h3 className="text-lg font-medium">{t("settings.payroll.schedule", "Payroll Schedule")}</h3>
            
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label htmlFor="payrollCycle">{t("settings.payroll.payroll_cycle", "Payroll Cycle")}</Label>
                <Select
                  value={formData.payrollCycle || 'monthly'}
                  onValueChange={(value) => handleInputChange('payrollCycle', value)}
                >
                  <SelectTrigger>
                    <SelectValue placeholder={t("settings.payroll.cycle_placeholder", "Select cycle")} />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="monthly">{t("settings.payroll.monthly", "Monthly")}</SelectItem>
                    <SelectItem value="bi-weekly">{t("settings.payroll.bi_weekly", "Bi-weekly")}</SelectItem>
                    <SelectItem value="weekly">{t("settings.payroll.weekly", "Weekly")}</SelectItem>
                  </SelectContent>
                </Select>
              </div>

              {formData.payrollCycle === 'monthly' && (
                <div className="space-y-2">
                  <Label htmlFor="specificPayrollDay">{t("settings.payroll.day_of_month", "Day of Month")}</Label>
                  <Input
                    id="specificPayrollDay"
                    type="number"
                    min="1"
                    max="31"
                    value={formData.specificPayrollDay || formData.payrollDay || 1}
                    onChange={(e) => {
                      const value = e.target.value ? parseInt(e.target.value) : 1;
                      handleInputChange('specificPayrollDay', value);
                      handleInputChange('payrollDay', value); // Keep both in sync
                    }}
                    placeholder={t("settings.payroll.day_of_month_placeholder", "e.g., 2 for 2nd of every month")}
                  />
                  <p className="text-sm text-muted-foreground">
                    {t("settings.payroll.day_of_month_help", "Payrolls will be generated on this day of every month (1-31)")}
                  </p>
                </div>
              )}

              {(formData.payrollCycle === 'weekly' || formData.payrollCycle === 'bi-weekly') && (
                <div className="space-y-2">
                  <Label htmlFor="payrollDayOfWeek">{t("settings.payroll.day_of_week", "Day of Week")}</Label>
                  <Select
                    value={formData.payrollDayOfWeek?.toString() || '1'}
                    onValueChange={(value) => handleInputChange('payrollDayOfWeek', parseInt(value))}
                  >
                    <SelectTrigger>
                      <SelectValue placeholder={t("settings.payroll.day_placeholder", "Select day")} />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="0">{t("settings.payroll.days.sunday", "Sunday")}</SelectItem>
                      <SelectItem value="1">{t("settings.payroll.days.monday", "Monday")}</SelectItem>
                      <SelectItem value="2">{t("settings.payroll.days.tuesday", "Tuesday")}</SelectItem>
                      <SelectItem value="3">{t("settings.payroll.days.wednesday", "Wednesday")}</SelectItem>
                      <SelectItem value="4">{t("settings.payroll.days.thursday", "Thursday")}</SelectItem>
                      <SelectItem value="5">{t("settings.payroll.days.friday", "Friday")}</SelectItem>
                      <SelectItem value="6">{t("settings.payroll.days.saturday", "Saturday")}</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
              )}
            </div>
          </div>

          <Separator />

          {/* Auto Generation Settings */}
          <div className="space-y-4">
            <h3 className="text-lg font-medium">{t("settings.payroll.automation", "Automation")}</h3>
            
            <div className="flex items-center justify-between">
              <div className="space-y-0.5">
                <Label htmlFor="autoGenerate">{t("settings.payroll.auto_generate", "Auto Generate Payrolls")}</Label>
                <p className="text-sm text-muted-foreground">
                  {t("settings.payroll.auto_generate_desc", "Automatically generate payrolls based on the schedule")}
                </p>
              </div>
              <Switch
                id="autoGenerate"
                checked={formData.autoGeneratePayrolls || false}
                onCheckedChange={(checked) => handleInputChange('autoGeneratePayrolls', checked)}
              />
            </div>
          </div>

          <Separator />

          {/* Notification Settings */}
          <div className="space-y-4">
            <h3 className="text-lg font-medium flex items-center gap-2">
              <Mail className="h-4 w-4" />
              {t("settings.payroll.notifications", "Notifications")}
            </h3>
            
            <div className="flex items-center justify-between">
              <div className="space-y-0.5">
                <Label htmlFor="notifications">{t("settings.payroll.enable_notif", "Enable Notifications")}</Label>
                <p className="text-sm text-muted-foreground">
                  {t("settings.payroll.enable_notif_desc", "Send email notifications when payrolls are generated")}
                </p>
              </div>
              <Switch
                id="notifications"
                checked={formData.notificationEnabled || false}
                onCheckedChange={(checked) => handleInputChange('notificationEnabled', checked)}
              />
            </div>

            {formData.notificationEnabled && (
              <div className="space-y-2">
                <Label>{t("settings.payroll.notify_roles", "Notify Roles")}</Label>
                <div className="flex flex-wrap gap-2">
                  {['ADMIN', 'HR', 'MANAGER'].map((role) => (
                    <Badge
                      key={role}
                      variant={formData.notificationRoles?.includes(role) ? "default" : "outline"}
                      className="cursor-pointer"
                      onClick={() => handleNotificationRoleToggle(role)}
                    >
                      {role}
                    </Badge>
                  ))}
                </div>
              </div>
            )}

            {formData.notificationEnabled && (
              <div className="space-y-2">
                <Label htmlFor="emailTemplate">{t("settings.payroll.email_template", "Email Template")}</Label>
                <Textarea
                  id="emailTemplate"
                  placeholder={t("settings.payroll.email_template_placeholder", "Custom email template for payroll notifications...")}
                  value={formData.emailTemplate || ''}
                  onChange={(e) => handleInputChange('emailTemplate', e.target.value)}
                  rows={4}
                />
              </div>
            )}
          </div>

          <Separator />

          {/* Default Financial Settings */}
          <div className="space-y-4">
            <h3 className="text-lg font-medium flex items-center gap-2">
              <DollarSign className="h-4 w-4" />
              {t("settings.payroll.financial_defaults", "Default Financial Settings")}
            </h3>
            
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label htmlFor="defaultAllowances">{t("settings.payroll.default_allowances", "Default Allowances")}</Label>
                <Input
                  id="defaultAllowances"
                  type="number"
                  step="0.01"
                  min="0"
                  value={formData.defaultAllowances || 0}
                  onChange={(e) => handleInputChange('defaultAllowances', parseFloat(e.target.value))}
                />
              </div>

              <div className="space-y-2">
                <Label htmlFor="defaultDeductions">{t("settings.payroll.default_deductions", "Default Deductions")}</Label>
                <Input
                  id="defaultDeductions"
                  type="number"
                  step="0.01"
                  min="0"
                  value={formData.defaultDeductions || 0}
                  onChange={(e) => handleInputChange('defaultDeductions', parseFloat(e.target.value))}
                />
              </div>

              <div className="space-y-2">
                <Label htmlFor="taxRate">{t("settings.payroll.tax_rate", "Tax Rate (%)")}</Label>
                <Input
                  id="taxRate"
                  type="number"
                  step="0.01"
                  min="0"
                  max="100"
                  value={formData.taxRate || 0}
                  onChange={(e) => handleInputChange('taxRate', parseFloat(e.target.value))}
                />
              </div>

              <div className="space-y-2">
                <Label htmlFor="socialSecurityRate">{t("settings.payroll.social_security", "Social Security Rate (%)")}</Label>
                <Input
                  id="socialSecurityRate"
                  type="number"
                  step="0.01"
                  min="0"
                  max="100"
                  value={formData.socialSecurityRate || 0}
                  onChange={(e) => handleInputChange('socialSecurityRate', parseFloat(e.target.value))}
                />
              </div>

              <div className="space-y-2">
                <Label htmlFor="medicareRate">{t("settings.payroll.medicare", "Medicare Rate (%)")}</Label>
                <Input
                  id="medicareRate"
                  type="number"
                  step="0.01"
                  min="0"
                  max="100"
                  value={formData.medicareRate || 0}
                  onChange={(e) => handleInputChange('medicareRate', parseFloat(e.target.value))}
                />
              </div>

              <div className="space-y-2">
                <Label htmlFor="currency">{t("settings.payroll.currency", "Currency")}</Label>
                <Input
                  id="currency"
                  type="text"
                  maxLength={3}
                  value={formData.currency || 'USD'}
                  onChange={(e) => handleInputChange('currency', e.target.value.toUpperCase())}
                />
              </div>
            </div>
          </div>

          {/* Save Button */}
          <div className="flex justify-end pt-4">
            <Button
              onClick={handleSave}
              disabled={!hasChanges || updateSettingsMutation.isPending}
            >
              {updateSettingsMutation.isPending ? t("settings.payroll.saving", "Saving...") : t("settings.payroll.save_settings", "Save Settings")}
            </Button>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
