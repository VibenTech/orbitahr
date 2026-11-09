-- Starter workflows are paused until a marketing manager reviews and activates them.
INSERT INTO "MarketingAutomation" (id, name, trigger, action, "delayHours", "taskTitle", "isActive", "createdAt", "updatedAt") VALUES
('marketing-new-enquiry', 'New enquiry · First contact', 'NEW_LEAD', 'TASK', 0, 'Contact the new enquiry and confirm their requirements', false, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
('marketing-demo-followup', 'Demo completed · Sales follow-up', 'DEMO_COMPLETED', 'TASK', 24, 'Follow up after the demo and agree the next step', false, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
('marketing-onboarding', 'New customer · Onboarding check-in', 'TENANT_CREATED', 'TASK', 24, 'Check the customer’s onboarding progress', false, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP)
ON CONFLICT (id) DO NOTHING;
