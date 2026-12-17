import type { MoseGateItem } from '@/lib/types';

export type MoseGateStatus = MoseGateItem['status'];

export interface MoseBarrierLiveStatus {
  /** ID coerente con MOSE_GATES (mose-lido-treporti, mose-lido-sannicolo, mose-malamocco, mose-chioggia) */
  gateId: string;
  inlet: string;
  barrierName: string;
  status: MoseGateStatus;
  /** Testo originale pubblicato dall'Autorità (es. "Paratoie in recesso") */
  rawStatus: string;
  /** Ultimo aggiornamento operatore MOSEGEST così come pubblicato */
  updatedAt: string | null;
}

export interface MoseScheduledClosure {
  date: string;
  time: string;
  updatedAt: string | null;
}

export interface MoseSeasonStat {
  season: string;
  closures: number;
  inProgress: boolean;
}

export interface MoseYearStat {
  year: number;
  closures: number;
  inProgress: boolean;
}

export interface MoseClosureEvent {
  number: number;
  code: string;
  dateLabel: string;
  barriersClosed: string;
  durationSummary: string;
  maxSeaSummary: string;
  /** Picco massimo in mare (cm ZMPS) estratto dalla cella, se rilevabile */
  maxSeaCm: number | null;
  /** Durata massima della chiusura in minuti estratta da durationSummary (es. 04:47 -> 287), se rilevabile */
  durationMinutes: number | null;
}

export interface MoseOperationsSnapshot {
  /** Stato live delle 4 schiere MOSE */
  barriers: MoseBarrierLiveStatus[];
  /** Eventuale prossima chiusura programmata (null se nessuna pianificata) */
  scheduledClosure: MoseScheduledClosure | null;
  /** Sintesi per stagione operativa (2020/2021 -> corrente) */
  seasons: MoseSeasonStat[];
  /** Sintesi per anno solare (2020 -> corrente) */
  years: MoseYearStat[];
  /** Totale chiusure dal 2020 */
  totalClosures: number;
  /** Registro completo dei sollevamenti ordinato dal più recente al meno recente */
  events: MoseClosureEvent[];
  /** Timestamp più recente rilevato nelle tabelle MOSEGEST */
  lastUpdatedAt: string | null;
}
