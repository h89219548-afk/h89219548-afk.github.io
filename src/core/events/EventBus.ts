type Handler<T> = (payload: T) => void;

export type EventErrorHandler = (error: unknown, event: string) => void;

/** Typed publish/subscribe channel used to decouple systems. */
export class EventBus<Events extends object> {
  private handlers: { [K in keyof Events]?: Set<Handler<Events[K]>> } = {};
  private depth = 0;

  constructor(
    private readonly onError: EventErrorHandler = (error, event) => console.error(`[events] ${event}`, error),
    private readonly maxDepth = 16,
  ) {}

  on<K extends keyof Events>(event: K, handler: Handler<Events[K]>): () => void {
    const set: Set<Handler<Events[K]>> = this.handlers[event] ?? new Set();
    set.add(handler);
    this.handlers[event] = set;
    return () => {
      set.delete(handler);
    };
  }

  once<K extends keyof Events>(event: K, handler: Handler<Events[K]>): () => void {
    const off = this.on(event, (payload) => {
      off();
      handler(payload);
    });
    return off;
  }

  emit<K extends keyof Events>(event: K, payload: Events[K]): void {
    if (this.depth >= this.maxDepth) {
      this.onError(new Error('Event recursion limit reached'), String(event));
      return;
    }
    this.depth += 1;
    try {
      // Copy so that subscribing during delivery does not affect this emit.
      for (const handler of [...(this.handlers[event] ?? [])]) {
        try {
          handler(payload);
        } catch (error) {
          this.onError(error, String(event));
        }
      }
    } finally {
      this.depth -= 1;
    }
  }

  listenerCount(event: keyof Events): number {
    return this.handlers[event]?.size ?? 0;
  }

  clear(): void {
    this.handlers = {};
  }
}
