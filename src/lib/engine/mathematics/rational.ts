export class Rational {
  readonly n: bigint;
  readonly d: bigint;

  constructor(n: bigint, d = 1n) {
    if (d === 0n) {
      throw new RangeError('Division by zero');
    }

    let a = n < 0n ? -n : n;
    let b = d < 0n ? -d : d;

    while (b !== 0n) {
      [a, b] = [b, a % b];
    }

    const divisor = d < 0n ? -a : a;
    this.n = n / divisor;
    this.d = d / divisor;
  }

  static decimal(value: string): Rational {
    const [whole = '', fraction = ''] = value.split('.');
    return new Rational(BigInt(whole + fraction), 10n ** BigInt(fraction.length));
  }

  add(other: Rational): Rational {
    return new Rational(this.n * other.d + other.n * this.d, this.d * other.d);
  }

  compare(other: Rational): -1 | 0 | 1 {
    const difference = this.n * other.d - other.n * this.d;
    if (difference < 0n) return -1;
    if (difference > 0n) return 1;
    return 0;
  }

  negate(): Rational {
    return new Rational(-this.n, this.d);
  }

  subtract(other: Rational): Rational {
    return this.add(other.negate());
  }

  multiply(other: Rational): Rational {
    return new Rational(this.n * other.n, this.d * other.d);
  }

  divide(other: Rational): Rational {
    return new Rational(this.n * other.d, this.d * other.n);
  }

  power(exponent: bigint): Rational {
    if (exponent < -1000n || exponent > 1000n || (this.n === 0n && exponent === 0n)) {
      throw new RangeError('Unsupported exponent');
    }

    const power = Number(exponent < 0n ? -exponent : exponent);
    const baseBits = Math.max(this.n.toString(2).length, this.d.toString(2).length);
    if (baseBits * power > 262_144) throw new RangeError('Exact power exceeds the studio limit.');

    if (exponent < 0n) {
      return new Rational(this.d ** -exponent, this.n ** -exponent);
    }

    return new Rational(this.n ** exponent, this.d ** exponent);
  }

  root(): Rational | undefined {
    if (this.n < 0n) {
      throw new RangeError('Square root requires a nonnegative real value');
    }

    function integerRoot(value: bigint): bigint {
      if (value < 2n) return value;
      let estimate = 1n << BigInt(Math.ceil(value.toString(2).length / 2));
      let next = (estimate + value / estimate) / 2n;

      while (next < estimate) {
        estimate = next;
        next = (estimate + value / estimate) / 2n;
      }

      return estimate;
    }

    const numerator = integerRoot(this.n);
    const denominator = integerRoot(this.d);

    if (numerator ** 2n === this.n && denominator ** 2n === this.d) {
      return new Rational(numerator, denominator);
    }
    return undefined;
  }

  toNumber(): number {
    const numerator = Number(this.n);
    const denominator = Number(this.d);
    if (Number.isFinite(numerator) && Number.isFinite(denominator)) return numerator / denominator;

    const top = (this.n < 0n ? -this.n : this.n).toString();
    const bottom = this.d.toString();
    const leading = (digits: string): number => Number(digits.charAt(0) + '.' + digits.slice(1, 17));
    const ratio = leading(top) / leading(bottom);
    const magnitude = Number(ratio + 'e' + (top.length - bottom.length));
    return this.n < 0n ? -magnitude : magnitude;
  }

  toString(): string {
    if (this.d === 1n) return String(this.n);
    return `${this.n}/${this.d}`;
  }
}

export const zero = new Rational(0n);
export const one = new Rational(1n);
