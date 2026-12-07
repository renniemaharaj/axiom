import { branchOutput, mainBranch } from './derivations';
import { componentPrefix, geometryPortAvailable, isStructuralOutput, vacantInput } from './signals';
import type { Link, Project, SpatialItem } from './project';

interface ConnectionRequest {
  source: string;
  target: string;
  sourceHandle?: string | null;
  targetHandle?: string | null;
}

export function setSpatialBinding(
  project: Project,
  item: SpatialItem,
  expressionId: string,
  allocate: () => string,
  sourceHandle?: string,
  followView?: boolean,
): Project {
  if (
    expressionId &&
    !project.items.some((source) => source.id === expressionId && source.kind === 'expression')
  )
    return project;
  const existing = project.links.find(
    (link) => link.binding && link.target === item.id && link.source === expressionId,
  );
  const links = project.links.filter((link) => !link.binding || link.target !== item.id);
  if (expressionId) {
    links.push({
      id: existing?.id ?? allocate(),
      source: expressionId,
      target: item.id,
      binding: true,
      sourceHandle,
      followView,
    });
  }
  return {
    ...project,
    links,
    items: project.items.map((current) =>
      current.id === item.id
        ? { ...item, spec: { ...item.spec, expressionId: expressionId || undefined } }
        : current,
    ),
  };
}

export function connectWorkspace(
  project: Project,
  request: ConnectionRequest,
  allocate: () => string,
): Project {
  const { source, target } = request;
  if (source === target) return project;
  const origin = project.items.find((item) => item.id === source);
  const destination = project.items.find((item) => item.id === target);
  if (!origin || !destination || origin.kind === 'reference' || destination.kind === 'reference')
    return project;

  const geometryHandle = request.targetHandle;
  if (
    destination.kind === 'expression' &&
    destination.derivation?.steps[0]?.geometry &&
    geometryHandle &&
    geometryHandle !== vacantInput(destination)
  ) {
    if (!geometryPortAvailable(destination, geometryHandle, project.links)) return project;
    return {
      ...project,
      links: [
        ...project.links,
        {
          id: allocate(),
          source,
          target,
          sourceHandle: request.sourceHandle ?? undefined,
          targetHandle: geometryHandle,
          followView: request.sourceHandle === branchOutput(mainBranch) || undefined,
        },
      ],
    };
  }

  const sourceHandle = request.sourceHandle ?? undefined;
  const main = branchOutput(mainBranch);
  const followView = sourceHandle === main || undefined;
  const available = vacantInput(destination);
  const blocks = destination.kind === 'spatial' && destination.spec.kind === 'blocks';
  const sideInput =
    destination.kind === 'expression' ||
    (blocks && (request.targetHandle === available || isStructuralOutput(sourceHandle)));

  if (sideInput) {
    if (request.targetHandle && request.targetHandle !== available) return project;
    const link: Link = {
      id: allocate(),
      source,
      target,
      sourceHandle,
      targetHandle: available,
      followView,
    };
    return {
      ...project,
      links: [...project.links, link],
      items: project.items.map((item) =>
        item.id === target ? { ...item, vacantInput: 'input:' + allocate() } : item,
      ),
    };
  }

  if (origin.kind === 'expression' && destination.kind === 'spatial') {
    if (origin.derivation?.steps[0]?.geometry) return project;
    if (sourceHandle?.startsWith(componentPrefix)) return project;
    const existing = project.links.find((link) => link.binding && link.target === target);
    const currentSource = existing?.source ?? destination.spec.expressionId;
    if (
      currentSource === source &&
      (existing?.sourceHandle ?? main) === (sourceHandle ?? main) &&
      existing?.followView === followView
    )
      return project;
    return setSpatialBinding(project, destination, source, allocate, sourceHandle, followView);
  }

  if (
    project.links.some(
      (link) => link.source === source && link.target === target && link.sourceHandle === sourceHandle,
    )
  )
    return project;
  return { ...project, links: [...project.links, { id: allocate(), source, target, sourceHandle }] };
}

export function removeWorkspaceObjects(project: Project, ids: string[], edges: string[]): Project {
  if (!ids.length && !edges.length) return project;
  const removed = new Set(ids);
  const disconnected = new Set(edges);
  const links = project.links.filter(
    (link) => !disconnected.has(link.id) && !removed.has(link.source) && !removed.has(link.target),
  );
  const removedBindings = new Set(
    project.links
      .filter((link) => link.binding && (disconnected.has(link.id) || removed.has(link.source)))
      .map((link) => link.target),
  );
  const items = project.items
    .filter((item) => !removed.has(item.id))
    .map((item) => {
      if (item.kind === 'reference' && item.parentId && removed.has(item.parentId)) {
        return { ...item, parentId: undefined };
      }
      if (
        item.kind === 'spatial' &&
        (removedBindings.has(item.id) || (item.spec.expressionId && removed.has(item.spec.expressionId)))
      ) {
        return { ...item, spec: { ...item.spec, expressionId: undefined } };
      }
      return item;
    });
  const transitions = Object.fromEntries(
    Object.entries(project.transitions ?? {}).filter(([id]) => !removed.has(id)),
  );
  return {
    ...project,
    items,
    links,
    transitions,
    clips: project.clips.filter((clip) => !removed.has(clip.objectId)),
  };
}
