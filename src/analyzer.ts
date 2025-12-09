import { CursorAgent } from '@cursor-ai/january';
import { SlopIssue } from './types.js';
import chalk from 'chalk';
import { execSync } from 'child_process';

export async function analyzeSlopHealth(agent: CursorAgent): Promise<SlopIssue[]> {
  console.log(chalk.bold('🔍 Analyzing code slop...\n'));

  // Pre-check: Get git diff locally first (no agent needed)
  let diff: string;
  try {
    diff = execSync('git diff main...HEAD', { encoding: 'utf-8' });
  } catch (error) {
    console.log(chalk.yellow('⚠️  Could not get git diff. Make sure you have commits on this branch.'));
    return [];
  }

  if (!diff || diff.trim().length === 0) {
    console.log(chalk.green('✨ No changes detected against main branch'));
    return [];
  }

  // Quick local pre-filter: Only analyze if diff contains potential slop indicators
  const slopIndicators = [
    '// Initialize',
    '// Check if',
    '// Loop through',
    '// Add ',
    '// Get ',
    '// Set ',
    '// Return',
    'as any',
    'try {',
    'catch (error)',
    'catch (e)',
  ];

  const hasLikelySlop = slopIndicators.some(indicator => 
    diff.toLowerCase().includes(indicator.toLowerCase())
  );

  if (!hasLikelySlop) {
    console.log(chalk.green('✨ No obvious slop patterns detected in diff'));
    return [];
  }

  const diffLines = diff.split('\n').length;
  console.log(chalk.dim(`Analyzing ${diffLines} lines of changes...\n`));

  try {
    // Send pre-fetched diff to agent (saves a shell tool call)
    const { conversation } = agent.submit({
      message: `
Analyze this git diff for AI-generated slop. Focus ONLY on additions (lines starting with +).

${diff}

Return a JSON array of issues (or [] if none):
[{"type":"excessive-comments","file":"path.ts","line":10,"severity":"high","description":"brief desc","snippet":"code"}]

Valid types: excessive-comments, defensive-code, type-casts, style-inconsistency

Look for:
- Obvious comments (// Initialize, // Check if, // Loop)
- Unnecessary try/catch with no logging
- "as any" casts
- Suddenly verbose names

JSON only, no markdown:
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
  try {
    if (!Array.isArray(result) || result.length === 0) {
      return [];
    }

    const turn = result[0]?.turn;
    if (!turn?.steps) {
      return [];
    }

    const assistantMessage = turn.steps
      .filter((step: any) => step.type === 'assistantMessage')
      .pop();

    if (!assistantMessage?.message?.text) {
      return [];
    }

    let text = assistantMessage.message.text;

    // Remove markdown code blocks
    const codeBlockMatch = text.match(/```(?:json)?\s*(\[[\s\S]*?\])\s*```/);
    if (codeBlockMatch) {
      text = codeBlockMatch[1];
    }

    const jsonMatch = text.match(/\[\s*\{?[\s\S]*?\]/) || text.match(/\[\s*\]/);
    
    if (!jsonMatch) {
      return [];
    }

    const issues = JSON.parse(jsonMatch[0]);
    
    if (!Array.isArray(issues)) {
      return [];
    }

    const mappedIssues = issues.map((issue: any) => ({
      ...issue,
      type: mapIssueType(issue.type)
    }));

    const validIssues = mappedIssues.filter((issue: SlopIssue) => {
      return issue.type && issue.file && issue.line && issue.severity && issue.description;
    });

    if (validIssues.length > 0) {
      console.log(chalk.green(`✓ Found ${validIssues.length} slop issues\n`));
    }
    
    return validIssues;
    
  } catch (error) {
    console.error(chalk.red('Error parsing:'), error);
    return [];
  }
}

function mapIssueType(type: string): SlopIssue['type'] {
  const typeMap: Record<string, SlopIssue['type']> = {
    'excessive-comments': 'excessive-comments',
    'unnecessary-try-catch': 'defensive-code',
    'as-any': 'type-casts',
    'overly-verbose-name': 'style-inconsistency',
    'defensive-code': 'defensive-code',
    'type-casts': 'type-casts',
    'style-inconsistency': 'style-inconsistency'
  };

  return typeMap[type] || 'style-inconsistency';
}