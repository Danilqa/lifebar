import js from '@eslint/js';
import unicorn from 'eslint-plugin-unicorn';
import { defineConfig, globalIgnores } from 'eslint/config';
import globals from 'globals';
import path from 'node:path';
import tseslint from 'typescript-eslint';

const SOURCE_ROOT = 'src';

// Bottom to top: a file imports its own entry and the entries on earlier levels, never a later one.
const LAYERS = [['utils/'], ['config.ts'], ['machine/', 'claude/'], ['cli.ts']];

const toName = entry =>
  entry
    .replace(/\/$/, '')
    .replace(/\.tsx?$/, '')
    .replace(/\.test$/, '');

const toEntryRegex = entry =>
  new RegExp(
    `^${toName(entry)
      .replaceAll('.', String.raw`\.`)
      .replaceAll('*', '[^/]*')}$`,
  );

const toPlace = relativeFile => {
  const name = toName(relativeFile.split('/')[0] ?? '');
  for (const [level, entries] of LAYERS.entries()) {
    const entry = entries.find(item => toEntryRegex(item).test(name));
    if (entry !== undefined) return { level, entry };
  }
  return null;
};

const LAYER_ORDER_TEXT = LAYERS.map(level => level.join(', ')).join(' → ');

const layerOrder = {
  meta: {
    type: 'problem',
    messages: {
      unlisted: `{{file}} is in no level of LAYERS in eslint.config.js. Add its folder or file there first: ${LAYER_ORDER_TEXT}.`,
      order: `{{source}} imports {{target}}, which stands on its own level or a later one: ${LAYER_ORDER_TEXT}. Move what both need into an earlier level, or pass it in from above.`,
    },
    schema: [],
  },
  create(context) {
    const root = path.join(context.cwd, SOURCE_ROOT);
    const relativeFile = path.relative(root, context.filename).split(path.sep).join('/');
    if (relativeFile.startsWith('..')) return {};
    const source = toPlace(relativeFile);
    const check = node => {
      const specifier = node.source?.value;
      if (source === null || typeof specifier !== 'string' || !specifier.startsWith('.')) return;
      const target = path
        .relative(root, path.resolve(path.dirname(context.filename), specifier))
        .split(path.sep)
        .join('/');
      if (target.startsWith('..')) return;
      const place = toPlace(target);
      if (place === null || place.entry === source.entry || place.level < source.level) return;
      context.report({
        node: node.source,
        messageId: 'order',
        data: { source: source.entry, target: place.entry },
      });
    };
    return {
      Program: node => {
        if (source === null) {
          context.report({ node, messageId: 'unlisted', data: { file: relativeFile } });
        }
      },
      ImportDeclaration: check,
      ExportNamedDeclaration: check,
      ExportAllDeclaration: check,
      ImportExpression: check,
    };
  },
};

const componentPropsName = {
  meta: {
    type: 'suggestion',
    messages: { name: 'Type the props of {{component}} as a named `{{expected}}` interface.' },
    schema: [],
  },
  create(context) {
    const check = (name, fn) => {
      const annotation = fn.params[0]?.typeAnnotation?.typeAnnotation;
      if (name === undefined || !/^[A-Z]/.test(name) || annotation === undefined) return;
      const expected = `${name}Props`;
      const isExpected =
        annotation.type === 'TSTypeReference' &&
        annotation.typeName.type === 'Identifier' &&
        annotation.typeName.name === expected;
      if (!isExpected) {
        context.report({
          node: annotation,
          messageId: 'name',
          data: { component: name, expected },
        });
      }
    };
    return {
      FunctionDeclaration: node => check(node.id?.name, node),
      FunctionExpression: node => check(node.id?.name, node),
      VariableDeclarator: node => {
        if (node.id.type === 'Identifier' && node.init?.type === 'ArrowFunctionExpression') {
          check(node.id.name, node.init);
        }
      },
    };
  },
};

const blockComment = {
  meta: {
    type: 'suggestion',
    messages: {
      block:
        'Delete this comment, or keep it as one `//` line if removing it is risky, or one `{/* */}` line inside JSX. JSDoc and other block comments are never kept.',
    },
    schema: [],
  },
  create(context) {
    const { sourceCode } = context;
    const checkIsJsxLine = comment =>
      !comment.value.startsWith('*') &&
      comment.loc.start.line === comment.loc.end.line &&
      sourceCode.getNodeByRangeIndex(comment.range[0])?.type === 'JSXEmptyExpression';
    return {
      Program: () => {
        for (const comment of sourceCode.getAllComments()) {
          if (comment.type === 'Block' && !checkIsJsxLine(comment)) {
            context.report({ loc: comment.loc, messageId: 'block' });
          }
        }
      },
    };
  },
};

const ONLY_UTILS_API_FETCHES = {
  name: 'fetch',
  message: 'Only utils/api.ts calls fetch. Make a client with createApi from utils/api.',
};

const ONLY_TESTS_IMPORT_MOCKS = {
  regex: '(^|/)mocks(/|$)',
  message: 'Only *.test.ts files import mocks.',
};

const MOST_LINES = 200;

export default defineConfig(
  globalIgnores(['**/dist/', '**/coverage/']),
  {
    linterOptions: {
      noInlineConfig: true,
    },
  },
  js.configs.recommended,
  {
    plugins: { unicorn },
    rules: { 'unicorn/filename-case': ['error', { case: 'kebabCase' }] },
  },
  {
    files: ['**/*.js'],
    languageOptions: { globals: globals.node },
  },
  {
    files: ['**/*.{ts,tsx}'],
    extends: [tseslint.configs.strictTypeChecked],
    languageOptions: {
      parserOptions: {
        projectService: true,
        tsconfigRootDir: import.meta.dirname,
      },
    },
    rules: {
      '@typescript-eslint/ban-ts-comment': [
        'error',
        { 'ts-check': false, 'ts-expect-error': true, 'ts-ignore': true, 'ts-nocheck': true },
      ],
      '@typescript-eslint/consistent-type-assertions': ['error', { assertionStyle: 'never' }],
      '@typescript-eslint/consistent-type-definitions': ['error', 'interface'],
      '@typescript-eslint/consistent-type-imports': [
        'error',
        { fixStyle: 'separate-type-imports' },
      ],
      '@typescript-eslint/naming-convention': [
        'error',
        { selector: 'typeLike', format: ['PascalCase'] },
        {
          selector: 'interface',
          format: ['PascalCase'],
          custom: { regex: '^(Props$|I[A-Z])', match: false },
        },
      ],
      '@typescript-eslint/no-confusing-void-expression': ['error', { ignoreArrowShorthand: true }],
      '@typescript-eslint/no-empty-object-type': [
        'error',
        { allowInterfaces: 'with-single-extends' },
      ],
      '@typescript-eslint/no-explicit-any': ['error', { ignoreRestArgs: false }],
      '@typescript-eslint/no-floating-promises': [
        'error',
        {
          allowForKnownSafeCalls: [{ from: 'package', name: ['test'], package: 'node:test' }],
        },
      ],
      '@typescript-eslint/no-import-type-side-effects': 'error',
      '@typescript-eslint/restrict-template-expressions': ['error', { allowNumber: true }],
      // Without ts-pattern, a switch on a union is the branch, and it must name every member.
      '@typescript-eslint/switch-exhaustiveness-check': [
        'error',
        { considerDefaultExhaustiveForUnions: false, requireDefaultForNonUnion: true },
      ],
      'no-restricted-syntax': [
        'error',
        {
          selector: 'TSEnumDeclaration',
          message: 'Enums are not allowed. Use a union of literal types.',
        },
        {
          selector: 'TSTypeLiteral',
          message: 'Inline types are not allowed. Declare a named interface.',
        },
      ],
    },
  },
  {
    plugins: {
      project: {
        rules: {
          'block-comment': blockComment,
          'component-props-name': componentPropsName,
          'layer-order': layerOrder,
        },
      },
    },
    rules: { 'project/block-comment': 'error' },
  },
  {
    files: ['**/*.{ts,tsx}'],
    rules: { 'project/layer-order': 'error' },
  },
  {
    files: ['**/*.tsx'],
    rules: { 'project/component-props-name': 'error' },
  },
  {
    files: [`${SOURCE_ROOT}/**/*.{ts,tsx}`],
    ignores: ['**/*.test.ts'],
    rules: {
      'max-lines': ['error', { max: MOST_LINES, skipBlankLines: false, skipComments: false }],
      '@typescript-eslint/no-restricted-imports': [
        'error',
        { patterns: [ONLY_TESTS_IMPORT_MOCKS] },
      ],
    },
  },
  {
    files: [`${SOURCE_ROOT}/**/*.{ts,tsx}`],
    ignores: [`${SOURCE_ROOT}/utils/api.ts`, `${SOURCE_ROOT}/utils/api.test.ts`],
    rules: { 'no-restricted-globals': ['error', ONLY_UTILS_API_FETCHES] },
  },
);
