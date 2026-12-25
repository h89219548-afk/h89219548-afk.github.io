export type DeepReadonly<T> = { readonly [K in keyof T]: DeepReadonly<T[K]> };

export type Validator<T> = (value: T) => boolean;

function deepFreeze<T>(value: T): T {
  if (value && typeof value === 'object' && !Object.isFrozen(value)) {
    Object.values(value).forEach(deepFreeze);
    Object.freeze(value);
  }
  return value;
}

/**
 * Central store made of independent slices, so each future system owns its own data.
 * Values must be plain data (objects, arrays, primitives).
 */
export class StateManager<S extends object> {
  private state: DeepReadonly<S>;
  private readonly initial: S;
  private readonly listeners = new Set<() => void>();

  constructor(initial: S, private readonly validators: { [K in keyof S]?: Validator<S[K]> } = {}) {
    (Object.keys(initial) as (keyof S)[]).forEach((key) => this.validate(key, initial[key]));
    this.initial = structuredClone(initial);
    this.state = deepFreeze(structuredClone(initial)) as DeepReadonly<S>;
  }

  /** Frozen; the reference changes only when the state changes. */
  getState = (): DeepReadonly<S> => this.state;

  /** Mutable deep copy. */
  snapshot(): S {
    return structuredClone(this.state) as S;
  }

  /** The recipe receives a copy; the result is validated before it is committed. */
  update<K extends keyof S>(key: K, recipe: (draft: S[K]) => S[K]): void {
    const next = recipe(this.snapshot()[key]);
    this.validate(key, next);
    this.commit({ ...this.state, [key]: structuredClone(next) });
  }

  reset(): void {
    this.commit(structuredClone(this.initial) as DeepReadonly<S>);
  }

  subscribe = (listener: () => void): (() => void) => {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  };

  private validate<K extends keyof S>(key: K, value: S[K]): void {
    const validator = this.validators[key];
    if (value === undefined || (validator && !validator(value))) {
      throw new Error(`Invalid state for slice "${String(key)}"`);
    }
  }

  private commit(next: DeepReadonly<S>): void {
    this.state = deepFreeze(next);
    this.listeners.forEach((listener) => listener());
  }
}
