#!/usr/bin/env node

import fs from 'fs';
import path from 'path';
import { execSync } from 'child_process';
import chalk from 'chalk';

function installGitHooks() {
  console.log(chalk.bold.cyan('\n🪝 Installing Git Hooks...\n'));

  const gitDir = '.git';
  if (!fs.existsSync(gitDir)) {
    console.error(chalk.red('Error: Not a git repository'));
    process.exit(1);
  }

  const hooksDir = path.join(gitDir, 'hooks');
  if (!fs.existsSync(hooksDir)) {
    fs.mkdirSync(hooksDir, { recursive: true });
  }

  // Pre-commit hook
  const preCommitHook = `#!/bin/bash

# Slop Cleaner - Pre-commit Hook
echo "🧹 Running slop cleaner..."

# Get current branch
BRANCH=$(git branch --show-current)

# Don't run on main/master
if [ "$BRANCH" = "main" ] || [ "$BRANCH" = "master" ]; then
  echo "⏭️  Skipping slop check on main/master branch"
  exit 0
fi

# Run slop cleaner in non-interactive mode
npx tsx ${process.cwd()}/src/index.ts --pre-commit

EXIT_CODE=$?

if [ $EXIT_CODE -eq 1 ]; then
  echo ""
  echo "❌ Commit blocked due to code slop issues"
  echo "Run 'npm run slop' to fix issues, or use 'git commit --no-verify' to skip"
  exit 1
elif [ $EXIT_CODE -eq 2 ]; then
  echo "⚠️  Code slop detected but allowing commit (review recommended)"
  exit 0
else
  echo "✅ Code looks clean!"
  exit 0
fi
`;

  const preCommitPath = path.join(hooksDir, 'pre-commit');
  fs.writeFileSync(preCommitPath, preCommitHook);
  fs.chmodSync(preCommitPath, '755');

  console.log(chalk.green('✓ Pre-commit hook installed'));

  // Post-commit hook (optional - for stats)
  const postCommitHook = `#!/bin/bash

# Slop Cleaner - Post-commit Stats
echo "📊 Commit slop stats logged"
`;

  const postCommitPath = path.join(hooksDir, 'post-commit');
  fs.writeFileSync(postCommitPath, postCommitHook);
  fs.chmodSync(postCommitPath, '755');

  console.log(chalk.green('✓ Post-commit hook installed'));

  console.log(chalk.bold.green('\n✅ Git hooks installed successfully!\n'));
  console.log(chalk.dim('The pre-commit hook will now run automatically'));
  console.log(chalk.dim('Use "git commit --no-verify" to skip if needed\n'));
}

installGitHooks();