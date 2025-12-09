export interface SlopIssue {
    type: 'excessive-comments' | 'defensive-code' | 'type-casts' | 'style-inconsistency';
    file: string;
    line: number;
    severity: 'low' | 'medium' | 'high';
    description: string;
    snippet: string;
  }
  
  export interface SlopStats {
    total: number;
    high: number;
    medium: number;
    low: number;
    healthScore: number;
  }