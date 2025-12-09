#!/usr/bin/env node

import { CursorAgent } from '@cursor-ai/january';
import chalk from 'chalk';
import { analyzeSlopHealth } from './analyzer.js';
import { renderDashboard } from './dashboard.js';
import { interactiveRemediation } from './remediation.js';
import { EventEmitter } from 'events';

EventEmitter.defaultMaxListeners = 20; // Increase the limit

async function main() {
  console.log(chalk.bold.cyan('🧹 Code Slop Cleaner\n'));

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
    await interactiveRemediation(agent, issues);
  } else {
    console.log(chalk.green.bold('\n✨ No slop detected! Your code is clean.\n'));
  }
}

main().catch((error) => {
  console.error(chalk.red('\n❌ Error:'), error.message);
  process.exit(1);
});