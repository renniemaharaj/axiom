import { triangleAngles } from './triangle-model';
import { triangleVertex } from './triangle-rules';
import { animationFrame, ease, planAnimation, type Easing } from '../animation/animation';
import type { Point, Primitive, Scene } from '../scene/model';
import type { GeometryProjection } from './geometry';
import type { GeometryPresentation } from './presentation';
import type { DiagramViewport } from './visual-scale';
import { geometryDiagram, type GeometryDiagram, type GeometryMode } from './visualization';

export interface GeometryTransition {
  to: GeometryProjection;
  progress: number;
  easing: Easing;
  motion?: 'pose' | 'scale' | undefined;
}

interface DiagramOptions {
  mode: GeometryMode;
  traversal: number;
  section?: number | undefined;
  settings: GeometryPresentation;
  viewport: DiagramViewport;
}

export function geometryAnimation(
  from: GeometryProjection,
  transition: GeometryTransition | undefined,
  { mode, traversal, section, settings, viewport }: DiagramOptions,
): GeometryDiagram {
  const draw = (projection: GeometryProjection) =>
    geometryDiagram(projection, mode, traversal, section, settings, viewport);

  if (!transition || transition.progress <= 0) return draw(from);
  const { to, progress, easing, motion } = transition;
  if (progress >= 1) return draw(to);
  const time = ease(progress, easing);
  const mix = (start: number, end: number) => (1 - time) * start + time * end;

  if (motion === 'pose' && from.state.pose.reflected === to.state.pose.reflected) {
    const first = from.state.pose;
    const last = to.state.pose;
    const pose = {
      x: mix(first.x, last.x),
      y: mix(first.y, last.y),
      angle: mix(first.angle, last.angle),
      reflected: first.reflected,
    };
    return draw({ ...from, state: { ...from.state, pose } });
  }

  const before = draw(from);
  const after = draw(to);
  const labels = new Map(after.labels.map((label) => [label.id, label]));
  const shape = before.edgeCount === after.edgeCount;
  const scene = animationFrame(
    planAnimation(before.scene, compatibleScene(before.scene, after.scene, shape), [], easing),
    progress,
  );
  const diagram: GeometryDiagram = {
    ...before,
    scene:
      to.state.illustration === 'triangle-pair' &&
      from.state.illustration !== 'triangle-pair' &&
      to.triangle
        ? rotateTriangleCopy(scene, to.triangle.settings.base, time)
        : scene,
    labels: before.labels.map((label) => {
      const end = labels.get(label.id);
      return end
        ? {
            ...label,
            ...between(label, end),
            anchor: between(label.anchor, end.anchor),
            positions: label.positions?.map(
              (position, index) => between(position, end.positions?.[index]) ?? position,
            ),
          }
        : label;
    }),
    formulaAnchor: between(before.formulaAnchor, after.formulaAnchor),
    formulaWidth:
      before.formulaWidth !== undefined && after.formulaWidth !== undefined
        ? mix(before.formulaWidth, after.formulaWidth)
        : before.formulaWidth,
  };
  if (motion === 'scale') return fitScaleMotion(diagram, after, time);
  return diagram;

  function between(start?: Point, end?: Point) {
    return start && end ? { x: mix(start.x, end.x), y: mix(start.y, end.y) } : start;
  }
}

function rotateTriangleCopy(
  scene: Scene,
  base: NonNullable<GeometryProjection['triangle']>['settings']['base'],
  time: number,
): Scene {
  const original = scene.elements.find((element) => element.id === 'geometry-face-0');
  if (original?.kind !== 'path') return scene;
  const { angle, peers } = triangleVertex(base);
  const start = original.points[triangleAngles.indexOf(angle)];
  const end = original.points[triangleAngles.indexOf(peers[1].angle)];
  if (!start || !end) return scene;

  const pivot = { x: (start.x + end.x) / 2, y: (start.y + end.y) / 2 };
  const angleRadians = Math.PI * time;
  const cos = Math.cos(angleRadians);
  const sin = Math.sin(angleRadians);
  const points = original.points.map((vertex) => {
    if (!vertex) return null;
    const x = vertex.x - pivot.x;
    const y = vertex.y - pivot.y;
    return { x: pivot.x + x * cos - y * sin, y: pivot.y + x * sin + y * cos };
  });
  const opacity = Math.min(1, time * 5);
  return {
    ...scene,
    elements: scene.elements.map((element): Primitive => {
      if (element.id === 'geometry-overlay-0' && element.kind === 'path') {
        return { ...element, points, opacity };
      }
      if (element.kind === 'line' && element.id.startsWith('geometry-overlay-edge-0-')) {
        const index = Number(element.id.slice('geometry-overlay-edge-0-'.length));
        const first = points[index];
        const next = points[(index + 1) % points.length];
        if (first && next) return { ...element, ...first, x2: next.x, y2: next.y, opacity };
      }
      return element;
    }),
  };
}

function compatibleScene(before: Scene, after: Scene, sameEdges: boolean): Scene {
  const origins = new Map(before.elements.map((element) => [element.id, element]));
  return {
    ...after,
    elements: after.elements.map((element) => {
      const origin = origins.get(element.id);
      const changedPath =
        origin?.kind === 'path' &&
        element.kind === 'path' &&
        origin.points.length !== element.points.length;
      const changedOutline = !sameEdges && element.id.startsWith('geometry-edge-');
      if (changedPath || changedOutline) return { ...element, id: 'enter-' + element.id };
      return element;
    }),
  };
}

// Use a common fit during mathematical scaling, then return to the tile's usual fit.
function fitScaleMotion(
  diagram: GeometryDiagram,
  after: GeometryDiagram,
  time: number,
): GeometryDiagram {
  const first = diagram.measurementSpan;
  const last = after.measurementSpan;
  if (!first || !last || first === last) return diagram;
  const zoomOut = 1 - Math.max(0.25, Math.min(first, last) / Math.max(first, last));
  const phase =
    first < last ? Math.min(time / 0.22, (1 - time) / 0.78) : Math.min(time / 0.78, (1 - time) / 0.22);
  const scale = 1 - zoomOut * Math.min(1, Math.max(0, phase));
  const { scene } = diagram;
  const center = diagram.outline?.center ?? { x: scene.width / 2, y: scene.height / 2 };
  const point = ({ x, y }: Point) => ({
    x: center.x + (x - center.x) * scale,
    y: center.y + (y - center.y) * scale,
  });
  const elements = scene.elements.map((element): Primitive => {
    if (element.kind === 'path') {
      return { ...element, points: element.points.map((vertex) => vertex && point(vertex)) };
    }
    if (element.kind === 'line') {
      const end = point({ x: element.x2, y: element.y2 });
      return { ...element, ...point(element), x2: end.x, y2: end.y };
    }
    return { ...element, ...point(element) };
  });
  return {
    ...diagram,
    scene: { ...scene, elements },
    labels: diagram.labels.map((label) => ({
      ...label,
      ...point(label),
      anchor: label.anchor && point(label.anchor),
      positions: label.positions?.map(point),
    })),
    formulaAnchor: diagram.formulaAnchor && point(diagram.formulaAnchor),
    formulaWidth: diagram.formulaWidth === undefined ? undefined : diagram.formulaWidth * scale,
  };
}
