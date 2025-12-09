#!/usr/bin/env node

import { CursorAgent } from '@cursor-ai/january';
import chalk from 'chalk';
import { EventEmitter } from 'events';
import { analyzeSlopHealth } from './analyzer.js';
import { renderDashboard } from './dashboard.js';
import { interactiveRemediation } from './remediation.js';

EventEmitter.defaultMaxListeners = 20;

async function main() {
  const isPreCommit = process.argv.includes('--pre-commit');
  
  if (!isPreCommit) {
    console.log(chalk.bold.cyan('\n╔════════════════════════════════════════════════╗'));
    console.log(chalk.bold.cyan('║           🧹 Code Slop Cleaner                 ║'));
    console.log(chalk.bold.cyan('╚════════════════════════════════════════════════╝\n'));
  }

  const apiKey = process.env.CURSOR_API_KEY;
  if (!apiKey) {
    console.error(chalk.red('Error: CURSOR_API_KEY environment variable not set'));
    console.log(chalk.dim('Export your API key: export CURSOR_API_KEY=your_key_here'));
    process.exit(1);
  }

  const agent = new CursorAgent({
    apiKey,
    model: 'claude-4.5-sonnet',
    workingLocation: {
      type: 'local',
      localDirectory: process.cwd(),
    },
  });

  const issues = await analyzeSlopHealth(agent);
  
  if (issues.length > 0) {
    renderDashboard(issues);
    
    if (isPreCommit) {
      // Pre-commit mode: block if high severity issues
      const highSeverity = issues.filter(i => i.severity === 'high');
      if (highSeverity.length > 0) {
        console.log(chalk.red(`\n❌ Found ${highSeverity.length} high-severity slop issues\n`));
        process.exit(1); // Block commit
      } else {
        console.log(chalk.yellow(`\n⚠️  Found ${issues.length} slop issues (allowing commit)\n`));
        process.exit(2); // Allow but warn
      }
    } else {
      // Interactive mode
      await interactiveRemediation(agent, issues);
    }
  } else {
    console.log(chalk.green.bold('\n  ✨ No slop detected! Your code is clean.\n'));
    process.exit(0);
  }
}

main().catch((error) => {
  console.error(chalk.red('\n❌ Error:'), error.message);
  process.exit(1);
});