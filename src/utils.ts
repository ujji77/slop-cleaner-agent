import chalk from 'chalk';
import { SlopIssue } from './types.js';
import * as readline from 'readline';

export function groupBy<T>(arr: T[], key: keyof T): Record<string, T[]> {
  return arr.reduce((acc, item) => {
    const group = String(item[key]);
    if (!acc[group]) acc[group] = [];
    acc[group].push(item);
    return acc;
  }, {} as Record<string, T[]>);
}

export function getIconForType(type: string): string {
  const icons: Record<string, string> = {
    'excessive-comments': '💬',
    'defensive-code': '🛡️',
    'type-casts': '🔧',
    'style-inconsistency': '🎨',
  };
  return icons[type] || '📌';
}

export function getSeverityBadge(severity: string): string {
  switch (severity) {
    case 'high': return chalk.red('⬤');
    case 'medium': return chalk.yellow('⬤');
    case 'low': return chalk.blue('⬤');
    default: return '○';
  }
}

export function formatType(type: string): string {
  return type.split('-').map(w => w.charAt(0).toUpperCase() + w.slice(1)).join(' ');
}

export function prompt(question: string): Promise<string> {
  const rl = readline.createInterface({
    input: process.stdin,
    output: process.stdout
  });

  return new Promise((resolve) => {
    rl.question(question, (answer) => {
      rl.close();
      resolve(answer.trim());
    });
  });
}

export function calculateHealthScore(issues: SlopIssue[]): number {
  const high = issues.filter(i => i.severity === 'high').length;
  const medium = issues.filter(i => i.severity === 'medium').length;
  const low = issues.filter(i => i.severity === 'low').length;
  
  return Math.max(0, 100 - (high * 10 + medium * 5 + low * 2));
}