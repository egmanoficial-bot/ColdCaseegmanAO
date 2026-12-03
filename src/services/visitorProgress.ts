import { useState, useEffect, useCallback } from 'react';

export type CaseVisitorMark = 'played' | 'wishlist';
export type VisitorMarksMap = Record<string, CaseVisitorMark>;

const STORAGE_KEY = 'coldcase_visitor_case_marks_v1';
const CHANGE_EVENT = 'coldcase:visitor-marks-changed';

function readMarksFromStorage(): VisitorMarksMap {
  if (typeof window === 'undefined') return {};
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object') return {};
    const clean: VisitorMarksMap = {};
    for (const [k, v] of Object.entries(parsed)) {
      if (v === 'played' || v === 'wishlist') {
        clean[k] = v;
      }
    }
    return clean;
  } catch {
    return {};
  }
}

function writeMarksToStorage(next: VisitorMarksMap): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
    window.dispatchEvent(new CustomEvent(CHANGE_EVENT));
  } catch {
    // Ignore storage quota or private mode restrictions
  }
}

export function setVisitorCaseMark(caseId: string, mark: CaseVisitorMark | null): VisitorMarksMap {
  const current = readMarksFromStorage();
  const next = { ...current };
  if (mark === null) {
    delete next[caseId];
  } else {
    next[caseId] = mark;
  }
  writeMarksToStorage(next);
  return next;
}

export function toggleVisitorCaseMark(caseId: string, target: CaseVisitorMark): VisitorMarksMap {
  const current = readMarksFromStorage();
  const nextMark = current[caseId] === target ? null : target;
  return setVisitorCaseMark(caseId, nextMark);
}

export function useVisitorMarks() {
  const [marks, setMarks] = useState<VisitorMarksMap>(() => readMarksFromStorage());

  useEffect(() => {
    const sync = () => {
      setMarks(readMarksFromStorage());
    };
    window.addEventListener(CHANGE_EVENT, sync);
    window.addEventListener('storage', sync);
    return () => {
      window.removeEventListener(CHANGE_EVENT, sync);
      window.removeEventListener('storage', sync);
    };
  }, []);

  const toggleMark = useCallback((caseId: string, target: CaseVisitorMark) => {
    const updated = toggleVisitorCaseMark(caseId, target);
    setMarks(updated);
  }, []);

  const setMark = useCallback((caseId: string, mark: CaseVisitorMark | null) => {
    const updated = setVisitorCaseMark(caseId, mark);
    setMarks(updated);
  }, []);

  const playedCount = Object.values(marks).filter((m) => m === 'played').length;
  const wishlistCount = Object.values(marks).filter((m) => m === 'wishlist').length;

  return {
    marks,
    toggleMark,
    setMark,
    playedCount,
    wishlistCount
  };
}
