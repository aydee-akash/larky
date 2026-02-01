import { EventEmitter } from 'events';

// Interface for any Queue (Memory, Redis, SQS)
export interface TaskQueue<T> {
  add(data: T): Promise<void>;
  process(handler: (data: T) => Promise<void>): void;
}

// In-Memory Implementation (For Dev / Testing)
// Simulates a real queue (FIFO)
export class InMemoryQueue<T> implements TaskQueue<T> {
  private queue: T[] = [];
  private emitter = new EventEmitter();
  private processing = false;

  constructor(private name: string) {
    console.log(`🧠 Queue: Initialized In-Memory Queue [${name}]`);
  }

  async add(data: T): Promise<void> {
    this.queue.push(data);
    this.emitter.emit('job');
    console.log(`📥 Queue [${this.name}]: Job Added. Pending: ${this.queue.length}`);
  }

  process(handler: (data: T) => Promise<void>): void {
    this.emitter.on('job', async () => {
      if (this.processing) return;
      this.processing = true;

      while (this.queue.length > 0) {
        const job = this.queue.shift();
        if (job) {
            try {
                await handler(job);
            } catch (e) {
                console.error(`❌ Queue [${this.name}]: Job Failed`, e);
            }
        }
      }

      this.processing = false;
    });
  }
}

// Factory to switch between Memory/Redis easily
export function createQueue<T>(name: string): TaskQueue<T> {
    // In valid Prod, return new RedisQueue(name);
    return new InMemoryQueue<T>(name);
}
