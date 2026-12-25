'use client';

import React, { useEffect, useMemo, useRef, useState } from 'react';
import { ChevronDown, ChevronRight, ClipboardCheck, Loader2 } from 'lucide-react';
import {
  DOCUMENT_CHECKLIST,
  allAnswered,
  checklistCounts,
  parseChecklist,
  sameAnswers,
  type ChecklistAnswer,
  type ChecklistAnswers,
} from '@/lib/documentChecklist';

/**
 * The general tender checklist, shown in Step 5 Track B before the documents go to the MIS Team.
 * The Tender Executive marks every document Yes or No (or all at once); everyone else sees the answers.
 */

interface Props {
  /** tender.document_checklist as stored (JSON text), or nothing when it was never saved. */
  stored: string | null | undefined;
  /** The Tender Executive, while the documents are not with the MIS Team and not approved. */
  canEdit: boolean;
  /** Saves the answers; resolves to true when they were saved. */
  onSave: (answers: ChecklistAnswers) => Promise<boolean>;
  /** Told the answers on screen whenever they change, saved or not (the page sends them with "Submit for MIS Audit"). */
  onAnswersChange?: (answers: ChecklistAnswers) => void;
}

const ANSWER_COLORS: Record<ChecklistAnswer, { color: string; bg: string; border: string }> = {
  Yes: { color: '#10b981', bg: 'rgba(16, 185, 129, 0.15)', border: 'rgba(16, 185, 129, 0.45)' },
  No: { color: '#ef4444', bg: 'rgba(239, 68, 68, 0.12)', border: 'rgba(239, 68, 68, 0.45)' },
};

export default function DocumentChecklist({ stored, canEdit, onSave, onAnswersChange }: Props) {
  const saved = useMemo(() => parseChecklist(stored), [stored]);
  const [answers, setAnswers] = useState<ChecklistAnswers>(saved);
  const [saving, setSaving] = useState(false);
  const [open, setOpen] = useState(true);
  const dirty = !sameAnswers(answers, saved);

  // The tender is read again in the background: take the stored answers, unless there are unsaved changes here.
  const dirtyRef = useRef(false);
  useEffect(() => {
    dirtyRef.current = dirty;
  });
  useEffect(() => {
    if (!dirtyRef.current || !canEdit) setAnswers(saved);
  }, [saved, canEdit]);

  const onAnswersChangeRef = useRef(onAnswersChange);
  useEffect(() => {
    onAnswersChangeRef.current = onAnswersChange;
  });
  useEffect(() => {
    onAnswersChangeRef.current?.(answers);
  }, [answers]);

  const counts = checklistCounts(answers);
  const complete = counts.answered === counts.total;

  const choose = (key: string, answer: ChecklistAnswer) => {
    if (!canEdit) return;
    setAnswers(prev => ({ ...prev, [key]: answer }));
  };

  const save = async () => {
    setSaving(true);
    try {
      await onSave(answers);
    } finally {
      setSaving(false);
    }
  };

  const smallButton: React.CSSProperties = {
    padding: '4px 10px', fontSize: '11px', fontWeight: 700, borderRadius: '6px', cursor: 'pointer',
    background: 'var(--bg-app)', border: '1px solid var(--border-color)', color: 'var(--text-primary)',
  };

  return (
    <div style={{ background: 'var(--bg-app)', border: '1px solid var(--border-color)', borderRadius: '8px', padding: '12px', display: 'flex', flexDirection: 'column', gap: '10px' }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '10px', flexWrap: 'wrap' }}>
        <button
          type="button"
          onClick={() => setOpen(o => !o)}
          style={{ display: 'flex', alignItems: 'center', gap: '6px', background: 'none', border: 'none', padding: 0, cursor: 'pointer', color: 'var(--text-primary)', textAlign: 'left' }}
          aria-expanded={open}
        >
          {open ? <ChevronDown size={14} /> : <ChevronRight size={14} />}
          <ClipboardCheck size={14} color="#10b981" />
          <span style={{ fontSize: '12px', fontWeight: 800 }}>Tender Checklist</span>
          <span style={{ fontSize: '11px', color: 'var(--text-muted)' }}>
            {counts.answered} of {counts.total} answered · {counts.yes} Yes · {counts.no} No
          </span>
        </button>
        <span style={{
          fontSize: '10.5px', padding: '2px 8px', borderRadius: '10px', fontWeight: 700,
          background: complete ? 'rgba(16, 185, 129, 0.15)' : 'rgba(245, 158, 11, 0.15)',
          color: complete ? '#10b981' : '#f59e0b',
        }}>
          {complete ? 'Checklist complete ✓' : `${counts.total - counts.answered} not answered`}
        </span>
      </div>

      {open && (
        <>
          <span style={{ fontSize: '11px', color: 'var(--text-muted)' }}>
            {canEdit
              ? 'Mark every document as attached (Yes) or not attached (No). All of them need an answer before the documents can go to the MIS Team.'
              : counts.answered === 0
                ? 'The Tender Executive has not filled the checklist yet.'
                : 'Filled by the Tender Executive: Yes means the document is attached.'}
          </span>

          {canEdit && (
            <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
              <button type="button" style={{ ...smallButton, color: ANSWER_COLORS.Yes.color, borderColor: ANSWER_COLORS.Yes.border }} onClick={() => setAnswers(allAnswered('Yes'))}>
                Yes to all
              </button>
              <button type="button" style={{ ...smallButton, color: ANSWER_COLORS.No.color, borderColor: ANSWER_COLORS.No.border }} onClick={() => setAnswers(allAnswered('No'))}>
                No to all
              </button>
            </div>
          )}

          <div style={{ maxHeight: '340px', overflowY: 'auto', border: '1px solid var(--border-color)', borderRadius: '6px' }}>
            {DOCUMENT_CHECKLIST.map((item, index) => {
              const answer = answers[item.key];
              return (
                <div
                  key={item.key}
                  style={{
                    display: 'flex', alignItems: 'center', gap: '10px', padding: '7px 10px', fontSize: '12px',
                    borderTop: index === 0 ? 'none' : '1px solid var(--border-color)',
                    background: canEdit && !answer ? 'rgba(245, 158, 11, 0.05)' : 'transparent',
                  }}
                >
                  <span style={{ width: '22px', color: 'var(--text-muted)', fontSize: '11px', flexShrink: 0 }}>{index + 1}.</span>
                  <span style={{ flex: 1, color: 'var(--text-primary)' }}>{item.name}</span>
                  {canEdit ? (
                    <div role="radiogroup" aria-label={item.name} style={{ display: 'flex', gap: '6px', flexShrink: 0 }}>
                      {(['Yes', 'No'] as ChecklistAnswer[]).map(option => {
                        const selected = answer === option;
                        const colors = ANSWER_COLORS[option];
                        return (
                          <button
                            key={option}
                            type="button"
                            role="radio"
                            aria-checked={selected}
                            onClick={() => choose(item.key, option)}
                            style={{
                              minWidth: '44px', padding: '3px 10px', fontSize: '11px', fontWeight: 700, borderRadius: '6px', cursor: 'pointer',
                              background: selected ? colors.bg : 'transparent',
                              border: `1px solid ${selected ? colors.border : 'var(--border-color)'}`,
                              color: selected ? colors.color : 'var(--text-muted)',
                            }}
                          >
                            {option}
                          </button>
                        );
                      })}
                    </div>
                  ) : (
                    <span style={{
                      minWidth: '44px', textAlign: 'center', padding: '2px 10px', fontSize: '11px', fontWeight: 700, borderRadius: '6px', flexShrink: 0,
                      background: answer ? ANSWER_COLORS[answer].bg : 'transparent',
                      border: `1px solid ${answer ? ANSWER_COLORS[answer].border : 'var(--border-color)'}`,
                      color: answer ? ANSWER_COLORS[answer].color : 'var(--text-muted)',
                    }}>
                      {answer || '—'}
                    </span>
                  )}
                </div>
              );
            })}
          </div>

          {canEdit && (
            <div style={{ display: 'flex', alignItems: 'center', gap: '10px', flexWrap: 'wrap' }}>
              <button
                type="button"
                className="btn btn-secondary"
                disabled={saving || !dirty}
                onClick={save}
                style={{ fontSize: '12px', padding: '6px 12px', opacity: saving || !dirty ? 0.6 : 1 }}
              >
                {saving ? <><Loader2 size={12} className="animate-spin" /> Saving...</> : 'Save checklist'}
              </button>
              <span style={{ fontSize: '11px', color: dirty ? '#f59e0b' : 'var(--text-muted)' }}>
                {dirty ? 'You have changes that are not saved yet.' : counts.answered > 0 ? 'Saved.' : ''}
              </span>
            </div>
          )}
        </>
      )}
    </div>
  );
}
