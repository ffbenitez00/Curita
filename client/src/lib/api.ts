export type PingResponse = {
  message: string;
};

export type PingResult = {
  status: number;
  body: PingResponse;
};

export async function ping(): Promise<PingResult> {
  const response = await fetch('/api/ping');
  const body = (await response.json()) as PingResponse;

  if (!response.ok) {
    throw new Error(`La API respondió con ${response.status}`);
  }

  return { status: response.status, body };
}
