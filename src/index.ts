export class RateLimiter {
  private requests = new Map<string, number[]>();
  constructor(private limit: number, private window: number) {}
  check(key: string): boolean {
    const now = Date.now();
    const times = (this.requests.get(key) || []).filter(t => now - t < this.window);
    if (times.length >= this.limit) return false;
    times.push(now);
    this.requests.set(key, times);
    return true;
  }
}
export default RateLimiter;
