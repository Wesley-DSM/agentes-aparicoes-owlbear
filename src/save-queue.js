/**
 * Executes asynchronous persistence operations in submission order.
 * A failed operation does not poison the queue: later saves still run.
 */
export function createSerializedQueue() {
  let tail = Promise.resolve();
  return function enqueue(operation) {
    if (typeof operation !== 'function') {
      return Promise.reject(new TypeError('A operação de salvamento precisa ser uma função.'));
    }
    const task = tail.catch(() => {}).then(operation);
    tail = task;
    return task;
  };
}
