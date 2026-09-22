export type PingResponse = {
  message: string;
};

export type PingResult = {
  status: number;
  body: PingResponse;
};

const baseUrl = process.env.EXPO_PUBLIC_API_URL ?? 'http://10.0.2.2:3000';

export async function ping(): Promise<PingResult> {
  const response = await fetch(`${baseUrl}/ping`);
  const body = (await response.json()) as PingResponse;

  if (!response.ok) {
    throw new Error(`La API respondió con ${response.status}`);
  }

  return { status: response.status, body };
}
