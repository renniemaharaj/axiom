import { readFile, readdir } from 'node:fs/promises';
import { dirname, join, resolve } from 'node:path';
import ts from 'typescript';

async function sourceFiles(directory: string): Promise<string[]> {
  const entries = await readdir(directory, { withFileTypes: true });
  const paths = await Promise.all(
    entries.map((entry): Promise<string[]> => {
      const path = join(directory, entry.name);
      if (entry.isDirectory()) return sourceFiles(path);
      return Promise.resolve(entry.isFile() && entry.name.endsWith('.ts') ? [path] : []);
    }),
  );
  return paths.flat();
}

function runtimeImport(statement: ts.Statement): string | undefined {
  if (ts.isImportDeclaration(statement)) {
    if (!ts.isStringLiteral(statement.moduleSpecifier) || statement.importClause?.isTypeOnly) return;
    const clause = statement.importClause;
    const bindings = clause?.namedBindings;
    if (
      clause &&
      !clause.name &&
      bindings &&
      ts.isNamedImports(bindings) &&
      bindings.elements.length &&
      bindings.elements.every((element) => element.isTypeOnly)
    )
      return;
    return statement.moduleSpecifier.text;
  }

  if (
    ts.isExportDeclaration(statement) &&
    !statement.isTypeOnly &&
    statement.moduleSpecifier &&
    ts.isStringLiteral(statement.moduleSpecifier)
  )
    return statement.moduleSpecifier.text;
  return undefined;
}

async function check(): Promise<void> {
  const root = resolve('src', 'lib');
  const paths = await sourceFiles(root);
  const files = new Set(paths);
  const imports = new Map(
    await Promise.all(
      paths.map(async (path): Promise<[string, string[]]> => {
        const source = ts.createSourceFile(path, await readFile(path, 'utf8'), ts.ScriptTarget.Latest);
        const dependencies = source.statements.flatMap((statement) => {
          const name = runtimeImport(statement);
          if (!name?.startsWith('.')) return [];
          const normalized = resolve(dirname(path), name);
          return [normalized, normalized + '.ts', join(normalized, 'index.ts')].filter((path) =>
            files.has(path),
          );
        });
        return [path, dependencies];
      }),
    ),
  );

  const visited = new Set<string>();
  const active = new Set<string>();

  function visit(path: string, chain: string[]): void {
    if (active.has(path)) {
      const cycle = [...chain.slice(chain.indexOf(path)), path].map((file) =>
        file.slice(root.length + 1),
      );
      throw new Error('Runtime dependency cycle: ' + cycle.join(' -> '));
    }
    if (visited.has(path)) return;

    active.add(path);
    for (const dependency of imports.get(path) ?? []) visit(dependency, [...chain, path]);
    active.delete(path);
    visited.add(path);
  }

  for (const path of paths) visit(path, []);
  console.log(`Checked runtime imports across ${paths.length} TypeScript modules.`);
}

await check();
