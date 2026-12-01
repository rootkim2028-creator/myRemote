import { NextResponse } from 'next/server';

type OpenMeteoResponse = {
  current?: {
    time?: string;
    precipitation?: number;
    rain?: number;
    showers?: number;
    snowfall?: number;
    weather_code?: number;
  };
};

const SNOW_CODES = new Set([71, 73, 75, 77, 85, 86]);
const RAIN_CODES = new Set([51, 53, 55, 56, 57, 61, 63, 65, 66, 67, 80, 81, 82]);

export async function GET() {
  const url = new URL('https://api.open-meteo.com/v1/forecast');
  url.search = new URLSearchParams({
    latitude: '37.5665',
    longitude: '126.9780',
    current: 'precipitation,rain,showers,snowfall,weather_code',
    timezone: 'Asia/Seoul',
  }).toString();

  try {
    const response = await fetch(url, { next: { revalidate: 600 } });
    if (!response.ok) throw new Error(`Open-Meteo returned ${response.status}`);
    const data = (await response.json()) as OpenMeteoResponse;
    const current = data.current;
    if (!current) throw new Error('Weather response has no current conditions');

    const code = current.weather_code ?? 0;
    const snowfall = current.snowfall ?? 0;
    const precipitation = current.precipitation ?? 0;
    const wet = precipitation > 0 || (current.rain ?? 0) > 0 || (current.showers ?? 0) > 0;
    const condition = snowfall > 0 || SNOW_CODES.has(code)
      ? 'snow'
      : wet || RAIN_CODES.has(code)
        ? 'rain'
        : 'none';

    return NextResponse.json({ condition, observedAt: current.time ?? null });
  } catch {
    return NextResponse.json({ condition: 'unknown', observedAt: null }, { status: 503 });
  }
}
