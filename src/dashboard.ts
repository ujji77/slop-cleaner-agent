import chalk from 'chalk';
import { SlopIssue, SlopStats } from './types.js';
import { groupBy, getIconForType, getSeverityBadge, formatType, calculateHealthScore } from './utils.js';

export function renderDashboard(issues: SlopIssue[]): void {
  console.log(chalk.bold.cyan('\n╔════════════════════════════════════════════════╗'));
  console.log(chalk.bold.cyan('║       📊 Code Slop Health Dashboard           ║'));
  console.log(chalk.bold.cyan('╚════════════════════════════════════════════════╝\n'));

  const stats: SlopStats = {
    total: issues.length,
    high: issues.filter(i => i.severity === 'high').length,
    medium: issues.filter(i => i.severity === 'medium').length,
    low: issues.filter(i => i.severity === 'low').length,
    healthScore: calculateHealthScore(issues)
  };

  // Health score with visual indicator
  const scoreColor = stats.healthScore >= 80 ? chalk.green : 
                     stats.healthScore >= 50 ? chalk.yellow : 
                     chalk.red;

  const healthBar = renderHealthBar(stats.healthScore);
  
  console.log(scoreColor.bold(`  Health Score: ${stats.healthScore}/100`));
  console.log(`  ${healthBar}\n`);
  
  // Summary boxes
  const highBox = stats.high > 0 ? chalk.red.bold(` ${stats.high} `) : chalk.gray(` ${stats.high} `);
  const medBox = stats.medium > 0 ? chalk.yellow.bold(` ${stats.medium} `) : chalk.gray(` ${stats.medium} `);
  const lowBox = stats.low > 0 ? chalk.blue.bold(` ${stats.low} `) : chalk.gray(` ${stats.low} `);

  console.log(`  ${chalk.red('●')} High:   ${highBox}    ${chalk.yellow('●')} Medium: ${medBox}    ${chalk.blue('●')} Low:    ${lowBox}\n`);
  console.log(chalk.gray('  ─'.repeat(25)));

  // Group by type
  const byType = groupBy(issues, 'type');
  
  console.log(chalk.bold('\n  📋 Issues by Category:\n'));
  
  const sortedTypes = Object.entries(byType).sort(([, a], [, b]) => b.length - a.length);
  
  for (const [type, typeIssues] of sortedTypes) {
    const icon = getIconForType(type);
    const typeLabel = formatType(type);
    const count = chalk.bold.white(`(${typeIssues.length})`);
    
    console.log(`  ${icon}  ${chalk.bold(typeLabel)} ${count}`);
    
    // Show top 2 for each type
    typeIssues.slice(0, 2).forEach((issue, idx) => {
      const severityBadge = getSeverityBadge(issue.severity);
      const prefix = idx === typeIssues.length - 1 && typeIssues.length <= 2 ? '     └─' : '     ├─';
      console.log(`${prefix} ${severityBadge} ${chalk.dim(issue.file)}:${chalk.white(issue.line)}`);
      console.log(`        ${chalk.dim(truncate(issue.description, 50))}`);
    });
    
    if (typeIssues.length > 2) {
      console.log(`     └─ ${chalk.dim(`...and ${typeIssues.length - 2} more`)}`);
    }
    console.log();
  }

  // Compact visual graph
  renderCompactGraph(byType);
  
  // Helpful tip based on score
  if (stats.healthScore < 50) {
    console.log(chalk.yellow('  💡 Tip: Your code has significant AI-generated patterns'));
  } else if (stats.healthScore < 80) {
    console.log(chalk.blue('  💡 Tip: Good progress! A few more improvements needed'));
  }
  console.log();
}

function renderHealthBar(score: number): string {
  const barLength = 30;
  const filled = Math.round((score / 100) * barLength);
  const empty = barLength - filled;
  
  let bar = '';
  
  if (score >= 80) {
    bar = chalk.green('█'.repeat(filled)) + chalk.gray('░'.repeat(empty));
  } else if (score >= 50) {
    bar = chalk.yellow('█'.repeat(filled)) + chalk.gray('░'.repeat(empty));
  } else {
    bar = chalk.red('█'.repeat(filled)) + chalk.gray('░'.repeat(empty));
  }
  
  return `[${bar}]`;
}

function renderCompactGraph(byType: Record<string, SlopIssue[]>): void {
  const maxCount = Math.max(...Object.values(byType).map(arr => arr.length), 1);
  const maxBarLength = 20;
  
  for (const [type, issues] of Object.entries(byType)) {
    const barLength = Math.round((issues.length / maxCount) * maxBarLength);
    const bar = chalk.red('▓'.repeat(barLength)) + chalk.gray('░'.repeat(maxBarLength - barLength));
    const label = formatType(type).substring(0, 18).padEnd(18);
    console.log(`  ${chalk.dim(label)} ${bar} ${chalk.bold(issues.length)}`);
  }
}

function truncate(str: string, maxLen: number): string {
  return str.length > maxLen ? str.substring(0, maxLen) + '...' : str;
}