import { CursorAgent } from '@cursor-ai/january';
import chalk from 'chalk';
import { SlopIssue } from './types.js';
import { prompt, getSeverityBadge, formatType } from './utils.js';

export async function interactiveRemediation(agent: CursorAgent, issues: SlopIssue[]): Promise<void> {
  console.log(chalk.bold('\n🔧 Remediation Options:\n'));
  console.log('1. Auto-fix all issues');
  console.log('2. Fix by severity (high first)');
  console.log('3. Review and fix individually');
  console.log('4. Export report and exit\n');

  const choice = await prompt('Select option (1-4): ');

  switch (choice) {
    case '1':
      await autoFixAll(agent, issues);
      break;
    case '2':
      await fixBySeverity(agent, issues);
      break;
    case '3':
      await reviewIndividually(agent, issues);
      break;
    case '4':
      exportReport(issues);
      break;
    default:
      console.log(chalk.yellow('Invalid option'));
  }
}

async function autoFixAll(agent: CursorAgent, issues: SlopIssue[]): Promise<void> {
  console.log(chalk.yellow('\n⚡ Auto-fixing all issues...\n'));

  const { stream } = agent.submit({
    message: `
Remove all AI-generated slop from the files with these issues:

${JSON.stringify(issues, null, 2)}

For each issue:
- Remove excessive comments that humans wouldn't write
- Remove unnecessary defensive checks in trusted code paths
- Remove 'as any' casts and fix types properly
- Make code style consistent with the rest of the file

Rules:
- DO NOT change functionality
- DO NOT remove legitimate error handling
- Keep the code working exactly as before

At the end, provide ONLY a 1-3 sentence summary of what you changed.
    `.trim()
  });

  for await (const update of stream) {
    if (update.type === 'text-delta') {
      process.stdout.write(update.text);
    }
    if (update.type === 'tool-call-completed') {
      if (update.toolCall.type === 'write' || update.toolCall.type === 'edit') {
        const path = update.toolCall.args?.path || 'file';
        console.log(chalk.green(`\n✓ Fixed: ${path}`));
      }
    }
  }

  console.log(chalk.green.bold('\n✅ All fixes applied!\n'));
}

async function fixBySeverity(agent: CursorAgent, issues: SlopIssue[]): Promise<void> {
  const highSeverity = issues.filter(i => i.severity === 'high');
  
  if (highSeverity.length === 0) {
    console.log(chalk.green('No high-severity issues to fix!'));
    return;
  }

  console.log(chalk.red(`\n🔴 Fixing ${highSeverity.length} high-severity issues...\n`));

  for (const issue of highSeverity) {
    console.log(chalk.dim(`Fixing: ${issue.file}:${issue.line} - ${issue.description}`));
    
    const { conversation } = agent.submit({
      message: `
Fix this specific slop issue:
File: ${issue.file}
Line: ${issue.line}
Type: ${issue.type}
Problem: ${issue.description}

Remove the slop while preserving functionality.
Respond with only: "Fixed: [1 sentence summary]"
      `.trim()
    });

    await conversation;
  }

  console.log(chalk.green.bold('\n✅ High-severity issues fixed!\n'));
  
  const mediumSeverity = issues.filter(i => i.severity === 'medium');
  if (mediumSeverity.length > 0) {
    const continueWithMedium = await prompt(`Continue with ${mediumSeverity.length} medium severity issues? (y/n): `);
    if (continueWithMedium.toLowerCase() === 'y') {
      await fixMediumSeverity(agent, mediumSeverity);
    }
  }
}

async function fixMediumSeverity(agent: CursorAgent, issues: SlopIssue[]): Promise<void> {
  console.log(chalk.yellow(`\n🟡 Fixing ${issues.length} medium-severity issues...\n`));

  for (const issue of issues) {
    console.log(chalk.dim(`Fixing: ${issue.file}:${issue.line}`));
    
    const { conversation } = agent.submit({
      message: `Fix the slop at ${issue.file}:${issue.line}: ${issue.description}`
    });

    await conversation;
  }

  console.log(chalk.green.bold('\n✅ Medium-severity issues fixed!\n'));
}

async function reviewIndividually(agent: CursorAgent, issues: SlopIssue[]): Promise<void> {
  console.log(chalk.bold('\n👀 Review Mode\n'));

  for (let i = 0; i < issues.length; i++) {
    const issue = issues[i];
    
    console.log(chalk.gray('─'.repeat(60)));
    console.log(`${chalk.bold(`Issue ${i + 1}/${issues.length}`)} ${getSeverityBadge(issue.severity)}`);
    console.log(`${chalk.dim('File:')} ${issue.file}:${issue.line}`);
    console.log(`${chalk.dim('Type:')} ${formatType(issue.type)}`);
    console.log(`${chalk.dim('Issue:')} ${issue.description}\n`);
    console.log(chalk.dim(issue.snippet));
    console.log();

    const action = await prompt('Action: (f)ix, (s)kip, (q)uit: ');
    
    if (action.toLowerCase() === 'f') {
      console.log(chalk.yellow('Fixing...'));
      const { conversation } = agent.submit({
        message: `Fix the slop at ${issue.file}:${issue.line} - ${issue.description}. Respond with: "Fixed: [summary]"`
      });
      await conversation;
      console.log(chalk.green('✓ Fixed\n'));
    } else if (action.toLowerCase() === 'q') {
      break;
    } else {
      console.log(chalk.dim('Skipped\n'));
    }
  }
}

function exportReport(issues: SlopIssue[]): void {
  const report = {
    timestamp: new Date().toISOString(),
    totalIssues: issues.length,
    bySeverity: {
      high: issues.filter(i => i.severity === 'high').length,
      medium: issues.filter(i => i.severity === 'medium').length,
      low: issues.filter(i => i.severity === 'low').length,
    },
    issues
  };

  const filename = `slop-report-${Date.now()}.json`;
  require('fs').writeFileSync(filename, JSON.stringify(report, null, 2));
  
  console.log(chalk.green(`\n✓ Report exported to ${filename}\n`));
}