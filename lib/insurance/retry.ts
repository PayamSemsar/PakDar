export type RetryOptions = {
  timeoutMs?: number;
  retries?: number;
  backoffMs?: number;
};

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

export async function fetchWithRetry(
  input: string,
  init: RequestInit,
  options: RetryOptions = {}
): Promise<Response> {
  const timeoutMs = options.timeoutMs ?? 10000;
  const retries = options.retries ?? 2;
  const backoffMs = options.backoffMs ?? 400;

  let lastError: unknown;
  for (let attempt = 0; attempt <= retries; attempt += 1) {
    try {
      const response = await fetch(input, {
        ...init,
        signal: AbortSignal.timeout(timeoutMs),
        cache: "no-store",
      });
      if (response.status === 429 || response.status >= 500) {
        if (attempt < retries) {
          await sleep(backoffMs * (attempt + 1));
          continue;
        }
      }
      return response;
    } catch (error) {
      lastError = error;
      if (attempt < retries) {
        await sleep(backoffMs * (attempt + 1));
      }
    }
  }
  throw lastError instanceof Error ? lastError : new Error("ارتباط با سرویس بیمه برقرار نشد.");
}