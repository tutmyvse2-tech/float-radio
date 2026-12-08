// One underlying async subscription per key; cleanup before import resolution is safe.
export function createSharedSubscriptions<T>() {
  type Listener = { data: (value: T) => void; error?: (error: unknown) => void };
  type Entry = { listeners: Set<Listener>; stop?: () => void; hasValue: boolean; value?: T };
  const entries = new Map<string, Entry>();
  return function subscribe(key: string, start: (data: (value: T) => void, error: (error: unknown) => void, active: () => boolean) => Promise<() => void>, data: Listener['data'], error?: Listener['error']): () => void {
    let entry = entries.get(key);
    const listener = { data, error };
    if (!entry) {
      entry = { listeners: new Set(), hasValue: false };
      entries.set(key, entry);
      const current = entry;
      // Defer start so the first listener is registered before synchronous callbacks.
      Promise.resolve().then(() => {
        if (entries.get(key) !== current) return () => {};
        return start(value => {
          if (entries.get(key) !== current) return;
          current.hasValue = true; current.value = value;
          for (const item of [...current.listeners]) item.data(value);
        }, err => {
          if (entries.get(key) !== current) return;
          for (const item of [...current.listeners]) item.error?.(err);
        }, () => entries.get(key) === current);
      }).then(stop => {
        if (entries.get(key) !== current) stop(); else current.stop = stop;
      }).catch(err => {
        if (entries.get(key) === current) for (const item of [...current.listeners]) item.error?.(err);
      });
    }
    entry.listeners.add(listener);
    if (entry.hasValue) data(entry.value as T);
    let disposed = false;
    return () => {
      if (disposed) return;
      disposed = true;
      entry!.listeners.delete(listener);
      if (!entry!.listeners.size && entries.get(key) === entry) {
        entries.delete(key);
        entry!.stop?.();
      }
    };
  };
}
