export function exclusive<T>(name: string, work: () => Promise<T>): Promise<T> {
    return navigator.locks.request(name, work) as Promise<T>;
}
