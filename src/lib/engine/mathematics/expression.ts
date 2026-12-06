import { isTrig, trigFunctions } from './trigonometry';
import { Rational } from './rational';

export type Expr =
  | { id: string; kind: 'number'; value: string }
  | { id: string; kind: 'symbol'; value: string }
  | { id: string; kind: 'operation'; op: string; args: [Expr] | [Expr, Expr] };

export type Operation = Extract<Expr, { kind: 'operation' }>;

export function requireOperator(token: string): Operator {
  const definition = operator(token);
  if (!definition) throw new Error('Unregistered operator: ' + token);
  return definition;
}

export function operation(id: string, op: string, ...args: Expr[]): Operation {
  const [first, second] = args;
  const count = requireOperator(op).form === 'infix' ? 2 : 1;
  if (args.length !== count || !first || (count === 2 && !second)) {
    throw new Error(`Operator ${op} requires ${count} operand(s)`);
  }
  return { kind: 'operation', id, op, args: second ? [first, second] : [first] };
}

export function binaryOperands(node: Operation): [Expr, Expr] {
  if (node.args.length !== 2) throw new Error('Expected two operands for ' + node.op);
  return node.args;
}

export interface Operator {
  glyph: string;
  precedence: number;
  form: 'infix' | 'prefix' | 'postfix';
  numeric?: (...args: number[]) => number;
  exact?: (...args: Rational[]) => Rational | undefined;
}

const operators = new Map<string, Operator>();

export function registerOperator(token: string, definition: Operator): void {
  if (!/^[\p{S}\p{P}]+$/u.test(token) || operators.has(token) || /[()\d_.]/.test(token)) {
    throw new Error(`Invalid or reserved operator token: ${token}`);
  }

  operators.set(token, definition);
}

export function operator(token: string): Operator | undefined {
  return operators.get(token);
}

const reversedRelations = {
  '=': '=',
  '<': '>',
  '>': '<',
  '<=': '>=',
  '>=': '<=',
  '≤': '≥',
  '≥': '≤',
} as const;

type RelationOperator = keyof typeof reversedRelations;

export function isRelation(op: string | undefined): op is RelationOperator {
  return op !== undefined && Object.hasOwn(reversedRelations, op);
}

export function reverseRelation(op: RelationOperator): RelationOperator {
  return reversedRelations[op];
}

const maximumDecimalShift = 100;

export function decimalShiftPlaces(count: Rational): number | undefined {
  return count.d === 1n && count.n >= 0n && count.n <= BigInt(maximumDecimalShift)
    ? Number(count.n)
    : undefined;
}

export function decimalScale(count: Rational): Rational {
  if (decimalShiftPlaces(count) === undefined) {
    throw new RangeError(`Enter a whole shift amount from 0 to ${maximumDecimalShift}.`);
  }
  return new Rational(10n ** count.n);
}

const builtins: [string, Operator][] = [
  ...trigFunctions.map((name): [string, Operator] => [
    name,
    { glyph: name, form: 'prefix', precedence: 8 },
  ]),
  ['angle', { glyph: 'angle', form: 'prefix', precedence: 8 }],
  ['°', { glyph: '°', form: 'postfix', precedence: 7 }],
  ['rad', { glyph: ' rad', form: 'postfix', precedence: 7 }],

  ['∨', { glyph: '∨', precedence: 0, form: 'infix' }],
  ['=', { glyph: '=', precedence: 1, form: 'infix' }],
  ...['<', '>', '<=', '>=', '≤', '≥'].map((token): [string, Operator] => [
    token,
    { glyph: token === '<=' ? '≤' : token === '>=' ? '≥' : token, precedence: 1, form: 'infix' },
  ]),
  [
    '<<',
    {
      glyph: '≪',
      precedence: 2,
      form: 'infix',
      exact: (value, count) => value.divide(decimalScale(count)),
      numeric: (value, count) =>
        Number.isInteger(count) && count >= 0 && count <= maximumDecimalShift
          ? value / 10 ** count
          : NaN,
    },
  ],
  [
    '>>',
    {
      glyph: '≫',
      precedence: 2,
      form: 'infix',
      exact: (count, value) => value.multiply(decimalScale(count)),
      numeric: (count, value) =>
        Number.isInteger(count) && count >= 0 && count <= maximumDecimalShift
          ? value * 10 ** count
          : NaN,
    },
  ],
  [
    ':',
    { glyph: ':', precedence: 4, form: 'infix', numeric: (a, b) => a / b, exact: (a, b) => a.divide(b) },
  ],
  [
    '+',
    { glyph: '+', precedence: 3, form: 'infix', numeric: (a, b) => a + b, exact: (a, b) => a.add(b) },
  ],
  [
    '-',
    {
      glyph: '−',
      precedence: 3,
      form: 'infix',
      numeric: (a, b) => a - b,
      exact: (a, b) => a.subtract(b),
    },
  ],
  [
    '*',
    {
      glyph: '×',
      precedence: 4,
      form: 'infix',
      numeric: (a, b) => a * b,
      exact: (a, b) => a.multiply(b),
    },
  ],
  [
    '·',
    {
      glyph: '',
      precedence: 4,
      form: 'infix',
      numeric: (a, b) => a * b,
      exact: (a, b) => a.multiply(b),
    },
  ],
  [
    '/',
    { glyph: '÷', precedence: 4, form: 'infix', numeric: (a, b) => a / b, exact: (a, b) => a.divide(b) },
  ],
  ['neg', { glyph: '−', precedence: 5, form: 'prefix', numeric: (a) => -a, exact: (a) => a.negate() }],
  [
    '^',
    {
      glyph: '^',
      precedence: 6,
      form: 'infix',
      numeric: (a, b) => (a === 0 && b === 0 ? NaN : a ** b),
      exact: (a, b) => (b.d === 1n ? a.power(b.n) : undefined),
    },
  ],
  [
    '%',
    {
      glyph: '%',
      precedence: 7,
      form: 'postfix',
      numeric: (a) => a / 100,
      exact: (a) => a.divide(new Rational(100n)),
    },
  ],
  [
    'abs',
    {
      glyph: '| |',
      precedence: 8,
      form: 'prefix',
      numeric: Math.abs,
      exact: (value) => (value.n < 0n ? value.negate() : value),
    },
  ],
  ['sqrt', { glyph: '√', precedence: 8, form: 'prefix', numeric: Math.sqrt, exact: (a) => a.root() }],
  ['group', { glyph: '()', precedence: 9, form: 'prefix', numeric: (a) => a, exact: (a) => a }],
  [
    'mixed',
    { glyph: '', precedence: 9, form: 'infix', numeric: (a, b) => a + b, exact: (a, b) => a.add(b) },
  ],
];

for (const [token, definition] of builtins) operators.set(token, definition);

let nextNamespace = 0;

export function parse(source: string, namespace = `expression-${++nextNamespace}`): Expr {
  if (source.length > 2000) throw new Error('Expression is too long');
  source = source
    .replaceAll('−', '-')
    .replaceAll('×', '*')
    .replaceAll('÷', '/')
    .replaceAll('²', '^2')
    .replaceAll('³', '^3');

  const tokens: string[] = [];
  const symbolTokens = [...operators.keys()]
    .filter((token) => !/^[a-z]/.test(token))
    .sort((a, b) => b.length - a.length);

  for (let rest = source.trimStart(); rest;) {
    const token =
      rest.match(
        /^(?:\d+(?:\.\d*)?|\.\d+|sqrt\b|abs\b|angle\b|(?:arc)?(?:sin|cos|tan)\b|(?:rad|deg)\b|pi\b|[\p{L}](?:_[\p{L}\d]+)?|[()√])/u,
      )?.[0] ?? symbolTokens.find((candidate) => rest.startsWith(candidate));

    if (!token) throw new Error(`Unexpected character “${rest[0]}”`);
    tokens.push(token === 'deg' ? '°' : token);
    rest = rest.slice(token.length).trimStart();
  }

  if (tokens.length > 400) throw new Error('Expression contains too many elements');
  let cursor = 0;
  let serial = 0;
  const identity = (): string => `${namespace}:${++serial}`;
  const make = (op: string, ...args: Expr[]): Expr => operation(identity(), op, ...args);
  const isNumber = (token = ''): boolean => /^(?:\d|\.\d)/.test(token);

  function read(minimum = 0): Expr {
    const token = tokens[cursor++];
    if (token === undefined) throw new Error('Expected an expression');
    const prefix = operator(token);
    let left: Expr;

    if (token === '(') {
      left = make('group', read());
      if (tokens[cursor++] !== ')') throw new Error('Expected a closing parenthesis');
    } else if (token === '-') {
      left = make('neg', read(5));
    } else if (token === '+') {
      left = read(5);
    } else if (token === 'sqrt' || token === '√' || token === 'abs') {
      const radicand = read(8);
      left = make(
        token === 'abs' ? 'abs' : 'sqrt',
        radicand.kind === 'operation' && radicand.op === 'group' ? radicand.args[0] : radicand,
      );
    } else if (isTrig(token) || token === 'angle') {
      if (tokens[cursor++] !== '(') throw new Error('Use parentheses around a trigonometric argument');
      left = make(token, read());
      if (tokens[cursor++] !== ')') throw new Error('Expected a closing parenthesis');
    } else if (prefix?.form === 'prefix') {
      left = make(token, read(prefix.precedence));
    } else if (isNumber(token)) {
      left = { id: identity(), kind: 'number', value: token };

      const numeratorToken = tokens[cursor];
      const denominatorToken = tokens[cursor + 2];
      if (
        numeratorToken &&
        denominatorToken &&
        /^\d+$/.test(token) &&
        /^\d+$/.test(numeratorToken) &&
        tokens[cursor + 1] === '/' &&
        /^\d+$/.test(denominatorToken)
      ) {
        const numerator: Expr = { id: identity(), kind: 'number', value: numeratorToken };
        const denominator: Expr = { id: identity(), kind: 'number', value: denominatorToken };
        cursor += 3;
        left = make('mixed', left, make('/', numerator, denominator));
      }
    } else if (token && /^\p{L}/u.test(token)) {
      left = { id: identity(), kind: 'symbol', value: token === 'pi' ? 'π' : token };
    } else {
      throw new Error(token ? `Expected an operand before “${token}”` : 'Expected an expression');
    }

    while (cursor < tokens.length) {
      const next = tokens[cursor];
      if (!next) break;
      const implied =
        next !== 'rad' && (next === '(' || next === '√' || /^\p{L}/u.test(next) || isNumber(next));
      const op = implied ? '·' : next;
      const definition = operator(op);
      if (!definition || definition.precedence < minimum || definition.form === 'prefix') break;

      if (!implied) cursor++;
      if (definition.form === 'postfix') {
        left = make(op, left);
        continue;
      }

      left = make(op, left, read(definition.precedence + (op === '^' ? 0 : 1)));
      if (isRelation(op) && isRelation(tokens[cursor]))
        throw new Error(op === '=' ? 'Use one equation per line' : 'Use one relation per line');
    }

    return left;
  }

  const result = read();
  if (cursor !== tokens.length) throw new Error(`Unexpected token “${tokens[cursor]}”`);
  const root = ungroup(result);
  const relationRoots = new Set<Expr>();
  function registerRelations(node: Expr): void {
    const value = ungroup(node);
    if (value.kind === 'operation' && value.op === '∨') {
      value.args.forEach(registerRelations);
    } else {
      relationRoots.add(value);
    }
  }
  registerRelations(root);

  if (
    walk(result).some(
      (node) => node.kind === 'operation' && isRelation(node.op) && !relationRoots.has(node),
    )
  ) {
    throw new Error('A relation must be the outermost operation');
  }
  return result;
}

export function ungroup(expression: Expr): Expr {
  if (expression.kind === 'operation' && expression.op === 'group') return ungroup(expression.args[0]);
  return expression;
}

export function walk(expression: Expr): Expr[] {
  if (expression.kind !== 'operation') return [expression];
  return [expression, ...expression.args.flatMap(walk)];
}

export function exact(expression: Expr, values: Record<string, Rational> = {}): Rational | undefined {
  if (expression.kind === 'number') return Rational.decimal(expression.value);
  if (expression.kind === 'symbol')
    return Object.hasOwn(values, expression.value) ? values[expression.value] : undefined;

  const compute = operator(expression.op)?.exact;
  const args = expression.args.map((child) => exact(child, values));
  return compute && args.every((value) => value !== undefined) ? compute(...args) : undefined;
}

export function tryExact(expression: Expr): Rational | undefined {
  try {
    return exact(expression);
  } catch {
    return;
  }
}

export function numericOperation(token: string, values: number[]): number {
  if (!values.every(Number.isFinite)) return NaN;
  return operator(token)?.numeric?.(...values) ?? NaN;
}

export function isCoefficientProduct(expression: Expr): boolean {
  if (expression.kind !== 'operation' || !['*', '·'].includes(expression.op)) return false;
  const [left, factor] = binaryOperands(expression);
  const coefficient = ungroup(left);
  const magnitude =
    coefficient.kind === 'operation' && coefficient.op === 'neg'
      ? ungroup(coefficient.args[0])
      : coefficient;

  if (magnitude.kind !== 'number') return false;
  if (factor.kind === 'symbol') return true;
  if (factor.kind !== 'operation') return false;
  if (factor.op === '^') return ungroup(factor.args[0]).kind === 'symbol';
  return factor.op === 'group' && walk(factor).some((part) => part.kind === 'symbol');
}

export function format(expression: Expr, parent = 0): string {
  if (expression.kind !== 'operation') return expression.value;
  const { op, args } = expression;
  if (op === 'group') return `(${format(args[0])})`;
  if (op === 'sqrt' || op === 'abs' || op === 'angle' || isTrig(op)) return `${op}(${format(args[0])})`;
  if (op === 'mixed') return `${format(args[0])} ${format(binaryOperands(expression)[1])}`;

  const definition = requireOperator(op);
  const precedence = definition.precedence;
  let result: string;

  if (definition.form === 'prefix') {
    result = `${op === 'neg' ? '-' : op}${format(args[0], precedence)}`;
  } else if (definition.form === 'postfix') {
    result = `${format(args[0], precedence)}${op === 'rad' ? ' rad' : op}`;
  } else {
    const left = format(args[0], precedence + (op === '^' ? 1 : 0));
    const right = format(binaryOperands(expression)[1], precedence + (op === '^' ? 0 : 1));
    const implied =
      op === '·' &&
      /[\p{L})]$/u.test(left) &&
      /^[\p{L}(]/u.test(right) &&
      !/^(?:pi|sqrt|abs|angle|rad|deg|(?:arc)?(?:sin|cos|tan))\b/.test(left + right) &&
      !left.includes('_');
    const separator = implied || isCoefficientProduct(expression) ? '' : op === '·' ? '*' : op;
    result = `${left}${separator}${right}`;
  }

  return precedence < parent ? `(${result})` : result;
}

export function reserveExpressionIdentities(expressions: Expr[]): void {
  for (const expression of expressions) {
    for (const node of walk(expression)) {
      const serial = Number(node.id.match(/^expression-(\d+):/)?.[1]);
      if (Number.isSafeInteger(serial) && serial < Number.MAX_SAFE_INTEGER - 10000) {
        nextNamespace = Math.max(nextNamespace, serial);
      }
    }
  }
}
