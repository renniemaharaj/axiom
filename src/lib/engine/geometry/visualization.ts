import { triangleSchematic } from './triangle-schematic';
import { drawSurvey, orientSurvey } from './triangle-survey-drawing';
import type { MeasurementAnnotationLabel } from './dimension-annotations';
import { triangleVertex } from './triangle-rules';
import { triangleAnnotations } from './triangle-annotations';
import type { Point, Primitive, Scene, Tone } from '../scene/model';
import { evaluateValue } from '../mathematics/evaluation';
import { parse, type Expr } from '../mathematics/expression';
import { geometryVisible, type GeometryPresentation } from './presentation';
import type { GeometryProjection, GeometryReading } from './geometry';
import { fitOutline, outlineSpan, type DiagramViewport, type OutlineScale } from './visual-scale';

export type GeometryMode = 'shape' | 'area' | 'perimeter' | 'volume' | 'surface';

interface Edge {
  from: Point;
  to: Point;
  key?: string;
}

interface ShapeDrawing {
  faces: Point[][];
  edges: Edge[];
  guides: Edge[];
  schematic: boolean;
  rightAngle?: { anchor: Point; size: number } | undefined;
  parallel?: Edge[] | undefined;
  equal?: Edge[] | undefined;
  grid?: Edge[];
  overlay?: Point[][] | undefined;
  triangleCorners?: { angle: 'A' | 'B' | 'C'; point: Point }[] | undefined;
  coincidentHeight?: string | undefined;
}

const point = (x: number, y: number): Point => ({ x, y });
const edge = (from: Point, to: Point, key?: string): Edge => (key ? { from, to, key } : { from, to });
const box = (x: number, y: number, width: number, height: number) => [
  point(x, y),
  point(x + width, y),
  point(x + width, y + height),
  point(x, y + height),
];

function perimeter(points: Point[], keys: string[] = []): Edge[] {
  return points.flatMap((from, index) => {
    const to = points[(index + 1) % points.length];
    return to ? [edge(from, to, keys[index])] : [];
  });
}

function mirror(points: Point[], axis: Edge): Point[] {
  return points.map((vertex) =>
    point(axis.from.x + axis.to.x - vertex.x, axis.from.y + axis.to.y - vertex.y),
  );
}

function grid(vertices: Point[], left: number, right: number, bottom: number, top: number): Edge[] {
  if (right - left > 12 || top - bottom > 12) return [];
  const result: Edge[] = [];
  const edges = perimeter(vertices);
  function clip(position: number, vertical: boolean) {
    const crossings: number[] = [];
    for (const { from, to } of edges) {
      const first = vertical ? from.x : from.y;
      const second = vertical ? to.x : to.y;
      if (first === second || position < Math.min(first, second) || position > Math.max(first, second))
        continue;
      const start = vertical ? from.y : from.x;
      const end = vertical ? to.y : to.x;
      crossings.push(start + ((end - start) * (position - first)) / (second - first));
    }
    if (crossings.length > 1) {
      const first = Math.min(...crossings);
      const last = Math.max(...crossings);
      result.push(
        vertical
          ? edge(point(position, first), point(position, last))
          : edge(point(first, position), point(last, position)),
      );
    }
  }
  for (let step = 1; step <= 12 && Math.floor(left) + step < right; step++)
    clip(Math.floor(left) + step, true);
  for (let step = 1; step <= 12 && Math.floor(bottom) + step < top; step++)
    clip(Math.floor(bottom) + step, false);
  return result;
}

function planar(geometry: GeometryProjection, mode: GeometryMode, showGrid: boolean): ShapeDrawing {
  const { shape, illustration } = geometry.state;
  let schematic = geometry.outputs.some((output) => output.status === 'invalid');
  const dimension = (key: string, fallback: number) => {
    const result = geometry.dimensions.get(key)?.result;
    if (result?.state === 'resolved') return result.value;
    schematic = true;
    return fallback;
  };
  const guides: Edge[] = [];
  let vertices: Point[] = box(0, 0, 4, 3);
  let keys: string[] = [];
  let overlay: Point[][] | undefined;
  let marker: Point | undefined;
  let parallel: Edge[] | undefined;
  let equal: Edge[] | undefined;
  let triangleCorners: ShapeDrawing['triangleCorners'];
  let coincidentHeight: string | undefined;

  if (shape === 'square' || shape === 'rectangle') {
    const width = dimension(shape === 'square' ? 's' : 'l', 4);
    const height = shape === 'square' ? width : dimension('w', 3);
    vertices = box(0, 0, width, height);
    keys = shape === 'square' ? ['s', 's', 's', 's'] : ['l', 'w', 'l', 'w'];
    marker = point(0, 0);
    if (shape === 'square') equal = perimeter(vertices);
    if (mode === 'shape') guides.push(edge(point(0, 0), point(width, height), 'diagonal'));
  } else if (geometry.triangle) {
    const triangle = geometry.triangle;
    const base = triangleVertex(triangle.settings.base);
    const [left, right] = base.peers;
    const width = triangle.facts.get(base.side)?.value ?? 4;
    const first = triangle.facts.get(right.side)?.value;
    const second = triangle.facts.get(left.side)?.value;
    const example = triangleSchematic(triangle, width);
    let offset =
      !triangle.classificationConflict && first !== undefined && second !== undefined
        ? width / 2 + ((first - second) / width) * ((first + second) / 2)
        : example.x;
    if (!triangle.classificationConflict) {
      if (triangle.facts.get(left.angle)?.value === 90) offset = 0;
      if (triangle.facts.get(right.angle)?.value === 90) offset = width;
    }
    const solvedArea = triangle.facts.get('K')?.value;
    const height = triangle.classificationConflict
      ? example.y
      : (triangle.facts.get('h')?.value ??
        (solvedArea !== undefined ? 2 * (solvedArea / width) : example.y));
    const apex = point(offset, height);
    const start = point(0, 0);
    const end = point(width, 0);
    guides.push(edge(point(offset, 0), apex, 'h'));
    if (Math.abs(offset) <= width * 1e-8) coincidentHeight = right.side;
    if (Math.abs(offset - width) <= width * 1e-8) coincidentHeight = left.side;
    if (offset < 0 || offset > width) {
      const endpoint = offset < 0 ? start : end;
      guides.push(edge(endpoint, point(offset, 0), 'altitude-extension'));
    }
    vertices = [start, end, apex];
    const sideKeys = [base.side, left.side, right.side];
    keys = sideKeys;
    triangleCorners = [
      { angle: left.angle, point: start },
      { angle: right.angle, point: end },
      { angle: base.angle, point: apex },
    ];
    schematic =
      triangle.classificationConflict ||
      triangle.status === 'ambiguous' ||
      triangle.status === 'partial' ||
      triangle.status === 'underdetermined' ||
      triangle.outputsBlocked ||
      triangle.status === 'impossible' ||
      first === undefined ||
      second === undefined;
    const values = sideKeys.map((key) => triangle.facts.get(key)?.value);
    equal = perimeter(vertices, keys).filter((_, index) => {
      const value = values[index];
      return (
        value !== undefined &&
        values.some(
          (other, peer) =>
            peer !== index &&
            other !== undefined &&
            Math.abs(value - other) <= Math.max(value, other) * 1e-9,
        )
      );
    });
    if (illustration === 'triangle-pair') overlay = [mirror(vertices, edge(end, apex))];
  } else if (shape === 'parallelogram') {
    const base = dimension('b', 4);
    const height = dimension('h', 3);
    const first = dimension('a', Math.hypot(base / 3, height));
    const offset = Math.sqrt(Math.max(0, (first - height) * (first + height)));
    const apex = point(offset, height);
    guides.push(edge(point(offset, 0), apex, 'h'));
    if (offset < 0 || offset > base)
      guides.push(edge(point(Math.min(0, offset), 0), point(Math.max(base, offset), 0)));
    marker = point(offset, 0);
    vertices = [point(0, 0), point(base, 0), point(base + offset, height), apex];
    keys = ['b', 'a', 'b', 'a'];
    parallel = [edge(point(0, 0), point(base, 0)), edge(apex, point(base + offset, height))];
    if (illustration === 'parallelogram-cut' && offset <= base) {
      const destination = point(base + offset, 0);
      overlay = [[point(base, 0), destination, apex]];
      vertices = [point(offset, 0), point(base, 0), point(base + offset, height), apex];
      guides.push(edge(point(offset, 0), destination), edge(destination, point(base + offset, height)));
    }
  } else if (shape === 'trapezium') {
    const lower = dimension('a', 8);
    const upper = dimension('b', 4);
    const height = dimension('h', 3);
    const left = dimension('c', 5);
    const right = dimension('d', 3);
    const difference = lower - upper;
    const leftProjection = Math.sqrt(Math.max(0, (left - height) * (left + height)));
    const offset =
      difference === 0
        ? leftProjection
        : (difference + ((left - right) / difference) * (left + right)) / 2;
    const topLeft = point(offset, height);
    const topRight = point(offset + upper, height);
    vertices = [point(0, 0), point(lower, 0), topRight, topLeft];
    keys = ['a', 'd', 'b', 'c'];
    guides.push(edge(point(offset, 0), topLeft, 'h'));
    marker = point(offset, 0);
    parallel = [edge(point(0, 0), point(lower, 0)), edge(topLeft, topRight)];
    if (illustration === 'trapezium-pair') overlay = [mirror(vertices, edge(point(lower, 0), topRight))];
  } else if (shape === 'kite' || shape === 'rhombus') {
    const vertical = dimension('d_1', 6);
    const horizontal = dimension('d_2', 4) / 2;
    let upper = vertical / 2;
    if (shape === 'kite') {
      const side = dimension('a', Math.hypot(upper, horizontal));
      upper = Math.sqrt(Math.max(0, (side - horizontal) * (side + horizontal)));
      dimension('b', 5);
    }
    vertices = [
      point(0, upper),
      point(horizontal, 0),
      point(0, upper - vertical),
      point(-horizontal, 0),
    ];
    guides.push(
      edge(point(0, upper), point(0, upper - vertical), 'd_1'),
      edge(point(-horizontal, 0), point(horizontal, 0), 'd_2'),
    );
    marker = point(0, 0);
    keys = shape === 'kite' ? ['a', 'b', 'b', 'a'] : ['s', 's', 's', 's'];
    if (shape === 'rhombus') equal = perimeter(vertices);
  } else if (shape === 'regular-polygon') {
    const n = dimension('n', 5);
    const side = dimension('s', 4);
    const count = Math.min(64, Math.max(3, Math.round(n)));
    schematic ||= count !== n;
    const radius = side / (2 * Math.sin(Math.PI / count));
    vertices = Array.from({ length: count }, (_, index) => {
      const angle = -Math.PI / 2 + ((index + 0.5) * 2 * Math.PI) / count;
      return point(radius * Math.cos(angle), radius * Math.sin(angle));
    });
    const first = vertices[0];
    const last = vertices.at(-1);
    if (first && last) guides.push(edge(point(0, 0), point(0, (first.y + last.y) / 2), 'a'));
    keys = Array.from({ length: count }, () => 's');
  }

  const edges = perimeter(vertices, keys);
  const xs = vertices.map((vertex) => vertex.x);
  const ys = vertices.map((vertex) => vertex.y);
  const size = Math.min(Math.max(...xs) - Math.min(...xs), Math.max(...ys) - Math.min(...ys)) * 0.08;
  const rightAngle = marker && size > 0 ? { anchor: marker, size } : undefined;
  const squares =
    showGrid && !schematic && !overlay
      ? grid(vertices, Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys))
      : [];
  return {
    faces: [vertices],
    edges,
    guides,
    schematic,
    rightAngle,
    parallel,
    equal,
    triangleCorners,
    coincidentHeight,
    grid: squares,
    overlay,
  };
}

function solid(geometry: GeometryProjection, mode: GeometryMode, section?: number): ShapeDrawing {
  const { shape, illustration } = geometry.state;
  let schematic = geometry.outputs.some((output) => output.status === 'invalid');
  const read = (key: string, fallback: number) => {
    const value = geometry.dimensions.get(key)?.result;
    if (value?.state === 'resolved') return value.value;
    schematic = true;
    return fallback;
  };
  const length = read(shape === 'cube' ? 's' : shape === 'triangular-prism' ? 'b' : 'l', 4);
  const width =
    shape === 'cube' || shape === 'square-pyramid'
      ? length
      : read(shape === 'triangular-prism' ? 'l' : 'w', 3);
  const height = shape === 'cube' ? length : read('h', 3);
  const project = (x: number, y: number, z: number) => point(x + y * 0.48, z + y * 0.32);
  const first = project(0, 0, 0);
  const second = project(length, 0, 0);
  const third = project(length, width, 0);
  const fourth = project(0, width, 0);
  const base = [first, second, third, fourth];
  const guides: Edge[] = [];
  const faces: Point[][] = [];
  let layers: Edge[] = [];

  if (shape === 'square-pyramid' || shape === 'rectangular-pyramid') {
    const apex = project(length / 2, width / 2, height);
    faces.push(
      base,
      [fourth, third, apex],
      [first, fourth, apex],
      [second, third, apex],
      [first, second, apex],
    );
    guides.push(
      edge(project(length / 2, width / 2, 0), apex, 'h'),
      edge(project(length / 2, 0, 0), apex, 'slant-length'),
      edge(project(length, width / 2, 0), apex, 'slant-width'),
    );
  } else if (shape === 'triangular-prism') {
    const a = read('a', 3);
    const c = read('c', 5);
    const distance = length / 2 + ((a / length - c / length) * (a + c)) / 2;
    const near = project(distance, 0, height);
    const far = project(distance, width, height);
    faces.push(
      [fourth, third, far],
      [first, second, third, fourth],
      [first, fourth, far, near],
      [second, third, far, near],
      [first, second, near],
    );
    guides.push(
      edge(project(distance, 0, 0), near, 'h'),
      edge(near, far, 'l'),
      edge(first, near, 'a'),
      edge(second, near, 'c'),
    );
  } else {
    const top = [
      project(0, 0, height),
      project(length, 0, height),
      project(length, width, height),
      project(0, width, height),
    ];
    const [a, b, c, d] = top;
    if (a && b && c && d) {
      faces.push(
        base,
        [first, fourth, d, a],
        [fourth, third, c, d],
        [first, second, b, a],
        [second, third, c, b],
        top,
      );
      guides.push(
        edge(first, a, shape === 'cube' ? '' : 'h'),
        edge(second, third, shape === 'cube' ? '' : 'w'),
      );
    }
    if (mode === 'volume' || illustration === 'layers') {
      const step = height > 10 || schematic ? height / 5 : 1;
      for (let layer = 1; layer <= 10 && layer * step < height; layer++) {
        const z = layer * step;
        layers.push(
          edge(project(0, 0, z), project(length, 0, z)),
          edge(project(length, 0, z), project(length, width, z)),
        );
      }
      if (!schematic && length <= 10 && width <= 10 && height <= 10) {
        for (let x = 1; x < length; x++)
          layers.push(
            edge(project(x, 0, 0), project(x, 0, height)),
            edge(project(x, 0, height), project(x, width, height)),
          );
        for (let y = 1; y < width; y++)
          layers.push(
            edge(project(0, y, height), project(length, y, height)),
            edge(project(length, y, height), project(length, y, 0)),
          );
      }
    }
    if (illustration === 'faces') {
      const develop = [
        box(0, 0, length, width),
        box(0, -height, length, height),
        box(0, width, length, height),
        box(-height, 0, height, width),
        box(length, 0, height, width),
        box(0, width + height, length, width),
      ];
      return {
        faces: develop,
        edges: develop.flatMap((face) => perimeter(face)),
        guides: [],
        schematic,
      };
    }
  }
  if (shape === 'cube') guides.push(edge(first, second, 's'));
  else guides.push(edge(first, second, shape === 'triangular-prism' ? 'b' : 'l'));
  if (illustration === 'faces') layers = [];
  const slice =
    mode === 'volume' && section !== undefined ? Math.min(1, Math.max(0, section)) : undefined;
  let crossSection: Point[] | undefined;
  if (slice !== undefined) {
    if (shape === 'triangular-prism') {
      const nearFace = faces.at(-1);
      if (nearFace)
        crossSection = nearFace.map((vertex) =>
          point(vertex.x + width * 0.48 * slice, vertex.y + width * 0.32 * slice),
        );
    } else {
      const pyramid = shape === 'square-pyramid' || shape === 'rectangular-pyramid';
      const insetX = pyramid ? (length * slice) / 2 : 0;
      const insetY = pyramid ? (width * slice) / 2 : 0;
      const z = height * slice;
      crossSection = [
        project(insetX, insetY, z),
        project(length - insetX, insetY, z),
        project(length - insetX, width - insetY, z),
        project(insetX, width - insetY, z),
      ];
    }
  }
  return {
    faces,
    edges: faces.flatMap((face) => perimeter(face)),
    guides,
    schematic,
    grid: layers,
    overlay: crossSection ? [crossSection] : undefined,
  };
}

function compositeDrawing(geometry: GeometryProjection, mode: GeometryMode): ShapeDrawing {
  const projection = geometry.composite;
  if (!projection) return { faces: [], edges: [], guides: [], schematic: true };
  let scale = 1;
  let schematic = false;
  for (const factor of geometry.state.scales) {
    let result;
    try {
      result = evaluateValue(parse(factor), geometry.scope);
    } catch {
      schematic = true;
      continue;
    }
    if (result.state !== 'resolved' || result.value <= 0) schematic = true;
    else scale *= result.value;
  }
  const faces = projection.cells.map((cell) =>
    box(
      cell.left.toNumber() * scale,
      cell.top.toNumber() * scale,
      cell.right.subtract(cell.left).toNumber() * scale,
      cell.bottom.subtract(cell.top).toNumber() * scale,
    ),
  );
  const edges = projection.edges
    .filter((segment) => mode !== 'perimeter' || segment.external)
    .map((segment) =>
      edge(
        point(segment.x.toNumber() * scale, segment.y.toNumber() * scale),
        point(segment.endX.toNumber() * scale, segment.endY.toNumber() * scale),
      ),
    );
  const guides =
    geometry.state.illustration === 'decompose' ? faces.flatMap((face) => perimeter(face)) : [];
  return { faces, edges, guides, schematic };
}

function formulaClearance(face: Point[], anchor: Point): number {
  let halfWidth = 98;
  const outline = perimeter(face);
  for (const y of [anchor.y - 14, anchor.y, anchor.y + 14]) {
    for (const { from, to } of outline) {
      if (from.y > y === to.y > y) continue;
      const x = from.x + ((y - from.y) / (to.y - from.y)) * (to.x - from.x);
      halfWidth = Math.min(halfWidth, Math.abs(x - anchor.x));
    }
  }
  return Math.max(62, 2 * (halfWidth - 7));
}

export interface GeometryDiagram {
  scene: Scene;
  edgeCount: number;
  edgeKey?: string | undefined;
  unitGrid?: boolean | undefined;
  schematic: boolean;
  measurementSpan?: number;
  labels: MeasurementAnnotationLabel[];
  formulaAnchor?: Point | undefined;
  formulaWidth?: number | undefined;
  outline?: OutlineScale;
  resizeEdges?: { id: string; path: string; features?: string[] | undefined }[];
}

export function geometryDiagram(
  geometry: GeometryProjection,
  mode: GeometryMode,
  traversal = -1,
  section?: number,
  settings?: GeometryPresentation,
  viewport?: DiagramViewport,
): GeometryDiagram {
  const visible = (key: Parameters<typeof geometryVisible>[1]) =>
    !settings || geometryVisible(settings, key);
  const drawGrid = settings ? geometryVisible(settings, 'grid') : mode === 'area' || mode === 'volume';
  const drawing =
    geometry.state.shape === 'composite'
      ? compositeDrawing(geometry, mode)
      : geometry.definition.dimension === 3
        ? solid(geometry, mode, section)
        : planar(geometry, mode, drawGrid);
  const all = [
    ...drawing.faces,
    ...(drawing.overlay ?? []),
    ...drawing.guides.map(({ from, to }) => [from, to]),
  ].flat();
  const width = viewport?.width ?? 320;
  const height = viewport?.height ?? (settings ? 222 : 192);
  const elements: Primitive[] = [];
  const labels: GeometryDiagram['labels'] = [];
  const labelGap = 66;
  const labelHeight = 24;
  const scene = { width, height, elements };
  if (!all.length || all.some(({ x, y }) => !Number.isFinite(x) || !Number.isFinite(y))) {
    return { scene, schematic: true, labels, edgeCount: 0 };
  }

  const { pose } = geometry.state;
  const radians = ((pose.angle % 360) * Math.PI) / 180;
  const orient = orientSurvey(geometry.triangle?.survey, drawing.triangleCorners);
  const poseTurn = (vertex: Point) => {
    const x = pose.reflected ? -vertex.x : vertex.x;
    return point(
      x * Math.cos(radians) - vertex.y * Math.sin(radians),
      x * Math.sin(radians) + vertex.y * Math.cos(radians),
    );
  };
  const turn = (vertex: Point) => poseTurn(orient(vertex));
  const turned = all.map(turn);
  const xs = turned.map((vertex) => vertex.x);
  const ys = turned.map((vertex) => vertex.y);
  const left = Math.min(...xs);
  const right = Math.max(...xs);
  const bottom = Math.min(...ys);
  const top = Math.max(...ys);
  const span = Math.max(right - left, top - bottom);
  if (!Number.isFinite(span) || span <= 0) return { scene, schematic: true, labels, edgeCount: 0 };
  const normalizedSpan = point((right - left) / span, (top - bottom) / span);
  const fitTranslation = (offset: number) => (offset / span / (1 + Math.abs(offset / span))) * 24 || 0;
  const drawingOffset = geometry.triangle ? Math.max(0, width - 525) * 0.1 : 0;
  const compact = geometry.triangle ? Math.max(0, Math.min(1, (430 - width) / 145)) : 0;
  const center = point(
    width / 2 - drawingOffset + compact * 17 + fitTranslation(pose.x),
    height / 2 - compact * 30 - fitTranslation(pose.y),
  );
  const outline =
    viewport && fitOutline({ ...viewport, proportional: !!geometry.triangle }, normalizedSpan, center);
  const scale = outline
    ? outlineSpan(outline.scale, outline.referenceSpan)
    : Math.min(width - (settings ? 90 : 76), (height - 64) / Math.max(normalizedSpan.y, 0.25));
  const apply = (vertex: Point) => {
    const rotated = turn(vertex);
    return point(
      center.x + ((rotated.x - left) / span - normalizedSpan.x / 2) * scale,
      center.y - ((rotated.y - bottom) / span - normalizedSpan.y / 2) * scale,
    );
  };
  const line = (
    id: string,
    segment: Edge,
    tone: Tone,
    dashed = false,
    stroke = 1.2,
    features?: string[],
  ) => {
    const from = apply(segment.from);
    const to = apply(segment.to);
    elements.push({
      id,
      features,
      kind: 'line',
      tone,
      x: from.x,
      y: from.y,
      x2: to.x,
      y2: to.y,
      dashed,
      stroke,
    });
  };

  const triangleOrder = drawing.triangleCorners
    ?.map(({ angle }, index) => ({ angle, index }))
    .sort((first, second) => first.angle.localeCompare(second.angle));
  const projectedFace = (face: Point[]) =>
    (triangleOrder ? triangleOrder.flatMap(({ index }) => face[index] ?? []) : face).map(apply);

  if (visible('shading'))
    drawing.faces.forEach((face, index) => {
      elements.push({
        id: 'geometry-face-' + index,
        kind: 'path',
        features: geometry.triangle ? ['K'] : undefined,
        tone: index % 2 ? 'region-alt' : 'region',
        points: projectedFace(face),
        filled: true,
        opacity: mode === 'perimeter' ? 0.28 : mode === 'surface' ? 0.92 : 0.72,
      });
    });
  for (const [index, overlay] of (drawing.overlay ?? []).entries()) {
    elements.push({
      id: 'geometry-overlay-' + index,
      kind: 'path',
      tone: 'region-alt',
      points: projectedFace(overlay),
      filled: true,
    });
    const boundary = triangleOrder
      ? triangleOrder.flatMap(({ index }) => overlay[index] ?? [])
      : overlay;
    perimeter(boundary).forEach((segment, edge) =>
      line('geometry-overlay-edge-' + index + '-' + edge, segment, 'guide'),
    );
  }
  if (drawGrid || geometry.state.illustration === 'layers')
    drawing.grid?.forEach((segment, index) => line('geometry-grid-' + index, segment, 'guide'));
  const resizeEdges: NonNullable<GeometryDiagram['resizeEdges']> = [];
  const seenEdges = new Set<string>();
  drawing.edges.forEach((segment, index) => {
    const features = segment.key ? [segment.key] : undefined;
    if (features && segment.key === drawing.coincidentHeight) features.push('h');
    line(
      'geometry-edge-' + (geometry.triangle ? (segment.key ?? index) : index),
      segment,
      index === traversal ? 'accent' : mode === 'perimeter' ? 'ink' : 'accent',
      false,
      index === traversal
        ? 4
        : geometry.triangle || mode === 'perimeter' || settings?.visibility?.perimeter
          ? 2.8
          : 1.7,
      features,
    );
    if (!outline) return;
    const start = apply(segment.from);
    const end = apply(segment.to);
    const points = [start, end].map(({ x, y }) => x.toFixed(5) + ',' + y.toFixed(5));
    const key = [...points].sort().join(' ');
    if (points[0] === points[1] || seenEdges.has(key)) return;
    seenEdges.add(key);
    resizeEdges.push({ id: String(index), path: 'M' + points[0] + 'L' + points[1], features });
  });
  const guides = drawing.guides.filter((segment) => {
    if (segment.key === 'diagonal' || segment.key?.startsWith('d_'))
      return visible('diagonals') || !settings;
    if (segment.key === 'h') return visible('height');
    if (segment.key === 'altitude-extension') return visible('height') && visible('construction');
    return visible('construction');
  });
  guides.forEach((segment, index) => {
    if (segment.key === 'h' && drawing.coincidentHeight) return;
    const features =
      segment.key === 'altitude-extension' && geometry.triangle
        ? ['h', geometry.triangle.settings.base]
        : segment.key
          ? [segment.key]
          : undefined;
    line('geometry-guide-' + (segment.key ?? index), segment, 'guide', true, 1.3, features);
  });
  if (
    settings &&
    geometryVisible(settings, 'diagonals') &&
    mode !== 'shape' &&
    ['square', 'rectangle'].includes(geometry.state.shape)
  ) {
    const shape = drawing.faces[0];
    if (shape?.[0] && shape[2]) {
      const diagonal = edge(shape[0], shape[2], 'diagonal');
      line('geometry-guide-diagonal', diagonal, 'guide', true);
      guides.push(diagonal);
    }
  }
  if (visible('indicators') && drawing.rightAngle && (!geometry.triangle || visible('height'))) {
    const { anchor, size } = drawing.rightAngle;
    const leg = Math.min((span / scale) * 8, size * 2);
    const corner = point(anchor.x + leg, anchor.y + leg);
    line('geometry-right-angle-0', edge(point(corner.x, anchor.y), corner), 'guide');
    line('geometry-right-angle-1', edge(corner, point(anchor.x, corner.y)), 'guide');
  }
  const markers = visible('indicators') ? [...(drawing.equal ?? []), ...(drawing.parallel ?? [])] : [];
  for (const [index, segment] of markers.entries()) {
    const start = apply(segment.from);
    const end = apply(segment.to);
    const length = Math.hypot(end.x - start.x, end.y - start.y);
    if (length < 12) continue;
    const x = (start.x + end.x) / 2;
    const y = (start.y + end.y) / 2;
    const dx = ((end.y - start.y) / length) * 3.5;
    const dy = ((start.x - end.x) / length) * 3.5;
    elements.push({
      id: 'geometry-mark-' + (geometry.triangle ? (segment.key ?? index) : index),
      kind: 'line',
      tone: 'ink',
      x: x - dx,
      y: y - dy,
      x2: x + dx,
      y2: y + dy,
      stroke: 1.15,
    });
  }

  const face = drawing.faces.at(-1)?.map(apply) ?? [];
  const anchor = face.length
    ? point(
        face.reduce((sum, vertex) => sum + vertex.x, 0) / face.length,
        face.reduce((sum, vertex) => sum + vertex.y, 0) / face.length,
      )
    : undefined;
  const formulaWidth = anchor && formulaClearance(face, anchor);
  const repeated = ['square', 'rectangle', 'parallelogram', 'rhombus', 'kite'].includes(
    geometry.state.shape,
  );
  const seen = new Set<string>();
  const clamp = (value: number, min: number, max: number) => Math.min(max, Math.max(min, value));

  function place(segment: Edge, boundary: boolean, index: number) {
    const key = segment.key;
    if (!key || key === 'altitude-extension' || (!repeated && seen.has(key))) return;
    const start = apply(segment.from);
    const end = apply(segment.to);
    const center = point((start.x + end.x) / 2, (start.y + end.y) / 2);
    const horizontal = end.x - start.x;
    const vertical = end.y - start.y;
    const length = Math.hypot(horizontal, vertical);
    if (!length) return;

    let normalX = -vertical / length;
    let normalY = horizontal / length;
    if (anchor && (center.x - anchor.x) * normalX + (center.y - anchor.y) * normalY < 0) {
      normalX *= -1;
      normalY *= -1;
    }
    const padding = boundary ? (Math.abs(normalX) > 0.66 ? 25 : 16) : 17;
    const x = clamp(center.x + normalX * padding, 30, width - 30);
    const y = clamp(center.y + normalY * padding, 14, height - 14);
    const candidates = [
      point(x, y),
      point(x + 34, y - 12),
      point(x - 34, y + 12),
      point(x, y + 27),
      point(x, y - 27),
    ];
    const location = candidates.find(
      (candidate) =>
        candidate.x >= 28 &&
        candidate.x <= width - 28 &&
        candidate.y >= 13 &&
        candidate.y <= height - 13 &&
        (boundary ||
          !settings ||
          !visible('overlay') ||
          !anchor ||
          Math.abs(anchor.x - candidate.x) >= 55 ||
          Math.abs(anchor.y - candidate.y) >= 27) &&
        !labels.some(
          (label) =>
            Math.abs(label.x - candidate.x) < labelGap && Math.abs(label.y - candidate.y) < labelHeight,
        ),
    );
    if (location) {
      seen.add(key);
      labels.push({ ...location, key, id: key + ':' + (repeated ? index : 'measurement') });
    }
  }

  if (visible('labels') && !geometry.triangle) {
    drawing.edges.forEach((segment, index) => place(segment, true, index));
    guides.forEach((segment, index) => place(segment, false, index));
  }

  if (drawing.triangleCorners && geometry.triangle) {
    const corners = drawing.triangleCorners.map(({ angle, point }) => ({ angle, point: apply(point) }));
    const sides = drawing.edges.flatMap(({ from, to, key }) =>
      key ? [{ from: apply(from), to: apply(to), key }] : [],
    );
    const altitude = guides.find(({ key }) => key === 'h');
    const markedAngles = new Set(
      corners
        .filter(({ angle }) => {
          const reading = geometry.dimensions.get(angle);
          return reading?.measurement || reading?.status === 'invalid';
        })
        .map(({ angle }) => angle),
    );
    const annotations = triangleAnnotations(
      corners,
      sides,
      altitude && { from: apply(altitude.from), to: apply(altitude.to) },
      drawing.coincidentHeight,
      geometry.dimensions.get('h')?.status === 'invalid',
      geometry.triangle,
      markedAngles,
      settings,
    );
    elements.push(...annotations.elements);
    labels.push(...annotations.labels);
    if (visible('construction')) {
      const north = poseTurn({ x: 0, y: 1 });
      const surveying = drawSurvey(
        geometry.triangle,
        corners,
        { x: north.x, y: -north.y },
        width,
        height,
      );
      elements.push(...surveying.elements);
      if (visible('labels')) labels.push(...surveying.labels);
    }
  }
  return {
    scene,
    schematic: drawing.schematic,
    measurementSpan: span,
    labels,
    edgeCount: drawing.edges.length,
    edgeKey: drawing.edges[traversal]?.key,
    unitGrid: drawGrid && !!drawing.grid?.length,
    formulaAnchor: anchor,
    formulaWidth,
    ...(outline && { outline, resizeEdges }),
  };
}

export function geometryDisplayValue(
  output: GeometryReading,
  settings?: GeometryPresentation,
): Expr | undefined {
  if (output.status === 'invalid') return;
  const result = output.result;
  if (result.state !== 'resolved') return output.measurement?.magnitude;
  if ((!settings?.format || settings.format === 'exact') && !result.exact) {
    if (result.symbolicExact) return parse(result.symbolicExact);
    if (output.expressionExact) return output.measurement?.magnitude;
  }
  const precision = settings?.precision ?? 8;
  let written = result.exact?.toString() ?? String(Number(result.value.toPrecision(precision)));
  if (settings?.format === 'scientific') written = result.value.toExponential(precision - 1);
  if (settings?.format === 'decimal') {
    written = String(Number(result.value.toPrecision(precision)));
  }
  return parse(written.replace(/e([+-]?\d+)$/, '·10^($1)'));
}

export const illustrationText = {
  'triangle-pair':
    'A congruent copy completes a parallelogram with the same base and perpendicular height.',
  'parallelogram-cut':
    'Move the end triangle to the opposite side. The resulting rectangle keeps the base and height.',
  'trapezium-pair':
    'A half-turn copy forms a parallelogram whose base is the sum of the two parallel edges.',
  decompose: 'The partition counts each covered region once and removes cutouts.',
  layers:
    'Multiply the base area by the perpendicular height. Partial layers contribute a proportional volume.',
  faces: 'Add the base and lateral face areas. Congruent faces contribute the same area.',
};
