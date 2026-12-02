import type { ReactNode } from 'react';

const KEYWORDS = new Set([
  'import',
  'export',
  'from',
  'default',
  'const',
  'let',
  'var',
  'function',
  'async',
  'await',
  'return',
  'if',
  'else',
  'for',
  'while',
  'switch',
  'case',
  'break',
  'continue',
  'try',
  'catch',
  'finally',
  'throw',
  'new',
  'class',
  'extends',
  'implements',
  'interface',
  'type',
  'enum',
  'struct',
  'impl',
  'trait',
  'pub',
  'fn',
  'mut',
  'use',
  'mod',
  'crate',
  'match',
  'package',
  'func',
  'defer',
  'go',
  'chan',
  'select',
  'def',
  'elif',
  'lambda',
  'with',
  'as',
  'in',
  'is',
  'not',
  'and',
  'or',
  'pass',
  'yield',
  'raise',
  'public',
  'private',
  'protected',
  'static',
  'final',
  'void',
  'override',
  'virtual',
  'namespace',
  'using',
  'SELECT',
  'FROM',
  'WHERE',
  'INSERT',
  'INTO',
  'VALUES',
  'UPDATE',
  'SET',
  'DELETE',
  'CREATE',
  'TABLE',
  'JOIN',
  'ON',
  'ORDER',
  'BY',
  'LIMIT',
  'PRIMARY',
  'KEY',
  'NOT',
  'NULL',
  'true',
  'false',
  'null',
  'undefined',
  'None',
  'True',
  'False',
  'nil',
  'self',
  'this',
  'super',
]);

const TYPES = new Set([
  'string',
  'number',
  'boolean',
  'any',
  'unknown',
  'never',
  'Promise',
  'Record',
  'Array',
  'Map',
  'Set',
  'Response',
  'Request',
  'int',
  'int64',
  'float64',
  'bool',
  'str',
  'list',
  'dict',
  'Option',
  'Result',
  'Vec',
  'String',
  'u32',
  'u64',
  'usize',
  'i32',
  'i64',
  'VARCHAR',
  'INTEGER',
  'TEXT',
  'BOOLEAN',
  'TIMESTAMP',
  'UUID',
]);

const TOKEN_REGEX =
  /(\/\/[^\n]*|#[^\n]*|\/\*[\s\S]*?\*\/|"(?:\\.|[^"\\])*"|'(?:\\.|[^'\\])*'|`(?:\\.|[^`\\])*`|\b\d+(?:\.\d+)?\b|\b[A-Za-z_][A-Za-z0-9_]*\b(?=\s*\()|\b[A-Za-z_][A-Za-z0-9_]*\b)/g;

export function highlightCode(code: string, language: string): ReactNode[] {
  const nodes: ReactNode[] = [];
  const lowerLang = language.toLowerCase();
  const hashComments =
    lowerLang === 'py' ||
    lowerLang === 'python' ||
    lowerLang === 'sh' ||
    lowerLang === 'bash' ||
    lowerLang === 'zsh' ||
    lowerLang === 'yaml' ||
    lowerLang === 'yml' ||
    lowerLang === 'ruby' ||
    lowerLang === 'rb' ||
    lowerLang === 'elixir' ||
    lowerLang === 'ex' ||
    lowerLang === 'dockerfile';

  let lastIndex = 0;
  let key = 0;
  let match: RegExpExecArray | null;
  TOKEN_REGEX.lastIndex = 0;

  while ((match = TOKEN_REGEX.exec(code)) !== null) {
    if (match.index > lastIndex) {
      nodes.push(code.slice(lastIndex, match.index));
    }

    const token = match[0];

    if (
      token.startsWith('//') ||
      token.startsWith('/*') ||
      (hashComments && token.startsWith('#'))
    ) {
      nodes.push(
        <span key={key++} style={{ color: 'var(--syn-comment)', fontStyle: 'italic' }}>
          {token}
        </span>
      );
    } else if (
      token.startsWith('"') ||
      token.startsWith("'") ||
      token.startsWith('`')
    ) {
      nodes.push(
        <span key={key++} style={{ color: 'var(--syn-string)' }}>
          {token}
        </span>
      );
    } else if (/^\d/.test(token)) {
      nodes.push(
        <span key={key++} style={{ color: 'var(--syn-number)' }}>
          {token}
        </span>
      );
    } else if (KEYWORDS.has(token)) {
      nodes.push(
        <span key={key++} style={{ color: 'var(--syn-keyword)', fontWeight: 500 }}>
          {token}
        </span>
      );
    } else if (TYPES.has(token) || /^[A-Z][A-Za-z0-9_]*$/.test(token)) {
      nodes.push(
        <span key={key++} style={{ color: 'var(--syn-type)' }}>
          {token}
        </span>
      );
    } else if (
      code[match.index + token.length] === '(' &&
      !KEYWORDS.has(token)
    ) {
      nodes.push(
        <span key={key++} style={{ color: 'var(--syn-func)' }}>
          {token}
        </span>
      );
    } else {
      nodes.push(token);
    }

    lastIndex = match.index + token.length;
  }

  if (lastIndex < code.length) {
    nodes.push(code.slice(lastIndex));
  }

  return nodes;
}

const EXTENSION_MAP: Record<string, string> = {
  ts: 'ts',
  typescript: 'ts',
  tsx: 'tsx',
  js: 'js',
  javascript: 'js',
  jsx: 'jsx',
  py: 'py',
  python: 'py',
  go: 'go',
  golang: 'go',
  rs: 'rs',
  rust: 'rs',
  java: 'java',
  cs: 'cs',
  csharp: 'cs',
  cpp: 'cpp',
  c: 'c',
  rb: 'rb',
  ruby: 'rb',
  php: 'php',
  swift: 'swift',
  kt: 'kt',
  kotlin: 'kt',
  dart: 'dart',
  ex: 'ex',
  elixir: 'ex',
  sql: 'sql',
  html: 'html',
  css: 'css',
  json: 'json',
  yaml: 'yaml',
  yml: 'yml',
  sh: 'sh',
  bash: 'sh',
  vue: 'vue',
  svelte: 'svelte',
};

export function getExtensionForLanguage(language: string): string {
  const clean = language.trim().toLowerCase();
  return EXTENSION_MAP[clean] || 'txt';
}
