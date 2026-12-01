'use client';

import { useEffect, useMemo, useState, type CSSProperties } from 'react';
import { useWeatherEffectsState } from '@/lib/effects';

type WeatherCondition = 'snow' | 'rain' | 'none' | 'unknown';

export default function WeatherEffectsLayer() {
  const { enabled, demoSnow } = useWeatherEffectsState();
  const [condition, setCondition] = useState<WeatherCondition>('unknown');

  useEffect(() => {
    if (!enabled || demoSnow) return;
    let active = true;
    const refresh = async () => {
      try {
        const response = await fetch('/api/weather', { cache: 'no-store' });
        if (!response.ok) throw new Error('Weather unavailable');
        const result = (await response.json()) as { condition: WeatherCondition };
        if (active) setCondition(result.condition);
      } catch {
        if (active) setCondition('unknown');
      }
    };

    void refresh();
    const timer = window.setInterval(refresh, 10 * 60 * 1000);
    return () => {
      active = false;
      window.clearInterval(timer);
    };
  }, [enabled, demoSnow]);

  const type = !enabled ? 'none' : demoSnow ? 'snow' : condition;
  const particles = useMemo(() => Array.from({ length: type === 'snow' ? 38 : 64 }, (_, index) => {
    const left = (index * 47 + 13) % 100;
    const delay = -((index * 7) % 19);
    const duration = (type === 'snow' ? 8 : 1.2) + ((index * 13) % (type === 'snow' ? 90 : 20)) / 10;
    const drift = ((index * 31) % 90) - 45;
    const size = type === 'snow' ? 3 + ((index * 11) % 5) : 1 + ((index * 7) % 2);
    return { left, delay, duration, drift, size, opacity: 0.35 + ((index * 17) % 60) / 100 };
  }), [type]);

  if (type !== 'snow' && type !== 'rain') return null;

  return (
    <div className={`weather-effects ${type}`} aria-hidden="true">
      {particles.map((particle, index) => (
        <i
          key={`${type}-${index}`}
          style={{
            left: `${particle.left}%`,
            animationDelay: `${particle.delay}s`,
            animationDuration: `${particle.duration}s`,
            opacity: particle.opacity,
            width: `${particle.size}px`,
            height: type === 'snow' ? `${particle.size}px` : `${particle.size * 9}px`,
            '--drift': `${particle.drift}px`,
          } as CSSProperties}
        />
      ))}
    </div>
  );
}
