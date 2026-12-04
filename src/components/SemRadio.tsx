import { useEffect, useRef } from 'react';

interface SemRadioProps {
  isPlaying: boolean;
  isLoading: boolean;
  analyser: AnalyserNode | null;
  replaysRemaining: number;
}

export function SemRadio({ isPlaying, isLoading, analyser, replaysRemaining }: SemRadioProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const prefersReducedMotion =
      typeof window !== 'undefined' &&
      window.matchMedia &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    let rafId = 0;
    const freqData = analyser ? new Uint8Array(analyser.frequencyBinCount) : null;
    const barCount = 36;

    const drawFrame = (timestamp: number) => {
      const w = canvas.width;
      const h = canvas.height;
      ctx.clearRect(0, 0, w, h);

      // Subtle baseline
      ctx.strokeStyle = 'rgba(46, 161, 177, 0.25)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(0, h / 2);
      ctx.lineTo(w, h / 2);
      ctx.stroke();

      const gap = 4;
      const barWidth = Math.max(3, (w - gap * (barCount - 1)) / barCount);

      if (analyser && freqData && isPlaying) {
        analyser.getByteFrequencyData(freqData);
      }

      for (let i = 0; i < barCount; i++) {
        let level = 0.08;
        if (isPlaying) {
          if (prefersReducedMotion) {
            level = 0.35 + 0.18 * Math.sin(i * 0.6);
          } else if (analyser && freqData) {
            const bin = Math.min(freqData.length - 1, Math.floor((i / barCount) * (freqData.length * 0.75)));
            level = Math.max(0.12, freqData[bin] / 255);
          } else {
            // Synthetic cadence when browser speechSynthesis is speaking
            const t = timestamp / 120;
            const envelope = 0.5 + 0.5 * Math.sin((i / barCount) * Math.PI);
            level =
              0.15 +
              envelope *
                (0.45 + 0.25 * Math.sin(t + i * 0.55) + 0.2 * Math.cos(t * 1.7 - i * 0.3));
          }
        } else if (isLoading && !prefersReducedMotion) {
          const t = timestamp / 260;
          level = 0.14 + 0.16 * Math.abs(Math.sin(t + i * 0.25));
        }

        const barHeight = Math.max(4, level * (h - 14));
        const x = i * (barWidth + gap);
        const y = (h - barHeight) / 2;

        ctx.fillStyle = isPlaying ? '#2EA1B1' : '#8BA4AC';
        ctx.beginPath();
        ctx.roundRect(x, y, barWidth, barHeight, 2);
        ctx.fill();
      }

      if ((isPlaying || isLoading) && !prefersReducedMotion) {
        rafId = window.requestAnimationFrame(drawFrame);
      }
    };

    drawFrame(performance.now());
    return () => {
      if (rafId) window.cancelAnimationFrame(rafId);
    };
  }, [isPlaying, isLoading, analyser]);

  return (
    <div className="flex flex-col items-center gap-5 w-full">
      {/* Drawn SEM Radio Transceiver Unit */}
      <div className="relative w-full max-w-[440px]">
        <svg
          viewBox="0 0 440 218"
          className="w-full h-auto drop-shadow-sm"
          role="img"
          aria-label={isPlaying ? 'Emisora de radio del SEM transmitiendo prealerta' : 'Emisora de radio del SEM en espera'}
        >
          {/* Antenna base */}
          <rect x="378" y="2" width="14" height="24" rx="4" fill="#1E3A42" />
          <rect x="382" y="22" width="6" height="8" fill="#4A6168" />

          {/* Main radio chassis */}
          <rect x="8" y="26" width="424" height="184" rx="16" fill="#10292F" stroke="#24424A" strokeWidth="2.5" />
          <rect x="18" y="36" width="404" height="164" rx="11" fill="#16353D" stroke="#264A54" strokeWidth="1.5" />

          {/* Left Speaker Grille */}
          <rect x="32" y="54" width="152" height="128" rx="8" fill="#0D2127" stroke="#264A54" strokeWidth="1.5" />
          {Array.from({ length: 7 }).map((_, row) => (
            <rect
              key={row}
              x="46"
              y={68 + row * 15}
              width="124"
              height="6"
              rx="3"
              fill={isPlaying ? '#214A54' : '#183740'}
            />
          ))}

          {/* Right Control Deck & LCD */}
          <rect x="200" y="54" width="208" height="72" rx="6" fill="#0B1B20" stroke="#2EA1B1" strokeOpacity="0.45" strokeWidth="1.5" />
          {/* LCD screen contents */}
          <text x="212" y="75" fontSize="10.5" fontWeight="700" fill="#7CD5E2" fontFamily="IBM Plex Mono, monospace">
            SEM · CANAL 04 URGENCIAS
          </text>
          <text x="212" y="95" fontSize="12.5" fontWeight="700" fill="#FFFFFF" fontFamily="IBM Plex Mono, monospace">
            {isLoading ? 'CONECTANDO...' : isPlaying ? 'RX · PREALERTA ACTIVA' : 'ESPERA · 164.425 MHz'}
          </text>
          <text x="212" y="113" fontSize="9.2" fontWeight="500" fill="#8FB0B8" fontFamily="IBM Plex Mono, monospace">
            {`BOX CERO SANT PAU · REP.: ${replaysRemaining}`}
          </text>

          {/* Status LED (blinks when speaking) */}
          <g>
            <circle cx="214" cy="154" r="10.5" fill="#0B1B20" stroke="#2D525C" strokeWidth="1.5" />
            <circle
              cx="214"
              cy="154"
              r="6"
              fill={isPlaying ? '#EF4444' : isLoading ? '#F59E0B' : '#2EA1B1'}
              className={isPlaying ? 'animate-radio-led' : ''}
            />
            <text x="232" y="151" fontSize="9.5" fontWeight="700" fill="#D3E2E5" fontFamily="Montserrat, sans-serif">
              {isPlaying ? 'RX EN CURSO' : isLoading ? 'CONECTANDO' : 'LISTA'}
            </text>
            <text x="232" y="164" fontSize="8.5" fontWeight="500" fill="#8FB0B8" fontFamily="Montserrat, sans-serif">
              {isPlaying ? 'Audio en directo' : 'Emisora lista'}
            </text>
          </g>

          {/* Rotary Knobs */}
          <g>
            <circle cx="352" cy="154" r="13.5" fill="#0D2127" stroke="#3B626D" strokeWidth="2" />
            <line x1="352" y1="154" x2="359" y2="146" stroke="#2EA1B1" strokeWidth="2.5" strokeLinecap="round" />
            <text x="352" y="180" textAnchor="middle" fontSize="8.5" fontWeight="600" fill="#8FB0B8" fontFamily="Montserrat, sans-serif">
              VOL
            </text>
          </g>
          <g>
            <circle cx="390" cy="154" r="13.5" fill="#0D2127" stroke="#3B626D" strokeWidth="2" />
            <line x1="390" y1="154" x2="383" y2="145" stroke="#D3E2E5" strokeWidth="2.5" strokeLinecap="round" />
            <text x="390" y="180" textAnchor="middle" fontSize="8.5" fontWeight="600" fill="#8FB0B8" fontFamily="Montserrat, sans-serif">
              SQL
            </text>
          </g>
        </svg>
      </div>

      {/* Animated Audio Waveform */}
      <div className="w-full max-w-[440px] rounded-xl bg-white border border-[#D3E2E5] px-4 py-3">
        <div className="flex items-center justify-between text-xs text-[#4A6168] mb-2">
          <span className="font-semibold text-[#10292F]">Onda de transmisión</span>
          <span className="font-mono-tabular">
            {isLoading ? 'Generando voz…' : isPlaying ? 'Transmitiendo audio' : 'Silencio en canal'}
          </span>
        </div>
        <canvas
          ref={canvasRef}
          width={408}
          height={54}
          className="w-full h-[54px] block"
          aria-hidden="true"
        />
      </div>
    </div>
  );
}
