import { useMemo, useState, type CSSProperties } from 'react';
import * as api from '../../api/endpoints';
import { ErrorBox } from '../../components/Layout';
import { formatDate, isoWeekday, todayInWarsaw, WEEKDAY_SHORT } from '../../lib/time';
import {
  bucketFor,
  bucketKeys,
  MONTH_SHORT,
  periodLabel,
  periodOf,
  shiftPeriod,
  statsRange,
  utilization,
  type Period,
  type PeriodKind,
} from '../../lib/usageStats';
import { useLoad } from '../../lib/useLoad';
import type { ReservationType, School, UsageBucket, UsageStats } from '../../types';

// Pulpit (strona startowa panelu): wykorzystanie udostępnionych godzin w miesiącu/roku,
// najważniejsze liczby, rzeczy wymagające uwagi i krótka ściąga dla danej roli.
// MOSiR widzi wszystkie placówki, dyrektor tylko swoją (backend ogranicza zakres — /schools/{id}/stats).

export type DashboardScope = { kind: 'mosir' } | { kind: 'school'; schoolId: string };
export interface QuickAction {
  label: string;
  onClick: () => void;
}

// Kolory z motywu aplikacji mobilnej (zielony MOSiR + iconArt); paleta sprawdzona walidatorem (CVD OK, podpisy i tabela obok).
const TYPE_META: Record<ReservationType, { label: string; color: string }> = {
  INDIVIDUAL: { label: 'Indywidualne', color: '#8dc63f' },
  GROUP: { label: 'Grupowe', color: '#4fb3e8' },
  COMPANY: { label: 'Firmowe', color: '#f7941d' },
};

const numberFormat = new Intl.NumberFormat('pl-PL');
const formatPercent = (value: number | null) => (value === null ? '—' : `${Math.round(value * 100)}%`);
function formatHours(minutes: number) {
  const hours = minutes / 60;
  return `${new Intl.NumberFormat('pl-PL', { maximumFractionDigits: hours < 10 ? 1 : 0 }).format(hours)} h`;
}

export function DashboardSection({ scope, actions }: { scope: DashboardScope; actions: QuickAction[] }) {
  const today = todayInWarsaw();
  const [period, setPeriod] = useState<Period>(() => periodOf(today, 'month'));
  const range = statsRange(period, today);
  const previous = shiftPeriod(period, -1);
  const previousRange = statsRange(previous, today);
  const schoolId = scope.kind === 'school' ? scope.schoolId : null;

  const load = useLoad(async () => {
    const fetchStats = (r: { from: string; to: string }) => {
      const query = { from: r.from, to: r.to, bucket: bucketFor(period.kind) };
      return schoolId ? api.getSchoolStats(schoolId, query) : api.getAdminStats(query);
    };
    const [current, prev] = await Promise.all([
      range ? fetchStats(range) : null,
      previousRange ? fetchStats(previousRange) : null,
    ]);
    return { current, prev };
  }, [schoolId, period.kind, period.year, period.month]);

  // Dla MOSiR: placówki bez współrzędnych lub obiektów (statystyki ich nie pokazują).
  const schoolsLoad = useLoad(() => (schoolId ? Promise.resolve([]) : api.listSchools()), [schoolId]);

  const stats = load.data?.current ?? null;
  const prevStats = load.data?.prev ?? null;

  function changeKind(kind: PeriodKind) {
    if (kind === period.kind) return;
    const current = periodOf(today, 'month');
    setPeriod({ kind, year: period.year, month: period.year === current.year ? current.month : 12 });
  }

  const next = shiftPeriod(period, 1);
  const canGoNext = statsRange(next, today) !== null;
  const scopeName = schoolId ? (stats?.facilities[0]?.schoolName ?? 'Twoja placówka') : 'Wszystkie placówki';
  const activeFacilities = stats?.facilities.filter((f) => f.isActive).length ?? 0;

  return (
    <section className="dash">
      <div className="dash-header">
        <div>
          <h2>Pulpit</h2>
          <p className="muted">
            {scopeName}
            {stats && ` · ${activeFacilities} ${activeFacilities === 1 ? 'aktywny obiekt' : 'aktywne obiekty'}`}
            {range?.partial && ` · stan na ${formatDate(range.to)}`}
          </p>
        </div>
        <div className="dash-period">
          <div className="segmented" role="group" aria-label="Zakres">
            <button type="button" className={period.kind === 'month' ? 'is-active' : ''} onClick={() => changeKind('month')}>
              Miesiąc
            </button>
            <button type="button" className={period.kind === 'year' ? 'is-active' : ''} onClick={() => changeKind('year')}>
              Rok
            </button>
          </div>
          <button type="button" className="btn-icon" aria-label="Poprzedni okres" onClick={() => setPeriod(previous)}>
            ‹
          </button>
          <strong className="dash-period-label">{periodLabel(period)}</strong>
          <button type="button" className="btn-icon" aria-label="Następny okres" onClick={() => setPeriod(next)} disabled={!canGoNext}>
            ›
          </button>
        </div>
      </div>

      <ErrorBox message={load.error ?? schoolsLoad.error} />
      {load.loading && !stats && <p className="muted">Ładowanie statystyk…</p>}

      {stats && (
        <div className={load.loading ? 'dash-body is-loading' : 'dash-body'}>
          <div className="dash-top">
            <HeroCard stats={stats} prevStats={prevStats} prevLabel={periodLabel(previous)} />
            <div className="dash-tiles">
              <StatTile label="Udostępnione godziny" value={formatHours(stats.totals.availableMinutes)} />
              <StatTile label="Zarezerwowane godziny" value={formatHours(stats.totals.reservedMinutes)} />
              <StatTile label="Rezerwacje" value={numberFormat.format(stats.totals.reservations)} />
              <StatTile label="Uczestnicy" value={numberFormat.format(stats.totals.participants)} />
              <StatTile label="Anulowane" value={numberFormat.format(stats.totals.cancelled)} />
              <StatTile
                label="Śr. osób na rezerwację"
                value={stats.totals.reservations ? numberFormat.format(Math.round((stats.totals.participants / stats.totals.reservations) * 10) / 10) : '—'}
              />
            </div>
          </div>

          <div className="card">
            <h3>Wykorzystanie {period.kind === 'month' ? 'w kolejnych dniach' : 'w kolejnych miesiącach'}</h3>
            <p className="muted small dash-card-sub">Zarezerwowane godziny jako procent godzin udostępnionych danego {period.kind === 'month' ? 'dnia' : 'miesiąca'}.</p>
            <UsageChart period={period} stats={stats} today={today} />
          </div>

          <div className="dash-columns">
            <div className="dash-column">
              {!schoolId && (
                <UsageListCard
                  title="Placówki"
                  rows={groupBySchool(stats)}
                  empty="Brak placówek z obiektami."
                />
              )}
              <UsageListCard
                title="Obiekty sportowe"
                rows={stats.facilities.map((f) => ({
                  id: f.facilityId,
                  title: f.facilityName,
                  subtitle: [schoolId ? null : f.schoolName, f.isActive ? null : 'nieaktywny'].filter(Boolean).join(' · '),
                  available: f.availableMinutes,
                  reserved: f.reservedMinutes,
                }))}
                empty="Brak obiektów — dodaj pierwszy obiekt sportowy."
              />
              {/* Szkoła ma mało obiektów, więc ściąga wyrównuje wysokość kolumn. */}
              {schoolId && <GuideCard isMosir={false} actions={actions} />}
            </div>
            <div className="dash-column">
              <TypeBreakdownCard stats={stats} />
              <AttentionCard stats={stats} schools={schoolsLoad.data ?? []} isMosir={!schoolId} />
              {!schoolId && <GuideCard isMosir actions={actions} />}
            </div>
          </div>
        </div>
      )}
    </section>
  );
}

// --- liczba główna ---

function HeroCard({ stats, prevStats, prevLabel }: { stats: UsageStats; prevStats: UsageStats | null; prevLabel: string }) {
  const value = utilization(stats.totals.reservedMinutes, stats.totals.availableMinutes);
  const prev = prevStats ? utilization(prevStats.totals.reservedMinutes, prevStats.totals.availableMinutes) : null;
  const delta = value !== null && prev !== null ? Math.round(value * 100) - Math.round(prev * 100) : null;

  return (
    <div className="card dash-hero">
      <span className="dash-label">Wykorzystanie udostępnionych godzin</span>
      <span className="dash-hero-value">{formatPercent(value)}</span>
      {delta !== null && (
        <span className={delta > 0 ? 'dash-delta is-up' : delta < 0 ? 'dash-delta is-down' : 'dash-delta'}>
          {delta > 0 ? '▲' : delta < 0 ? '▼' : '='} {delta === 0 ? 'bez zmian' : `${Math.abs(delta)} pp`}
          <span className="muted"> wobec: {prevLabel.toLowerCase()}</span>
        </span>
      )}
      <div
        className="meter meter-lg"
        role="meter"
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={value === null ? 0 : Math.round(value * 100)}
        aria-label="Wykorzystanie"
      >
        <span style={{ width: `${(value ?? 0) * 100}%` }} />
      </div>
      <span className="muted small">
        {value === null
          ? 'W tym okresie nie udostępniono żadnych godzin.'
          : `${formatHours(stats.totals.reservedMinutes)} zarezerwowanych z ${formatHours(stats.totals.availableMinutes)} udostępnionych`}
      </span>
    </div>
  );
}

function StatTile({ label, value }: { label: string; value: string }) {
  return (
    <div className="card dash-tile">
      <span className="dash-label">{label}</span>
      <span className="dash-tile-value">{value}</span>
    </div>
  );
}

// --- wykres słupkowy ---

function bucketLabel(key: string, kind: PeriodKind, long = false) {
  if (kind === 'year') return long ? periodLabel({ kind: 'month', year: Number(key.slice(0, 4)), month: Number(key.slice(5)) }) : MONTH_SHORT[Number(key.slice(5)) - 1];
  return long ? `${WEEKDAY_SHORT[isoWeekday(key)]}, ${formatDate(key)}` : String(Number(key.slice(8)));
}

const Y_TICKS = [100, 75, 50, 25, 0];

function UsageChart({ period, stats, today }: { period: Period; stats: UsageStats; today: string }) {
  const [hovered, setHovered] = useState<number | null>(null);
  const keys = bucketKeys(period);
  const byKey = new Map(stats.buckets.map((b) => [b.key, b]));
  const todayKey = period.kind === 'year' ? today.slice(0, 7) : today;
  const showLabel = (i: number) => period.kind === 'year' || i === 0 || (i + 1) % 5 === 0;

  const hoveredKey = hovered !== null ? keys[hovered] : null;
  const hoveredBucket = hoveredKey ? byKey.get(hoveredKey) : undefined;

  return (
    <div className="chart">
      <div className="chart-plot">
        <div className="chart-y" aria-hidden="true">
          {Y_TICKS.map((t) => (
            <span key={t} style={{ bottom: `${t}%` }}>{t}%</span>
          ))}
        </div>
        <div className="chart-area" onMouseLeave={() => setHovered(null)}>
          {Y_TICKS.map((t) => (
            <i key={t} className={t === 0 ? 'chart-grid chart-baseline' : 'chart-grid'} style={{ bottom: `${t}%` }} />
          ))}
          <div className="chart-columns" style={{ gridTemplateColumns: `repeat(${keys.length}, 1fr)` }}>
            {keys.map((key, i) => {
              const b = byKey.get(key);
              const value = b ? utilization(b.reservedMinutes, b.availableMinutes) : null;
              return (
                <div
                  key={key}
                  className={`chart-slot${hovered === i ? ' is-hovered' : ''}${key > todayKey ? ' is-future' : ''}`}
                  onMouseEnter={() => setHovered(i)}
                  onFocus={() => setHovered(i)}
                  onBlur={() => setHovered(null)}
                  tabIndex={0}
                  aria-label={`${bucketLabel(key, period.kind, true)}: ${describeBucket(b, key > todayKey)}`}
                >
                  {value !== null && <span className="chart-bar" style={{ height: `${Math.max(value * 100, 1)}%` }} />}
                </div>
              );
            })}
          </div>
          {hovered !== null && hoveredKey && (
            <div
              className="chart-tooltip"
              style={{ left: `${((hovered + 0.5) / keys.length) * 100}%` }}
              data-edge={hovered < keys.length * 0.15 ? 'start' : hovered > keys.length * 0.85 ? 'end' : undefined}
            >
              <strong>{bucketLabel(hoveredKey, period.kind, true)}</strong>
              {hoveredBucket && hoveredBucket.availableMinutes > 0 ? (
                <>
                  <span className="chart-tooltip-value">{formatPercent(utilization(hoveredBucket.reservedMinutes, hoveredBucket.availableMinutes))}</span>
                  <span>
                    {formatHours(hoveredBucket.reservedMinutes)} z {formatHours(hoveredBucket.availableMinutes)}
                  </span>
                </>
              ) : (
                <span className="muted">{describeBucket(hoveredBucket, hoveredKey > todayKey)}</span>
              )}
            </div>
          )}
        </div>
      </div>
      <div className="chart-x" style={{ gridTemplateColumns: `repeat(${keys.length}, 1fr)` }} aria-hidden="true">
        {keys.map((key, i) => (
          <span key={key} className={key === todayKey ? 'is-today' : ''}>{showLabel(i) || key === todayKey ? bucketLabel(key, period.kind) : ''}</span>
        ))}
      </div>

      <details className="chart-table">
        <summary>Pokaż dane w tabeli</summary>
        <table className="compact">
          <thead>
            <tr>
              <th>{period.kind === 'month' ? 'Dzień' : 'Miesiąc'}</th>
              <th>Udostępnione</th>
              <th>Zarezerwowane</th>
              <th>Wykorzystanie</th>
            </tr>
          </thead>
          <tbody>
            {keys.filter((k) => k <= todayKey).map((key) => {
              const b = byKey.get(key);
              return (
                <tr key={key}>
                  <td>{bucketLabel(key, period.kind, true)}</td>
                  <td className="num">{formatHours(b?.availableMinutes ?? 0)}</td>
                  <td className="num">{formatHours(b?.reservedMinutes ?? 0)}</td>
                  <td className="num">{formatPercent(b ? utilization(b.reservedMinutes, b.availableMinutes) : null)}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </details>
    </div>
  );
}

function describeBucket(b: UsageBucket | undefined, future: boolean) {
  if (future) return 'jeszcze nie minął';
  if (!b || b.availableMinutes === 0) return 'brak udostępnionych godzin';
  return `${formatPercent(utilization(b.reservedMinutes, b.availableMinutes))} — ${formatHours(b.reservedMinutes)} z ${formatHours(b.availableMinutes)}`;
}

// --- listy wykorzystania ---

interface UsageRow {
  id: string;
  title: string;
  subtitle: string;
  available: number;
  reserved: number;
}

function groupBySchool(stats: UsageStats): UsageRow[] {
  const rows = new Map<string, UsageRow & { count: number }>();
  for (const f of stats.facilities) {
    const row = rows.get(f.schoolId) ?? { id: f.schoolId, title: f.schoolName, subtitle: '', available: 0, reserved: 0, count: 0 };
    row.available += f.availableMinutes;
    row.reserved += f.reservedMinutes;
    row.count++;
    rows.set(f.schoolId, row);
  }
  return [...rows.values()].map(({ count, ...r }) => ({ ...r, subtitle: `${count} ${count === 1 ? 'obiekt' : count < 5 ? 'obiekty' : 'obiektów'}` }));
}

const LIST_LIMIT = 6;

function UsageListCard({ title, rows, empty }: { title: string; rows: UsageRow[]; empty: string }) {
  const [showAll, setShowAll] = useState(false);
  const sorted = useMemo(
    () => [...rows].sort((a, b) => (utilization(b.reserved, b.available) ?? -1) - (utilization(a.reserved, a.available) ?? -1)),
    [rows],
  );
  const visible = showAll ? sorted : sorted.slice(0, LIST_LIMIT);

  return (
    <div className="card">
      <h3>{title}</h3>
      {rows.length === 0 && <p className="muted">{empty}</p>}
      <ul className="usage-list">
        {visible.map((r) => {
          const value = utilization(r.reserved, r.available);
          return (
            <li key={r.id}>
              <div className="usage-row-head">
                <span className="usage-name">
                  {r.title}
                  {r.subtitle && <small>{r.subtitle}</small>}
                </span>
                <span className="usage-value">{formatPercent(value)}</span>
              </div>
              <div className="meter" aria-hidden="true">
                <span style={{ width: `${(value ?? 0) * 100}%` }} />
              </div>
              <small className="muted">
                {value === null ? 'brak udostępnionych godzin' : `${formatHours(r.reserved)} z ${formatHours(r.available)}`}
              </small>
            </li>
          );
        })}
      </ul>
      {sorted.length > LIST_LIMIT && (
        <button type="button" className="btn-link" onClick={() => setShowAll(!showAll)}>
          {showAll ? 'Pokaż mniej' : `Pokaż wszystkie (${sorted.length})`}
        </button>
      )}
    </div>
  );
}

// --- rodzaje rezerwacji ---

function TypeBreakdownCard({ stats }: { stats: UsageStats }) {
  const total = stats.totals.reservations;
  const types = Object.keys(TYPE_META) as ReservationType[];
  return (
    <div className="card">
      <h3>Rodzaje rezerwacji</h3>
      {total === 0 ? (
        <p className="muted">Brak rezerwacji w tym okresie.</p>
      ) : (
        <>
          <div className="segbar" role="img" aria-label={types.map((t) => `${TYPE_META[t].label}: ${stats.byType[t]}`).join(', ')}>
            {types.map((t) => {
              const share = stats.byType[t] / total;
              if (share === 0) return null;
              return (
                <span
                  key={t}
                  style={{ flexGrow: stats.byType[t], background: TYPE_META[t].color } as CSSProperties}
                  title={`${TYPE_META[t].label}: ${stats.byType[t]} (${formatPercent(share)})`}
                >
                  {share >= 0.12 ? formatPercent(share) : ''}
                </span>
              );
            })}
          </div>
          <ul className="legend-list">
            {types.map((t) => (
              <li key={t}>
                <i style={{ background: TYPE_META[t].color }} />
                {TYPE_META[t].label}
                <span className="muted">{numberFormat.format(stats.byType[t])}</span>
              </li>
            ))}
          </ul>
        </>
      )}
    </div>
  );
}

// --- wymaga uwagi ---

interface Attention {
  level: 'warn' | 'info';
  text: string;
}

function attentionItems(stats: UsageStats, schools: School[], isMosir: boolean): Attention[] {
  const items: Attention[] = [];
  const where = (schoolName: string) => (isMosir ? ` (${schoolName})` : '');
  for (const f of stats.facilities.filter((x) => x.isActive)) {
    const value = utilization(f.reservedMinutes, f.availableMinutes);
    if (value === null) items.push({ level: 'warn', text: `„${f.facilityName}”${where(f.schoolName)} nie ma udostępnionych godzin w tym okresie — mieszkańcy nie mogą go rezerwować.` });
    else if (value >= 0.85) items.push({ level: 'info', text: `„${f.facilityName}”${where(f.schoolName)} jest zajęty w ${formatPercent(value)} — warto udostępnić więcej godzin.` });
    else if (value < 0.1) items.push({ level: 'info', text: `„${f.facilityName}”${where(f.schoolName)} ma niskie wykorzystanie (${formatPercent(value)}) — sprawdź, czy godziny pasują mieszkańcom.` });
  }
  if (isMosir) {
    const withFacilities = new Set(stats.facilities.map((f) => f.schoolId));
    for (const s of schools) {
      if (s.latitude === null || s.longitude === null) items.push({ level: 'warn', text: `„${s.name}” nie ma współrzędnych — nie pojawi się na mapie.` });
      if (!withFacilities.has(s.id)) items.push({ level: 'warn', text: `„${s.name}” nie ma jeszcze żadnego obiektu sportowego.` });
    }
  }
  const all = stats.totals.reservations + stats.totals.cancelled;
  if (all >= 20 && stats.totals.cancelled / all > 0.15) {
    items.push({ level: 'info', text: `Anulowano ${formatPercent(stats.totals.cancelled / all)} rezerwacji — więcej niż zwykle.` });
  }
  return items.sort((a, b) => (a.level === b.level ? 0 : a.level === 'warn' ? -1 : 1));
}

function AttentionCard({ stats, schools, isMosir }: { stats: UsageStats; schools: School[]; isMosir: boolean }) {
  const items = attentionItems(stats, schools, isMosir);
  return (
    <div className="card">
      <h3>Wymaga uwagi</h3>
      {items.length === 0 ? (
        <p className="attention attention-ok">✓ Wszystko w porządku — brak spraw do sprawdzenia.</p>
      ) : (
        <ul className="attention-list">
          {items.map((item, i) => (
            <li key={i} className={`attention attention-${item.level}`}>
              <span className="attention-icon" aria-hidden="true">{item.level === 'warn' ? '⚠' : 'ℹ'}</span>
              <span>
                <span className="visually-hidden">{item.level === 'warn' ? 'Ostrzeżenie: ' : 'Informacja: '}</span>
                {item.text}
              </span>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

// --- ściąga dla roli ---

const GUIDE: Record<'mosir' | 'school', { title: string; points: string[] }> = {
  mosir: {
    title: 'Co warto wiedzieć — MOSiR',
    points: [
      'Dodajesz placówki i ich obiekty sportowe. Współrzędne decydują o tym, gdzie obiekt pojawi się na mapie mieszkańców.',
      'Dyrektorowi przekazujesz poza systemem jednorazowy token aktywacyjny. Token jest ważny przez ograniczony czas i dotyczy całej szkoły.',
      '„Zarządzaj” przy placówce daje Ci w niej te same uprawnienia co dyrektorowi.',
      'Dezaktywacja obiektu usuwa go z mapy i blokuje nowe rezerwacje — historia zostaje w statystykach.',
      'Wszystkie rezerwacje są bezpłatne (0,00 PLN). Godziny udostępnia szkoła — MOSiR ich nie wylicza.',
    ],
  },
  school: {
    title: 'Co warto wiedzieć — dyrektor',
    points: [
      'Godziny udostępniasz ręcznie w kalendarzu: krok 30 minut, najkrótsza rezerwacja trwa 60 minut.',
      'Przedział ma status „dostępny” albo „niedostępny”. Bez udostępnionych godzin mieszkańcy nie zarezerwują obiektu.',
      'Rezerwacje cykliczne dla firm tworzysz sam po uzgodnieniu z firmą. Jeśli którykolwiek termin koliduje, seria nie zostanie zapisana.',
      'Operatorem wejścia może zostać pracownik z kontem w systemie — dostaje wyłącznie ekran skanowania QR/NFC.',
      'Kod QR/NFC weryfikuje serwer; rezerwacje są bezpłatne (0,00 PLN).',
    ],
  },
};

function GuideCard({ isMosir, actions }: { isMosir: boolean; actions: QuickAction[] }) {
  const guide = GUIDE[isMosir ? 'mosir' : 'school'];
  return (
    <div className="card guide-card">
      <h3>{guide.title}</h3>
      <ul className="guide-list">
        {guide.points.map((p) => (
          <li key={p}>{p}</li>
        ))}
      </ul>
      {actions.length > 0 && (
        <div className="actions">
          {actions.map((a) => (
            <button key={a.label} type="button" className="btn-secondary" onClick={a.onClick}>
              {a.label}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
