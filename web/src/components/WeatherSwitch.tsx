'use client';

import { setWeatherEffects, useWeatherEffects } from '@/lib/effects';

/** 날씨(비·눈) 효과 켜기/끄기 */
export default function WeatherSwitch({ onChange }: { onChange: (on: boolean) => void }) {
  const on = useWeatherEffects();
  return (
    <button type="button" className="weather-switch" role="switch" aria-checked={on} aria-label="날씨 효과"
      onClick={() => { setWeatherEffects(!on); onChange(!on); }}>
      <b aria-hidden="true">{on ? 'ON' : 'OFF'}</b>
      <i aria-hidden="true">🌧️</i>
    </button>
  );
}
