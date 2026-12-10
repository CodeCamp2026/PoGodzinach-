import courtUrl from '../assets/facility/court.svg';
import gymUrl from '../assets/facility/gym.svg';
import multiUrl from '../assets/facility/multi.svg';
import pitchUrl from '../assets/facility/pitch.svg';
import poolUrl from '../assets/facility/pool.svg';
import type { FacilityType } from '../types';

// Ikony typów obiektów — te same co w aplikacji mobilnej (mobile/design/icons, FacilityIcon).
export const FACILITY_ICON_URL: Record<FacilityType, string> = {
  PITCH: pitchUrl,
  POOL: poolUrl,
  GYM: gymUrl,
  COURT: courtUrl,
  OTHER: multiUrl,
};

/** Sama ikona (dekoracyjna — nazwa typu stoi obok w tekście). */
export function FacilityIcon({ type, size = 22 }: { type: FacilityType; size?: number }) {
  return <img className="facility-icon" src={FACILITY_ICON_URL[type]} width={size} height={size} alt="" />;
}

/** Kafelek jak w aplikacji mobilnej: jasnozielone tło, zaokrąglone rogi, ikona w środku. */
export function FacilityIconTile({ type, size = 36 }: { type: FacilityType; size?: number }) {
  return (
    <span className="facility-tile" style={{ width: size, height: size }}>
      <FacilityIcon type={type} size={Math.round(size * 0.68)} />
    </span>
  );
}
