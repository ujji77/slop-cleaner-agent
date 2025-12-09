import chalk from 'chalk';
import { SlopIssue, SlopStats } from './types.js';
import { groupBy, getIconForType, getSeverityBadge, formatType, calculateHealthScore } from './utils.js';

export function renderDashboard(issues: SlopIssue[]): void {
  console.log(chalk.bold.underline('\n📊 Code Slop Health Dashboard\n'));

  const stats: SlopStats = {
    total: issues.length,
    high: issues.filter(i => i.severity === 'high').length,
    medium: issues.filter(i => i.severity === 'medium').length,
    low: issues.filter(i => i.severity === 'low').length,
    healthScore: calculateHealthScore(issues)
  };

  const scoreColor = stats.healthScore >= 80 ? chalk.green : 
                     stats.healthScore >= 50 ? chalk.yellow : 
                     chalk.red;

  console.log(scoreColor.bold(`Health Score: ${stats.healthScore}/100`));
  console.log(chalk.gray('─'.repeat(50)));
  
  console.log(`${chalk.red('●')} High Severity:   ${stats.high}`);
  console.log(`${chalk.yellow('●')} Medium Severity: ${stats.medium}`);
  console.log(`${chalk.blue('●')} Low Severity:    ${stats.low}`);
  console.log(chalk.gray('─'.repeat(50)));

  const byType = groupBy(issues, 'type');
  
  console.log(chalk.bold('\n📋 Issues by Category:\n'));
  
  for (const [type, typeIssues] of Object.entries(byType)) {
    const icon = getIconForType(type);
    console.log(`${icon} ${formatType(type)}: ${typeIssues.length}`);
    
    typeIssues.slice(0, 3).forEach(issue => {
      const severityBadge = getSeverityBadge(issue.severity);
      console.log(`  ${severityBadge} ${chalk.dim(issue.file)}:${issue.line}`);
      console.log(`    ${chalk.dim(issue.description)}`);
    });
    
    if (typeIssues.length > 3) {
      console.log(chalk.dim(`    ... and ${typeIssues.length - 3} more\n`));
    } else {
      console.log();
    }
  }

  renderGraph(byType);
}

function renderGraph(byType: Record<string, SlopIssue[]>): void {
  console.log(chalk.bold('\n📈 Slop Distribution:\n'));
  
  const maxCount = Math.max(...Object.values(byType).map(arr => arr.length), 1);
  const maxBarLength = 30;
  
  for (const [type, issues] of Object.entries(byType)) {
    const barLength = Math.round((issues.length / maxCount) * maxBarLength);
    const bar = chalk.red('█'.repeat(barLength)) + chalk.gray('░'.repeat(maxBarLength - barLength));
    const label = formatType(type).padEnd(20);
    console.log(`${label} ${bar} ${issues.length}`);
  }
  console.log();
}