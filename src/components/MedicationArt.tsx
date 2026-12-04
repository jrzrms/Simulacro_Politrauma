import type { ArmarioItem } from '../data/bancoDatos';

interface VisualSpec {
  kind: 'vial' | 'ampoule' | 'bag';
  capColor: string;
  labelBand: string;
  shortCode: string;
  doseTag: string;
}

const VISUAL_MAP: Record<string, VisualSpec> = {
  ccp500: { kind: 'vial', capColor: '#0E7490', labelBand: '#CFFAFE', shortCode: 'CCP', doseTag: '500 UI' },
  ccp1000: { kind: 'vial', capColor: '#155E75', labelBand: '#A5F3FC', shortCode: 'CCP', doseTag: '1.000 UI' },
  fib1: { kind: 'vial', capColor: '#1D4ED8', labelBand: '#DBEAFE', shortCode: 'FIB', doseTag: '1 g' },
  txa: { kind: 'ampoule', capColor: '#0F766E', labelBand: '#CCFBF1', shortCode: 'TXA', doseTag: '500 mg' },
  ida: { kind: 'vial', capColor: '#7C3AED', labelBand: '#EDE9FE', shortCode: 'IDA', doseTag: '2,5 g' },
  prot: { kind: 'vial', capColor: '#B45309', labelBand: '#FEF3C7', shortCode: 'PROT', doseTag: '50 mg' },
  ddavp: { kind: 'ampoule', capColor: '#0369A1', labelBand: '#E0F2FE', shortCode: 'DDAVP', doseTag: '4 µg' },
  cacl: { kind: 'ampoule', capColor: '#BE123C', labelBand: '#FFE4E6', shortCode: 'CaCl₂', doseTag: '10 %' },
  cagluc: { kind: 'ampoule', capColor: '#9F1239', labelBand: '#FCE7F3', shortCode: 'CaGluc', doseTag: '10 %' },
  plasmalyte: { kind: 'bag', capColor: '#2EA1B1', labelBand: '#E0F4F7', shortCode: 'PLASMA', doseTag: '500 mL' },
  ssf: { kind: 'bag', capColor: '#475569', labelBand: '#E2E8F0', shortCode: 'SSF 0,9', doseTag: '500 mL' },
  ringer: { kind: 'bag', capColor: '#64748B', labelBand: '#F1F5F9', shortCode: 'RINGER', doseTag: '500 mL' },
  nora: { kind: 'ampoule', capColor: '#9A3412', labelBand: '#FFEDD5', shortCode: 'NORA', doseTag: '1 mg/mL' },
  dobu: { kind: 'vial', capColor: '#854D0E', labelBand: '#FEF9C3', shortCode: 'DOBU', doseTag: '250 mg' },
};

export function MedicationArt({ item, size = 'md' }: { item: ArmarioItem; size?: 'sm' | 'md' }) {
  const spec = VISUAL_MAP[item.id] ?? {
    kind: 'vial',
    capColor: '#2EA1B1',
    labelBand: '#E0F4F7',
    shortCode: item.grupo.toUpperCase(),
    doseTag: `${item.cantidad}`,
  };

  const dims = size === 'sm' ? 'w-11 h-12' : 'w-14 h-16';

  if (spec.kind === 'bag') {
    return (
      <svg viewBox="0 0 64 72" className={`${dims} shrink-0`} aria-hidden="true">
        {/* Hanging eyelet */}
        <rect x="26" y="3" width="12" height="6" rx="3" fill="#CBD5E1" stroke="#64748B" strokeWidth="1.2" />
        {/* IV Bag body */}
        <rect x="11" y="9" width="42" height="49" rx="7" fill="#FFFFFF" stroke="#94A3B8" strokeWidth="1.6" />
        {/* Fluid meniscus */}
        <path d="M12.5 23 C22 21, 42 25, 51.5 23 L51.5 52 C51.5 54.8 49.5 56.5 47 56.5 L17 56.5 C14.5 56.5 12.5 54.8 12.5 52 Z" fill={spec.labelBand} opacity="0.72" />
        {/* Clinical label strip */}
        <rect x="15" y="25" width="34" height="22" rx="2.5" fill="#FFFFFF" stroke="#CBD5E1" strokeWidth="1" />
        <rect x="15" y="25" width="34" height="5" rx="1.5" fill={spec.capColor} />
        <text x="32" y="37" textAnchor="middle" fontSize="6.5" fontWeight="700" fill="#10292F" fontFamily="Montserrat, sans-serif">
          {spec.shortCode}
        </text>
        <text x="32" y="44.5" textAnchor="middle" fontSize="5.8" fontWeight="600" fill="#4A6168" fontFamily="IBM Plex Mono, monospace">
          {spec.doseTag}
        </text>
        {/* Bottom twin ports */}
        <rect x="23" y="58" width="6" height="9" rx="1.5" fill="#E2E8F0" stroke="#64748B" strokeWidth="1.2" />
        <rect x="35" y="58" width="6" height="9" rx="1.5" fill={spec.capColor} opacity="0.85" />
      </svg>
    );
  }

  if (spec.kind === 'ampoule') {
    return (
      <svg viewBox="0 0 64 72" className={`${dims} shrink-0`} aria-hidden="true">
        {/* Glass tip */}
        <path
          d="M28 6 L36 6 L34 19 L43 27 L43 62 C43 64.5 41 66 38.5 66 L25.5 66 C23 66 21 64.5 21 62 L21 27 L30 19 Z"
          fill="#FFFFFF"
          stroke="#94A3B8"
          strokeWidth="1.6"
        />
        {/* Break ring */}
        <line x1="29" y1="18.5" x2="35" y2="18.5" stroke={spec.capColor} strokeWidth="2.4" strokeLinecap="round" />
        {/* Liquid fill */}
        <rect x="22.2" y="34" width="19.6" height="30.5" rx="2" fill={spec.labelBand} opacity="0.75" />
        {/* Label */}
        <rect x="22" y="36" width="20" height="22" rx="1.5" fill="#FFFFFF" stroke="#CBD5E1" strokeWidth="0.9" />
        <rect x="22" y="36" width="20" height="4.5" fill={spec.capColor} />
        <text x="32" y="47" textAnchor="middle" fontSize="5.6" fontWeight="700" fill="#10292F" fontFamily="Montserrat, sans-serif">
          {spec.shortCode}
        </text>
        <text x="32" y="54.5" textAnchor="middle" fontSize="5.2" fontWeight="600" fill="#4A6168" fontFamily="IBM Plex Mono, monospace">
          {spec.doseTag}
        </text>
      </svg>
    );
  }

  // Standard glass vial with flip-off cap
  return (
    <svg viewBox="0 0 64 72" className={`${dims} shrink-0`} aria-hidden="true">
      {/* Flip-off cap */}
      <rect x="21" y="6" width="22" height="7" rx="2" fill={spec.capColor} />
      {/* Aluminum crimp collar */}
      <rect x="23" y="13" width="18" height="5" rx="1" fill="#CBD5E1" stroke="#64748B" strokeWidth="1" />
      {/* Vial neck & glass body */}
      <path
        d="M25 18 L39 18 L39 22 L46 27 L46 61 C46 64 43.8 66 41 66 L23 66 C20.2 66 18 64 18 61 L18 27 L25 22 Z"
        fill="#FFFFFF"
        stroke="#94A3B8"
        strokeWidth="1.6"
      />
      {/* Lyophilized powder / solution tint */}
      <rect x="19.5" y="47" width="25" height="17.5" rx="2" fill={spec.labelBand} opacity="0.8" />
      {/* Wrap-around clinical label */}
      <rect x="19.2" y="31" width="25.6" height="26" rx="1.5" fill="#FFFFFF" stroke="#CBD5E1" strokeWidth="1" />
      <rect x="19.2" y="31" width="25.6" height="5" fill={spec.capColor} />
      <text x="32" y="44" textAnchor="middle" fontSize="7" fontWeight="700" fill="#10292F" fontFamily="Montserrat, sans-serif">
        {spec.shortCode}
      </text>
      <text x="32" y="52.5" textAnchor="middle" fontSize="5.5" fontWeight="600" fill="#4A6168" fontFamily="IBM Plex Mono, monospace">
        {spec.doseTag}
      </text>
    </svg>
  );
}
