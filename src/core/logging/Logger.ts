export type LogLevel = 'debug' | 'info' | 'warn' | 'error' | 'silent';

export interface LogEntry {
  level: Exclude<LogLevel, 'silent'>;
  source: string;
  message: string;
  error?: unknown;
}

export type LogSink = (entry: LogEntry) => void;

const rank: Record<LogLevel, number> = { debug: 0, info: 1, warn: 2, error: 3, silent: 4 };

const consoleSink: LogSink = ({ level, source, message, error }) => {
  console[level](`[${source}] ${message}`, ...(error === undefined ? [] : [error]));
};

export class Logger {
  private entries: LogEntry[] = [];

  constructor(
    private readonly level: LogLevel = 'info',
    private readonly historySize = 200,
    private readonly sink: LogSink = consoleSink,
  ) {}

  debug(source: string, message: string) { this.write({ level: 'debug', source, message }); }
  info(source: string, message: string) { this.write({ level: 'info', source, message }); }
  warn(source: string, message: string) { this.write({ level: 'warn', source, message }); }
  error(source: string, message: string, error?: unknown) { this.write({ level: 'error', source, message, error }); }

  get history(): readonly LogEntry[] { return this.entries; }

  private write(entry: LogEntry): void {
    if (rank[entry.level] < rank[this.level]) return;
    this.entries.push(entry);
    if (this.entries.length > this.historySize) this.entries.shift();
    this.sink(entry);
  }
}
