import { CursorAgent } from '@cursor-ai/january';
import chalk from 'chalk';
import { SlopIssue } from './types.js';
import { prompt, getSeverityBadge, formatType } from './utils.js';

export async function interactiveRemediation(agent: CursorAgent, issues: SlopIssue[]): Promise<void> {
  console.log(chalk.bold.cyan('╔════════════════════════════════════════════════╗'));
  console.log(chalk.bold.cyan('║           🔧 Remediation Options               ║'));
  console.log(chalk.bold.cyan('╚════════════════════════════════════════════════╝\n'));
  
  console.log('  1. 🚀 Auto-fix all issues');
  console.log('  2. 🎯 Fix high-severity only');
  console.log('  3. 👀 Review individually');
  console.log('  4. 📄 Show detailed report');
  console.log('  5. 🚪 Exit\n');

  const choice = await prompt(chalk.cyan('  Select option (1-5): '));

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
      showDetailedReport(issues);
      await interactiveRemediation(agent, issues); // Loop back
      break;
    case '5':
      console.log(chalk.dim('\n  Exiting...\n'));
      break;
    default:
      console.log(chalk.yellow('\n  Invalid option\n'));
  }
}

async function autoFixAll(agent: CursorAgent, issues: SlopIssue[]): Promise<void> {
  console.log(chalk.yellow('\n  ⚡ Auto-fixing all issues...\n'));

  const startTime = Date.now();
  let filesFixed = new Set<string>();

  const { stream } = agent.submit({
    message: `
Fix these slop issues. For each file, make ALL fixes at once:

${JSON.stringify(issues, null, 2)}

Rules:
- Remove obvious comments
- Remove unnecessary try/catch
- Fix "as any" with proper types
- Shorten verbose names
- Keep functionality identical

Respond with: "Fixed N issues in M files: [summary]"
    `.trim()
  });

  for await (const update of stream) {
    if (update.type === 'text-delta') {
      process.stdout.write(chalk.dim(update.text));
    }
    if (update.type === 'tool-call-completed') {
      if (update.toolCall.type === 'write' || update.toolCall.type === 'edit') {
        const path = (update.toolCall.args as any)?.path;
        if (path) {
          filesFixed.add(path);
          console.log(chalk.green(`\n  ✓ Fixed: ${path.replace(process.cwd(), '.')}`));
        }
      }
    }
  }

  const duration = ((Date.now() - startTime) / 1000).toFixed(1);
  
  console.log(chalk.green.bold(`\n  ✅ Complete! Fixed ${filesFixed.size} file(s) in ${duration}s\n`));
  console.log(chalk.dim('  💡 Review changes with: git diff\n'));
}

async function fixBySeverity(agent: CursorAgent, issues: SlopIssue[]): Promise<void> {
  const highSeverity = issues.filter(i => i.severity === 'high');
  
  if (highSeverity.length === 0) {
    console.log(chalk.green('\n  ✨ No high-severity issues!\n'));
    return;
  }

  console.log(chalk.red(`\n  🔴 Fixing ${highSeverity.length} high-severity issues...\n`));

  const groupedByFile = highSeverity.reduce((acc, issue) => {
    if (!acc[issue.file]) acc[issue.file] = [];
    acc[issue.file].push(issue);
    return acc;
  }, {} as Record<string, SlopIssue[]>);

  for (const [file, fileIssues] of Object.entries(groupedByFile)) {
    console.log(chalk.dim(`  Processing ${file}...`));
    
    const { conversation } = agent.submit({
      message: `Fix these high-severity issues in ${file}:\n${JSON.stringify(fileIssues, null, 2)}`
    });

    await conversation;
    console.log(chalk.green(`  ✓ Fixed ${fileIssues.length} issue(s) in ${file}`));
  }

  console.log(chalk.green.bold('\n  ✅ High-severity issues resolved!\n'));
}

async function reviewIndividually(agent: CursorAgent, issues: SlopIssue[]): Promise<void> {
  console.log(chalk.bold('\n  👀 Review Mode\n'));

  for (let i = 0; i < issues.length; i++) {
    const issue = issues[i];
    
    console.log(chalk.cyan('  ─'.repeat(30)));
    console.log(`  ${chalk.bold(`Issue ${i + 1}/${issues.length}`)} ${getSeverityBadge(issue.severity)} ${chalk.dim(issue.severity)}`);
    console.log(`  ${chalk.dim('File:')} ${issue.file}:${chalk.white(issue.line)}`);
    console.log(`  ${chalk.dim('Type:')} ${formatType(issue.type)}`);
    console.log(`  ${chalk.dim('Issue:')} ${issue.description}\n`);
    console.log(chalk.dim(`  ${issue.snippet}\n`));

    const action = await prompt(chalk.cyan('  Action: (f)ix, (s)kip, (q)uit: '));
    
    if (action.toLowerCase() === 'f') {
      console.log(chalk.yellow('  ⚡ Fixing...'));
      const { conversation } = agent.submit({
        message: `Fix: ${issue.file}:${issue.line} - ${issue.description}. Reply "Done" when fixed.`
      });
      await conversation;
      console.log(chalk.green('  ✓ Fixed\n'));
    } else if (action.toLowerCase() === 'q') {
      break;
    } else {
      console.log(chalk.dim('  ⏭️  Skipped\n'));
    }
  }
}

function showDetailedReport(issues: SlopIssue[]): void {
  console.log(chalk.bold.cyan('\n╔════════════════════════════════════════════════╗'));
  console.log(chalk.bold.cyan('║           📄 Detailed Issue Report            ║'));
  console.log(chalk.bold.cyan('╚════════════════════════════════════════════════╝\n'));

  const byFile = issues.reduce((acc, issue) => {
    if (!acc[issue.file]) acc[issue.file] = [];
    acc[issue.file].push(issue);
    return acc;
  }, {} as Record<string, SlopIssue[]>);

  for (const [file, fileIssues] of Object.entries(byFile)) {
    console.log(chalk.bold(`\n  📁 ${file}`));
    console.log(chalk.gray(`     ${fileIssues.length} issue(s)\n`));

    fileIssues.forEach((issue, idx) => {
      const prefix = idx === fileIssues.length - 1 ? '     └─' : '     ├─';
      console.log(`${prefix} ${getSeverityBadge(issue.severity)} Line ${issue.line}: ${formatType(issue.type)}`);
      console.log(`        ${chalk.dim(issue.description)}`);
      console.log(chalk.gray(`        "${issue.snippet}"`));
      console.log();
    });
  }

  console.log(chalk.dim('  Press Enter to return to menu...'));
}