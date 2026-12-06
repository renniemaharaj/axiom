import type { Page } from '@playwright/test';
import { required } from '../src/lib/invariant';
import { deserialize } from '../src/lib/stores/storage';
import type { ExpressionItem, Project } from '../src/lib/workspace/project';

export async function savedWorkspace(page: Page): Promise<Project> {
  const text = await page.evaluate((): string | null => localStorage.getItem('axiom.workspace.v1'));
  return deserialize(required(text, 'Expected a saved workspace.'));
}

export function expressionItem(project: Project, index: number): ExpressionItem {
  const item = project.items[index];
  if (item?.kind !== 'expression') throw new Error(`Expected an expression tile at index ${index}.`);
  return item;
}
