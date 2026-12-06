import type { Point, Primitive } from '../scene/model';
import type { MeasurementAnnotationLabel } from './dimension-annotations';
import { angleAnnotation } from './angle-annotations';
import type { TriangleAngle } from './triangle-model';
import type { TriangleProjection } from './triangle-projection';
import { surveyFeatures, type TriangleSurvey } from './triangle-survey';

interface Corner {
  angle: TriangleAngle;
  point: Point;
}

const identity = (point: Point) => point;

export function orientSurvey(
  survey: TriangleSurvey | undefined,
  corners?: Corner[],
): (point: Point) => Point {
  if (!survey || !corners?.length) return identity;
  if (survey.mode === 'depression') return ({ x, y }) => ({ x, y: -y });
  if (survey.mode !== 'bearing' || survey.bearing === undefined) return identity;
  const origin = corners.find(({ angle }) => angle === survey.observer)?.point;
  const reference = corners.find(({ angle }) => angle === survey.against)?.point;
  const target = corners.find(({ angle }) => angle === survey.target)?.point;
  if (!origin || !reference || !target) return identity;

  const x = reference.x - origin.x;
  const y = reference.y - origin.y;
  const cross = x * (target.y - origin.y) - y * (target.x - origin.x);
  const reflect = cross < 0 !== survey.clockwise ? -1 : 1;
  const rotation = ((90 - survey.bearing) * Math.PI) / 180 - Math.atan2(y * reflect, x);
  const cos = Math.cos(rotation);
  const sin = Math.sin(rotation);
  return (point) => {
    const dx = point.x - origin.x;
    const dy = (point.y - origin.y) * reflect;
    return { x: origin.x + dx * cos - dy * sin, y: origin.y + dx * sin + dy * cos };
  };
}

export function drawSurvey(
  triangle: TriangleProjection,
  corners: Corner[],
  north: Point,
  width: number,
  height: number,
): { elements: Primitive[]; labels: MeasurementAnnotationLabel[] } {
  const elements: Primitive[] = [];
  const labels: MeasurementAnnotationLabel[] = [];
  const survey = triangle.survey;
  if (!survey) return { elements, labels };
  const origin = corners.find(({ angle }) => angle === survey.observer)?.point;
  const reference = corners.find(({ angle }) => angle === survey.against)?.point;
  const target = corners.find(({ angle }) => angle === survey.target)?.point;
  if (!origin || !reference || !target) return { elements, labels };

  const label = (key: string, anchor: Point, preferred: Point) => {
    if (!triangle.surveyMeasurements.some((reading) => reading.key === key)) return;
    labels.push({ id: key, key, ...preferred, anchor, positions: [preferred] });
  };
  const guide = (id: string, from: Point, to: Point, features: string[]) => {
    elements.push({
      id,
      ...from,
      x2: to.x,
      y2: to.y,
      features,
      kind: 'line',
      tone: 'guide',
      dashed: true,
      stroke: 1.4,
    });
  };

  if (survey.mode === 'bearing') {
    const radius = 38;
    const direction = Math.atan2(north.y, north.x);
    const fromNorth = (degrees: number, length: number) => ({
      x: origin.x + Math.cos(direction + (degrees * Math.PI) / 180) * length,
      y: origin.y + Math.sin(direction + (degrees * Math.PI) / 180) * length,
    });
    const northTip = fromNorth(0, 53);
    guide('survey-north-line', origin, northTip, [surveyFeatures.north, surveyFeatures.bearing]);
    const text = fromNorth(0, 64);
    elements.push({
      id: 'survey-north-label',
      kind: 'text',
      tone: 'ink',
      features: [surveyFeatures.north],
      x: Math.max(12, Math.min(width - 12, text.x)),
      y: Math.max(15, Math.min(height - 8, text.y)),
      size: 15,
      text: 'N',
      anchor: 'middle',
    });
    const bearing = triangle.surveyMeasurements.find(({ key }) => key === surveyFeatures.bearing)?.result
      .value;
    if (bearing !== undefined) {
      const end = fromNorth(bearing, radius);
      const points = Array.from({ length: 37 }, (_, index) => fromNorth((bearing * index) / 36, radius));
      elements.push({
        id: 'survey-bearing-arc',
        kind: 'path',
        tone: 'accent',
        features: [surveyFeatures.bearing],
        points,
        stroke: 1.6,
      });
      const tip = fromNorth(bearing - 9, radius);
      elements.push({
        id: 'survey-bearing-arrow',
        kind: 'path',
        tone: 'accent',
        features: [surveyFeatures.bearing],
        points: [fromNorth(bearing, radius - 5), tip, fromNorth(bearing, radius + 5)],
      });
      label(surveyFeatures.bearing, end, fromNorth(bearing, radius + 58));
    }
  } else {
    const dx = reference.x - origin.x;
    const dy = reference.y - origin.y;
    const length = dx * dx + dy * dy;
    const along = ((target.x - origin.x) * dx + (target.y - origin.y) * dy) / (length || 1);
    const foot = { x: origin.x + along * dx, y: origin.y + along * dy };
    const far = { x: origin.x + Math.max(1.18, along) * dx, y: origin.y + Math.max(1.18, along) * dy };
    const near = { x: origin.x + Math.min(-0.2, along) * dx, y: origin.y + Math.min(-0.2, along) * dy };
    guide('survey-horizontal-reference', near, far, [surveyFeatures.horizontal, surveyFeatures.incline]);
    guide('survey-vertical-reference', foot, target, [surveyFeatures.vertical, 'h']);
    if (triangle.facts.get(survey.against)?.value !== 90) {
      label(
        surveyFeatures.horizontal,
        { x: (origin.x + foot.x) / 2, y: (origin.y + foot.y) / 2 },
        { x: (origin.x + foot.x) / 2, y: (origin.y + foot.y) / 2 + 43 },
      );
      label(
        surveyFeatures.vertical,
        { x: (foot.x + target.x) / 2, y: (foot.y + target.y) / 2 },
        { x: (foot.x + target.x) / 2 + 45, y: (foot.y + target.y) / 2 },
      );
    }
    const incline = angleAnnotation([surveyFeatures.incline], origin, along < 0 ? near : far, target, {
      rightAngle: false,
      square: false,
      emphasized: true,
      radius: 35,
    });
    elements.push({ ...incline.arc, id: 'survey-incline-arc' });
    const midpoint = incline.arc.points[Math.floor(incline.arc.points.length / 2)] ?? origin;
    label(surveyFeatures.incline, midpoint, { x: origin.x + (dx > 0 ? -52 : 52), y: origin.y - 28 });
  }
  return { elements, labels };
}
