import {
  bodyParagraph,
  emailBody,
  emailDetailCard,
  emailMutedNote,
  emailPill,
  emailTitle,
  escapeHtml,
} from './helpers';
import { transactionalDocument } from './layout';

export function renderTaskAssignedEmail(
  firstName: string,
  taskTitle: string,
  projectName: string,
  dueDate?: string,
): { subject: string; html: string } {
  const safeName = escapeHtml(firstName);
  const rows = [
    { label: 'Task', value: taskTitle },
    { label: 'Project', value: projectName },
  ];
  if (dueDate) rows.push({ label: 'Due', value: dueDate });

  const inner = `
${emailPill('Task assignment', 'indigo')}
${emailTitle('You were assigned a task')}
${emailBody(`
  ${bodyParagraph(`Hi ${safeName},`)}
  ${bodyParagraph(`You have a new task waiting in WorkSyncPro.`)}
  ${emailDetailCard(rows)}
  ${emailMutedNote(`Open WorkSyncPro to view details, comments, and attachments.`)}
`)}
`;

  return {
    subject: `You have been assigned a task: ${taskTitle}`,
    html: transactionalDocument(inner),
  };
}
