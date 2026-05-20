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

export function renderProjectAddedEmail(
  firstName: string,
  projectName: string,
  role?: string,
): { subject: string; html: string } {
  const safeName = escapeHtml(firstName);
  const rows = [{ label: 'Project', value: projectName }];
  if (role) rows.push({ label: 'Your role', value: role });

  const inner = `
${emailPill('Project', 'indigo')}
${emailTitle('You were added to a project')}
${emailBody(`
  ${bodyParagraph(`Hi ${safeName},`)}
  ${bodyParagraph(`You have been added to a project in WorkSyncPro.`)}
  ${emailDetailCard(rows)}
  ${emailMutedNote(`Open WorkSyncPro to view tasks and collaborate with your team.`)}
`)}
`;

  return {
    subject: `You have been added to the project: ${projectName}`,
    html: transactionalDocument(inner),
  };
}
