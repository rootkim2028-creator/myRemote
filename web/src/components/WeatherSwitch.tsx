'use client';

import { cycleWeatherMode, useWeatherEffectsState } from '@/lib/effects';

/** 끔·실제 날씨·발표용 눈을 한 스위치에서 순환 */
export default function WeatherSwitch({ onChange }: { onChange: (mode: 'off' | 'auto' | 'demo') => void }) {
  const { mode } = useWeatherEffectsState();
  const labels = { off: 'OFF', auto: 'AUTO', demo: '눈 시연' } as const;
  const icons = { off: '☁️', auto: '🌧️', demo: '❄️' } as const;
  return (
    <div className="weather-controls">
      <button type="button" className={`weather-switch mode-${mode}`} aria-label={`날씨 효과 ${labels[mode]}. 눌러서 모드 변경`}
        aria-pressed={mode !== 'off'} title="날씨 효과 모드 변경 (끔 → 실제 날씨 → 발표용 눈)"
        onClick={() => onChange(cycleWeatherMode())}>
        <b aria-hidden="true">{labels[mode]}</b>
        <i aria-hidden="true">{icons[mode]}</i>
      </button>
    </div>
  );
}
