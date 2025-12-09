import { CursorAgent } from '@cursor-ai/january';
import { SlopIssue } from './types.js';
import chalk from 'chalk';

export async function analyzeSlopHealth(agent: CursorAgent): Promise<SlopIssue[]> {
  console.log(chalk.bold('🔍 Analyzing code slop...\n'));

  try {
    const { conversation } = agent.submit({
      message: `
Compare the current branch against main and analyze the diff for AI-generated slop.

Run: git diff main...HEAD

Then analyze the diff for these issues:

1. **Excessive comments**: Obvious comments like "Initialize variable", "Check if exists", "Loop through array"
2. **Defensive code**: Unnecessary try/catch blocks, excessive null checks in trusted code paths
3. **Type casts**: 'as any' or unsafe type assertions to bypass TypeScript
4. **Style inconsistencies**: Sudden verbose naming, different formatting, patterns unlike the rest of the file

For EACH issue you find, create a JSON object with:
{
  "type": "excessive-comments" | "defensive-code" | "type-casts" | "style-inconsistency",
  "file": "path/to/file.ts",
  "line": 42,
  "severity": "low" | "medium" | "high",
  "description": "Brief description of the issue",
  "snippet": "The actual problematic code (1-2 lines)"
}

Return ONLY a JSON array of these objects, nothing else.
If no issues found, return empty array: []
      `.trim()
    });

    const result = await conversation;
    return parseSlopIssues(result);
  } catch (error) {
    console.error(chalk.red('Error analyzing code:'), error);
    return [];
  }
}

function parseSlopIssues(result: any): SlopIssue[] {
  const text = extractTextFromConversation(result);
  
  const jsonMatch = text.match(/\[[\s\S]*\]/);
  if (!jsonMatch) {
    console.log(chalk.yellow('⚠️  No structured issues found in response'));
    return [];
  }

  const issues = JSON.parse(jsonMatch[0]);
  
  if (!Array.isArray(issues)) {
    console.log(chalk.yellow('⚠️  Response was not an array'));
    return [];
  }

  console.log(chalk.green(`✓ Found ${issues.length} potential slop issues\n`));
  return issues;
}

function extractTextFromConversation(conversation: any): string {
  if (typeof conversation === 'string') return conversation;
  if (conversation?.text) return conversation.text;
  if (conversation?.content) return conversation.content;
  return JSON.stringify(conversation);
}