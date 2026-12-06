import { mkdtemp, rm, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { ESLint } from 'eslint';

interface Fixture {
  source: string;
  rules: string[];
}

const fixtures: Fixture[] = [
  { source: 'export const values = new Map();', rules: ['no-restricted-syntax'] },
  { source: 'export type Forbidden = any;', rules: ['@typescript-eslint/no-explicit-any'] },
  { source: 'export type Forbidden = Promise<unknown>;', rules: ['no-restricted-syntax'] },
  {
    source: "export const value: number = JSON.parse('1');",
    rules: ['@typescript-eslint/no-unsafe-assignment'],
  },
  { source: "export const value = ('x' as object) as Date;", rules: ['no-restricted-syntax'] },
  {
    source: "export const value = JSON.parse('1') as number;",
    rules: ['@typescript-eslint/no-unsafe-type-assertion'],
  },
  {
    source: 'export const only = (values: string[]): string => values[0]!;',
    rules: ['@typescript-eslint/no-non-null-assertion'],
  },
  {
    source: '// @ts-expect-error\nexport const count: number = "one";',
    rules: ['@typescript-eslint/ban-ts-comment'],
  },
  {
    source: '// @ts-ignore\nexport const count: number = "one";',
    rules: ['@typescript-eslint/ban-ts-comment'],
  },
  {
    source: '// @ts-nocheck\nexport const count: number = "one";',
    rules: ['@typescript-eslint/ban-ts-comment'],
  },
  {
    source: '<script lang="ts">const values: string[] = [];</script>{values[0]!}',
    rules: ['@typescript-eslint/no-non-null-assertion'],
  },
  { source: 'export function count(values: string[]): number { return values.length; }', rules: [] },
];

async function main(): Promise<void> {
  const directory = await mkdtemp(join(process.cwd(), 'scripts', 'lint-fixtures-'));
  try {
    const paths = await Promise.all(
      fixtures.map(async (fixture, index): Promise<string> => {
        const extension = fixture.source.startsWith('<script') ? 'svelte' : 'ts';
        const path = join(directory, `fixture-${index}.${extension}`);
        await writeFile(path, fixture.source);
        return path;
      }),
    );

    const results = await new ESLint().lintFiles(paths);
    for (const [index, path] of paths.entries()) {
      const fixture = fixtures[index];
      const result = results.find((entry) => entry.filePath === path);
      if (!fixture || !result) throw new Error('Missing lint fixture result.');
      const reported = result.messages.map((message) => message.ruleId);
      if (
        result.fatalErrorCount ||
        fixture.rules.some((rule) => !reported.includes(rule)) ||
        (!fixture.rules.length && result.messages.length)
      ) {
        throw new Error(
          `Unexpected lint results for fixture ${index}: ${result.messages.map((message) => message.message).join(', ')}`,
        );
      }
    }
    console.log(`Verified ${fixtures.length} lint fixtures.`);
  } finally {
    await rm(directory, { recursive: true, force: true });
  }
}

await main();
