import {
  convertQuantity,
  emptyScope,
  evaluateValue,
  type EvaluationScope,
  type Quantity,
} from '../mathematics/evaluation';
import { format, parse, type Expr } from '../mathematics/expression';
import { simplifiedMagnitude } from '../mathematics/exact-display';
import { isAngleUnit } from '../mathematics/trigonometry';
import { substituteSymbols } from '../mathematics/structure';
import type { ConstraintSolution } from './constraint-solver';
import type {
  TriangleAngle,
  TriangleKey,
  TriangleSettings,
  TriangleSurveySettings,
} from './triangle-model';
import { triangleVertex } from './triangle-rules';

export const surveyFeatures = {
  north: 'survey-north',
  bearing: 'survey-bearing',
  incline: 'survey-incline',
  horizontal: 'survey-horizontal',
  vertical: 'survey-vertical',
} as const;

type Feature = Exclude<(typeof surveyFeatures)[keyof typeof surveyFeatures], 'survey-north'>;

export interface SurveyReading {
  key: Feature;
  symbol: string;
  title: string;
  formula: Expr;
  expression: Expr;
  substitution?: Expr | undefined;
  result: Quantity;
}

export interface TriangleSurvey {
  mode: TriangleSurveySettings['mode'];
  observer: TriangleAngle;
  against: TriangleAngle;
  target: TriangleAngle;
  clockwise: boolean;
  bearing?: number | undefined;
}

const moduloTurn = (value: number) => ((value % 360) + 360) % 360;

function angle(source?: string): Quantity | undefined {
  if (!source?.trim()) return;
  const result = evaluateValue(parse(source), {
    values: new Map<string, Quantity>(),
    blocked: new Map<string, string>(),
    angleMode: 'deg',
  });
  if (result.state !== 'resolved') throw new Error('Enter a finite angle or an exact angle expression.');
  if (!result.unit || result.unit === '1') return { ...result, unit: 'deg' };
  if (!isAngleUnit(result.unit)) throw new Error('Enter an angle in degrees or radians.');
  const degrees = convertQuantity(result, 'deg');
  if (degrees.state !== 'resolved') throw new Error('Enter a finite angle.');
  return degrees;
}

export function surveyGeometry(settings: TriangleSettings): TriangleSurvey | undefined {
  const survey = settings.survey;
  if (!survey) return;
  if (survey.mode === 'bearing') {
    const observer = survey.observer ?? settings.reference;
    const [first, second] = triangleVertex(observer).peers;
    const against = survey.against === second.angle ? second.angle : first.angle;
    return {
      mode: survey.mode,
      observer,
      against,
      target: against === first.angle ? second.angle : first.angle,
      clockwise: survey.clockwise ?? true,
      bearing: angle(survey.bearing)?.value,
    };
  }

  const base = triangleVertex(settings.base);
  const [first, second] = base.peers;
  const selectedObserver = survey.observer ?? settings.reference;
  const observer = selectedObserver === second.angle ? second.angle : first.angle;
  return {
    mode: survey.mode,
    observer,
    against: observer === first.angle ? second.angle : first.angle,
    target: base.angle,
    clockwise: true,
  };
}

export function surveyConstraints(settings: TriangleSettings): Map<TriangleAngle, number> {
  const result = new Map<TriangleAngle, number>();
  const survey = settings.survey;
  const geometry = surveyGeometry(settings);
  if (!survey || !geometry) return result;
  const observed = angle(survey.observed)?.value;
  if (survey.mode === 'bearing') {
    const initial = geometry.bearing;
    if (initial !== undefined && (initial < 0 || initial >= 360)) {
      throw new Error('The reference bearing must be at least 0° and less than 360°.');
    }
    if (observed === undefined) return result;
    if (initial === undefined)
      throw new Error('Enter the reference bearing before specifying a target bearing.');
    if (observed < 0 || observed >= 360)
      throw new Error('The target bearing must be at least 0° and less than 360°.');
    const turn = moduloTurn(geometry.clockwise ? observed - initial : initial - observed);
    if (turn <= 0 || turn >= 180)
      throw new Error('The selected bearing turn must be greater than 0° and less than 180°.');
    result.set(geometry.observer, turn);
  } else {
    if (survey.verticalFoot) result.set(geometry.against, 90);
    if (observed !== undefined) {
      if (observed <= 0 || observed >= 90)
        throw new Error('The measured incline must be greater than 0° and less than 90°.');
      result.set(geometry.observer, observed);
    }
  }
  return result;
}

export function surveyReadings(
  survey: TriangleSurvey,
  facts: ConstraintSolution<TriangleKey>,
  scope: EvaluationScope = emptyScope,
): SurveyReading[] {
  const observer = facts.get(survey.observer);
  const readings: SurveyReading[] = [];
  let sequence = 0;
  const allocate = () => 'survey-expression-' + ++sequence;

  function read(
    key: Feature,
    symbol: string,
    title: string,
    formula: string,
    entries: [string, Expr][],
    unit?: 'deg',
  ) {
    const original = substituteSymbols(parse(formula, allocate()), new Map(entries), allocate);
    const expression = simplifiedMagnitude(original, allocate, scope);
    const result = evaluateValue(expression, scope);
    if (result.state !== 'resolved') return;
    readings.push({
      key,
      symbol,
      title,
      formula: parse(symbol + '=' + (unit ? formula.replace(/(180|360)/g, '$1°') : formula), allocate()),
      expression,
      substitution: format(original) !== format(expression) ? original : undefined,
      result: unit ? { ...result, unit } : result,
    });
  }

  if (survey.mode === 'bearing') {
    if (survey.bearing === undefined || observer?.value === undefined) return readings;
    const raw = survey.bearing + (survey.clockwise ? observer.value : -observer.value);
    const heading = surveyConstraintExpression(survey.bearing);
    const op = survey.clockwise ? '+' : '-';
    let formula = 'β' + op + survey.observer;
    if (raw < 0) formula += '+360';
    if (raw >= 360) formula += '-360';
    read(
      surveyFeatures.bearing,
      'ψ',
      'Bearing ' + survey.observer + ' to ' + survey.target,
      formula,
      [
        ['β', heading],
        [survey.observer, observer.expression],
      ],
      'deg',
    );
    return readings;
  }

  const height = facts.get('h');
  const slope = facts.get(triangleVertex(survey.against).side);
  if (height?.value !== undefined) {
    read(surveyFeatures.vertical, 'v', 'Vertical distance', 'h', [['h', height.expression]]);
  }
  if (slope?.value !== undefined && observer?.value !== undefined) {
    const side = triangleVertex(survey.against).side;
    const cosine = side + '*cos(' + survey.observer + '°)';
    read(
      surveyFeatures.horizontal,
      'd',
      'Horizontal distance',
      observer.value > 90 ? '-(' + cosine + ')' : cosine,
      [
        [side, slope.expression],
        [survey.observer, observer.expression],
      ],
    );
  }
  if (observer?.value !== undefined) {
    const title = survey.mode === 'elevation' ? 'Angle of elevation' : 'Angle of depression';
    const formula = observer.value > 90 ? '180-' + survey.observer : survey.observer;
    read(surveyFeatures.incline, 'θ', title, formula, [[survey.observer, observer.expression]], 'deg');
  }
  return readings;
}

export function surveyConstraintExpression(value: number): Expr {
  // The parser accepts exact decimal magnitudes; expand scientific notation when needed.
  return parse(String(value).replace(/e([+-]?\d+)$/, '·10^($1)'), 'survey-constraint');
}

export function surveyReadingLabel(reading: SurveyReading): string {
  return reading.title + ' · ' + format(reading.formula);
}
