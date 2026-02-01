import { createQueue } from '../../src/queue';

interface MockJob {
    id: number;
}

describe('Larky Reliability Layer (Queue)', () => {
    test('Queue: FIFO Processing', (done) => {
        const queue = createQueue<MockJob>('test-queue');
        const results: number[] = [];

        queue.process(async (job) => {
            results.push(job.id);
            if (results.length === 3) {
                expect(results).toEqual([1, 2, 3]);
                done();
            }
        });

        queue.add({ id: 1 });
        queue.add({ id: 2 });
        queue.add({ id: 3 });
    });
});
