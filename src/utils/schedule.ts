import { PublicationStatus } from '../types/case';

interface CaseScheduleLike {
  status: PublicationStatus;
  scheduledAt?: string | null;
}

function toTimestampMs(value: unknown): number | null {
  if (!value) return null;
  if (typeof value === 'string') {
    const parsed = Date.parse(value);
    return Number.isNaN(parsed) ? null : parsed;
  }
  if (value instanceof Date) {
    const t = value.getTime();
    return Number.isNaN(t) ? null : t;
  }
  if (typeof value === 'object' && typeof (value as { toDate?: () => Date }).toDate === 'function') {
    const d = (value as { toDate: () => Date }).toDate();
    const t = d.getTime();
    return Number.isNaN(t) ? null : t;
  }
  return null;
}

export function isCasePubliclyVisible(
  item: CaseScheduleLike,
  nowMs = Date.now()
): boolean {
  if (item.status === 'PUBLICADO') return true;
  if (item.status === 'AGENDADO') {
    const scheduledMs = toTimestampMs(item.scheduledAt);
    return scheduledMs !== null && scheduledMs <= nowMs;
  }
  return false;
}

export function isRawFirestoreCaseLive(
  data: Record<string, unknown> | undefined | null,
  nowMs = Date.now()
): boolean {
  if (!data) return false;
  if (data.status === 'PUBLICADO') return true;
  if (data.status === 'AGENDADO') {
    const ts = toTimestampMs(data.publicFrom ?? data.scheduledAt);
    return ts !== null && ts <= nowMs;
  }
  return false;
}

function pad2(n: number): string {
  return String(n).padStart(2, '0');
}

export function getDefaultScheduleDateTime(): { date: string; time: string } {
  const target = new Date(Date.now() + 24 * 60 * 60 * 1000);
  target.setHours(18, 0, 0, 0);
  return {
    date: `${target.getFullYear()}-${pad2(target.getMonth() + 1)}-${pad2(target.getDate())}`,
    time: `${pad2(target.getHours())}:${pad2(target.getMinutes())}`
  };
}

export function splitIsoToLocalDateAndTime(iso?: string | null): { date: string; time: string } {
  if (iso) {
    const parsed = new Date(iso);
    if (!Number.isNaN(parsed.getTime())) {
      return {
        date: `${parsed.getFullYear()}-${pad2(parsed.getMonth() + 1)}-${pad2(parsed.getDate())}`,
        time: `${pad2(parsed.getHours())}:${pad2(parsed.getMinutes())}`
      };
    }
  }
  return getDefaultScheduleDateTime();
}

export function combineLocalDateAndTimeToIso(dateStr: string, timeStr: string): string | null {
  if (!dateStr || !/^\d{4}-\d{2}-\d{2}$/.test(dateStr)) return null;
  const safeTime = /^\d{2}:\d{2}$/.test(timeStr) ? timeStr : '18:00';
  const [year, month, day] = dateStr.split('-').map(Number);
  const [hour, minute] = safeTime.split(':').map(Number);
  const local = new Date(year, month - 1, day, hour, minute, 0, 0);
  if (Number.isNaN(local.getTime())) return null;
  return local.toISOString();
}

export function getTomorrowLocalDateStr(): string {
  const d = new Date(Date.now() + 24 * 60 * 60 * 1000);
  return `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())}`;
}

export function getTodayLocalDateStr(): string {
  const d = new Date();
  return `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())}`;
}

export function formatScheduledDateTimePt(iso?: string | null): string {
  if (!iso) return 'Data por definir';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return 'Data inválida';
  const datePart = `${pad2(d.getDate())}/${pad2(d.getMonth() + 1)}/${d.getFullYear()}`;
  const timePart = `${pad2(d.getHours())}:${pad2(d.getMinutes())}`;
  return `${datePart} às ${timePart}`;
}

export function formatScheduledCountdownPt(iso?: string | null, nowMs = Date.now()): string {
  if (!iso) return 'Sem data marcada';
  const targetMs = Date.parse(iso);
  if (Number.isNaN(targetMs)) return 'Data inválida';
  const diffMs = targetMs - nowMs;
  if (diffMs <= 0) return 'Pronto a publicar automaticamente';

  const totalMinutes = Math.ceil(diffMs / 60000);
  if (totalMinutes < 2) return 'Em menos de 2 min';
  if (totalMinutes < 60) return `Em ${totalMinutes} min`;

  const totalHours = Math.floor(totalMinutes / 60);
  const remMinutes = totalMinutes % 60;
  if (totalHours < 24) {
    return remMinutes > 0 ? `Em ${totalHours}h ${remMinutes}m` : `Em ${totalHours}h`;
  }

  const days = Math.floor(totalHours / 24);
  const remHours = totalHours % 24;
  return remHours > 0 ? `Em ${days}d ${remHours}h` : `Em ${days}d`;
}
