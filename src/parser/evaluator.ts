export interface ParsedExpression {
  amount: number;
  rawExpression?: string;
  label: string;
  hasValidLabel: boolean;
  accountTag?: string;
}

/**
 * Evaluates a pure mathematical expression string safely without using eval().
 * Supports +, -, *, /, (), integers, and decimals.
 * Returns null if the expression is invalid.
 */
export function evaluateMath(expr: string): number | null {
  const cleanExpr = expr.trim();
  if (!cleanExpr) return null;

  // Lexer / tokenizer
  const tokens: string[] = [];
  let i = 0;
  while (i < cleanExpr.length) {
    const char = cleanExpr[i];

    if (/\s/.test(char)) {
      i++;
      continue;
    }

    if (/[0-9.]/.test(char)) {
      let numStr = '';
      while (i < cleanExpr.length && /[0-9.]/.test(cleanExpr[i])) {
        numStr += cleanExpr[i];
        i++;
      }
      if ((numStr.match(/\./g) || []).length > 1) return null; // Invalid number with multiple decimals
      tokens.push(numStr);
      continue;
    }

    if (['+', '-', '*', '/', '(', ')'].includes(char)) {
      tokens.push(char);
      i++;
      continue;
    }

    // Invalid character for pure math
    return null;
  }

  if (tokens.length === 0) return null;

  // Reject consecutive binary operators (e.g., "+ +", "* /", "+ *")
  const ops = ['+', '-', '*', '/'];
  for (let idx = 0; idx < tokens.length - 1; idx++) {
    if (ops.includes(tokens[idx]) && ops.includes(tokens[idx + 1])) {
      return null;
    }
  }

  // Recursive descent parser
  let tokenIdx = 0;

  function parsePrimary(): number | null {
    const token = tokens[tokenIdx];
    if (!token) return null;

    if (token === '(') {
      tokenIdx++;
      const val = parseExpression();
      if (tokens[tokenIdx] !== ')') return null;
      tokenIdx++;
      return val;
    }

    const num = parseFloat(token);
    if (isNaN(num)) return null;
    tokenIdx++;
    return num;
  }

  function parseTerm(): number | null {
    let left = parsePrimary();
    if (left === null) return null;

    while (tokenIdx < tokens.length && (tokens[tokenIdx] === '*' || tokens[tokenIdx] === '/')) {
      const op = tokens[tokenIdx];
      tokenIdx++;
      const right = parsePrimary();
      if (right === null) return null;

      if (op === '*') {
        left = left * right;
      } else if (op === '/') {
        if (right === 0) return null; // Division by zero
        left = left / right;
      }
    }
    return left;
  }

  function parseExpression(): number | null {
    let left = parseTerm();
    if (left === null) return null;

    while (tokenIdx < tokens.length && (tokens[tokenIdx] === '+' || tokens[tokenIdx] === '-')) {
      const op = tokens[tokenIdx];
      tokenIdx++;
      const right = parseTerm();
      if (right === null) return null;

      if (op === '+') {
        left = left + right;
      } else if (op === '-') {
        left = left - right;
      }
    }
    return left;
  }

  const result = parseExpression();
  if (result === null || tokenIdx !== tokens.length) return null;
  return Number(result.toFixed(2));
}

/**
 * Helper to check if a token string consists strictly of valid math characters (digits, operators, parens, spaces).
 */
function isMathChunk(str: string): boolean {
  return /^[0-9+\-*/.\s()]+$/.test(str.trim());
}

/**
 * Parses a raw user input string (e.g. "20*3 + 15 Chai @Cash" or "30 3 Kitkats") into a structured ParsedExpression object.
 */
export function evaluateExpression(input: string): ParsedExpression {
  let trimmed = input.trim();

  // 1. Extract optional @accountTag at the end or anywhere in the string
  let accountTag: string | undefined = undefined;
  const tagMatch = trimmed.match(/\s+@([a-zA-Z0-9_-]+)$/);
  if (tagMatch) {
    accountTag = tagMatch[1];
    trimmed = trimmed.replace(/\s+@([a-zA-Z0-9_-]+)$/, '').trim();
  }

  // 2. Separate arithmetic prefix from label
  const words = trimmed.split(/\s+/);
  let mathPrefixWords: string[] = [];
  let labelWords: string[] = [];

  let inMath = true;
  for (let idx = 0; idx < words.length; idx++) {
    const word = words[idx];
    if (inMath) {
      const isMath = isMathChunk(word);
      if (isMath) {
        if (mathPrefixWords.length === 0) {
          mathPrefixWords.push(word);
        } else {
          const prevWord = mathPrefixWords[mathPrefixWords.length - 1];
          const prevEndsWithOp = /[+\-*/(]$/.test(prevWord.trim());
          const currStartsWithOp = /^[+\-*/)]/.test(word.trim());
          const isOpOnly = /^([+\-*/()])$/.test(word.trim());

          if (prevEndsWithOp || currStartsWithOp || isOpOnly) {
            mathPrefixWords.push(word);
          } else {
            // Previous word was a complete number and current word starts a new number without an operator connecting them
            // e.g. "30" followed by "3" in "30 3 Kitkats"
            inMath = false;
            labelWords.push(word);
          }
        }
      } else {
        inMath = false;
        labelWords.push(word);
      }
    } else {
      labelWords.push(word);
    }
  }

  let mathPrefixStr = mathPrefixWords.join(' ').trim();
  let labelStr = labelWords.join(' ').trim();

  // Attempt math evaluation of the extracted prefix
  let evaluatedAmount = mathPrefixStr ? evaluateMath(mathPrefixStr) : null;

  if (evaluatedAmount === null) {
    if (mathPrefixWords.length > 0) {
      labelStr = trimmed;
      mathPrefixStr = '';
    }
    evaluatedAmount = 0;
  }

  // Determine if rawExpression should be stored
  // Spec & Invariant 3: Store rawExpression ONLY when the prefix contains an arithmetic operator (+, -, *, /)
  const hasOperator = /[+\-*/]/.test(mathPrefixStr);
  const rawExpression = (hasOperator && evaluatedAmount !== 0) ? mathPrefixStr : undefined;

  // Enforce label existence: any non-empty label string is valid
  let finalLabel = labelStr;
  let hasValidLabel = true;

  if (!finalLabel || finalLabel.trim().length === 0) {
    finalLabel = '';
    hasValidLabel = false;
  }

  return {
    amount: evaluatedAmount,
    rawExpression,
    label: finalLabel,
    hasValidLabel,
    accountTag,
  };
}

/**
 * Parses raw user input containing single, comma-separated, or newline-separated expressions
 * into an array of distinct ParsedExpression objects.
 */
export function parseMultiExpression(input: string): ParsedExpression[] {
  const trimmedInput = input.trim();
  if (!trimmedInput) return [];

  const rawItems = input.split(/[\n,]+/);
  const results: ParsedExpression[] = [];

  for (const rawItem of rawItems) {
    const itemTrimmed = rawItem.trim();
    if (itemTrimmed.length > 0) {
      results.push(evaluateExpression(itemTrimmed));
    }
  }

  return results;
}

