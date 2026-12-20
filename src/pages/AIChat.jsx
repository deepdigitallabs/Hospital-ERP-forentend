import React, { useState, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import {
    ClipboardList,
    Droplets,
    Pill,
    Stethoscope,
    ArrowRight,
    Plus,
    AlertCircle,
    Loader2,
    X
} from 'lucide-react';
import { getUser } from '../utils/auth';
import { removeSalutation } from '../utils/formatters';
import { searchPatients, generateAiDraft, confirmAiDraft } from '../api';

const QUICK_CARDS = [
    {
        id: 'patient-summary',
        title: 'Patient Summary',
        icon: ClipboardList,
        prompt: 'Summarize recent visits, active prescriptions, and follow-up notes for a patient.',
        actionType: 'prompt'
    },
    {
        id: 'lab-results',
        title: 'Lab Results',
        icon: Droplets,
        prompt: 'Review flagged lab values and suggest follow-up diagnostics to verify.',
        actionType: 'prompt'
    },
    {
        id: 'drug-interactions',
        title: 'Drug Interactions',
        icon: Pill,
        prompt: 'Check potential interactions and dosing precautions between prescribed medications.',
        actionType: 'prompt'
    },
    {
        id: 'schedule-visit',
        title: 'Schedule Visit',
        icon: Stethoscope,
        route: '/appointments',
        actionType: 'navigate'
    }
];

const AIChat = () => {
    const navigate = useNavigate();
    const user = getUser();
    const rawName = removeSalutation(user.full_name || user.username || 'Doctor');
    const isDoctor = String(user.role || '').toLowerCase() === 'doctor';
    const greetingName = isDoctor ? `Dr. ${rawName.split(' ')[0]}` : rawName.split(' ')[0];

    const [activeCard, setActiveCard] = useState(null);
    const [promptText, setPromptText] = useState('');
    const [showAttachMenu, setShowAttachMenu] = useState(false);
    const [attachedPatient, setAttachedPatient] = useState(null);
    const [patientQuery, setPatientQuery] = useState('');
    const [patientMatches, setPatientMatches] = useState([]);
    const [searching, setSearching] = useState(false);
    const [generating, setGenerating] = useState(false);
    const [messages, setMessages] = useState([]);
    const inputRef = useRef(null);

    const handleCardClick = (card) => {
        if (card.actionType === 'navigate' && card.route) {
            navigate(card.route);
            return;
        }
        setActiveCard(card);
        setPromptText(card.prompt);
        setTimeout(() => inputRef.current?.focus(), 0);
    };

    const handlePatientLookup = async (value) => {
        setPatientQuery(value);
        if (value.trim().length < 2) {
            setPatientMatches([]);
            return;
        }
        setSearching(true);
        try {
            const res = await searchPatients(value.trim());
            const list = res.data?.data || res.data || [];
            setPatientMatches(Array.isArray(list) ? list.slice(0, 5) : []);
        } catch {
            setPatientMatches([]);
        } finally {
            setSearching(false);
        }
    };

    const handleSubmit = async (e) => {
        e.preventDefault();
        const trimmed = promptText.trim();
        if (!trimmed || generating) return;

        const taskMap = {
            'patient-summary': 'patient_summary',
            'lab-results': 'lab_review',
            'drug-interactions': 'clinical_note'
        };
        const taskType = (activeCard && taskMap[activeCard.id]) || 'general_draft';
        const contextLabel = activeCard ? activeCard.title : 'MedGemma 2 Assistant';
        const patientSuffix = attachedPatient
            ? ` (Patient: ${removeSalutation(attachedPatient.child_name || attachedPatient.name || 'Selected')})`
            : '';

        setMessages((prev) => [
            ...prev,
            { id: `${Date.now()}-u`, role: 'user', text: `${trimmed}${patientSuffix}` }
        ]);
        setPromptText('');
        setGenerating(true);

        try {
            const res = await generateAiDraft({
                task_type: taskType,
                prompt: trimmed,
                patient_id: attachedPatient?.patient_id || null
            });
            const data = res.data?.data;
            setMessages((prev) => [
                ...prev,
                {
                    id: data?.draft_id || `${Date.now()}-a`,
                    draftId: data?.draft_id || null,
                    status: data?.status || 'AI_DRAFT',
                    role: 'assistant',
                    context: `${contextLabel} · ${data?.model_id || 'MedGemma 2'}`,
                    text: data?.text || 'Draft generated.'
                }
            ]);
        } catch (err) {
            const fallbackMsg =
                err?.response?.data?.message ||
                'AI assistant is temporarily unavailable. Continue documenting manually.';
            setMessages((prev) => [
                ...prev,
                {
                    id: `${Date.now()}-e`,
                    role: 'assistant',
                    context: `${contextLabel} · Offline`,
                    text: fallbackMsg
                }
            ]);
        } finally {
            setGenerating(false);
        }
    };

    const handleConfirmDraft = async (draftId) => {
        try {
            await confirmAiDraft(draftId, {
                confirmed: true,
                diff_reviewed: true,
                patient_id: attachedPatient?.patient_id || null
            });
            setMessages((prev) =>
                prev.map((m) => (m.draftId === draftId ? { ...m, status: 'CLINICIAN_CONFIRMED' } : m))
            );
        } catch (err) {
            console.error('Failed to confirm AI draft:', err);
        }
    };

    const handleKeyDown = (e) => {
        if (e.key === 'Enter' && !e.shiftKey) {
            e.preventDefault();
            handleSubmit(e);
        }
    };

    const handleReset = () => {
        setActiveCard(null);
        setPromptText('');
        setMessages([]);
        setAttachedPatient(null);
        setPatientQuery('');
        setPatientMatches([]);
        setShowAttachMenu(false);
    };

    return (
        <div className="sj-ai-stage sj-ai-stage-with-dock">
            <div className="sj-ai-center">
                {messages.length === 0 ? (
                    <>
                        <h1 className="sj-ai-greeting">Namaste, {greetingName}</h1>

                        <div className="sj-ai-grid" role="group" aria-label="Clinical AI quick workflows">
                            {QUICK_CARDS.map((card) => {
                                const Icon = card.icon;
                                const isSelected = activeCard?.id === card.id;
                                return (
                                    <button
                                        key={card.id}
                                        type="button"
                                        className={`sj-ai-card ${isSelected ? 'is-selected' : ''}`}
                                        onClick={() => handleCardClick(card)}
                                    >
                                        <span className="sj-ai-card-tile" aria-hidden="true">
                                            <Icon size={20} strokeWidth={1.8} />
                                        </span>
                                        <span className="sj-ai-card-title">{card.title}</span>
                                    </button>
                                );
                            })}
                        </div>
                    </>
                ) : (
                    <section className="sj-ai-thread-panel" aria-label="Sanjeevani AI conversation">
                        <div className="sj-ai-workspace-head">
                            <span className="sj-ai-draft-badge">
                                <AlertCircle size={13} aria-hidden="true" />
                                AI draft — Verify dosage, allergies, and clinical details before applying
                            </span>
                            <button
                                type="button"
                                className="sj-ai-clear-btn"
                                onClick={handleReset}
                                aria-label="Start new AI chat"
                            >
                                <X size={14} aria-hidden="true" />
                                New chat
                            </button>
                        </div>

                        <div className="sj-ai-thread" aria-live="polite">
                            {messages.map((m) => (
                                <div key={m.id} className={`sj-ai-msg is-${m.role}`}>
                                    {m.role === 'assistant' && <span className="sj-ai-msg-role">Sanjeevani AI · {m.context}</span>}
                                    <p>{m.text}</p>
                                    {m.draftId && m.status === 'AI_DRAFT' && (
                                        <button
                                            type="button"
                                            className="sj-ai-clear-btn"
                                            style={{ marginTop: '6px' }}
                                            onClick={() => handleConfirmDraft(m.draftId)}
                                        >
                                            Confirm draft reviewed
                                        </button>
                                    )}
                                    {m.status === 'CLINICIAN_CONFIRMED' && (
                                        <span className="sj-ai-msg-role" style={{ marginTop: '4px' }}>Clinician confirmed</span>
                                    )}
                                </div>
                            ))}
                            {generating && (
                                <div className="sj-ai-msg is-assistant">
                                    <span className="sj-ai-msg-role">MedGemma 2</span>
                                    <p><Loader2 size={13} className="animate-spin" aria-hidden="true" /> Drafting response...</p>
                                </div>
                            )}
                        </div>
                    </section>
                )}
            </div>

            {/* Always-visible floating composer dock */}
            <div className="sj-ai-dock-wrap">
                {showAttachMenu && (
                    <div className="sj-ai-attach-popover" role="dialog" aria-label="Attach patient context">
                        <div className="sj-ai-attach-head">
                            <span>Attach patient context</span>
                            <button
                                type="button"
                                className="sj-ai-clear-btn"
                                onClick={() => setShowAttachMenu(false)}
                                aria-label="Close patient picker"
                            >
                                <X size={13} aria-hidden="true" />
                            </button>
                        </div>
                        <label htmlFor="sj-ai-patient-search" className="sr-only">
                            Search patient name or phone
                        </label>
                        <input
                            id="sj-ai-patient-search"
                            type="search"
                            autoFocus
                            value={patientQuery}
                            onChange={(e) => handlePatientLookup(e.target.value)}
                            placeholder="Search patient name, ID, or phone..."
                            className="sj-ai-lookup-input"
                        />
                        {searching && <div className="sj-popover-empty"><Loader2 size={13} className="animate-spin" aria-hidden="true" /> Searching...</div>}
                        {patientMatches.length > 0 && (
                            <ul className="sj-ai-lookup-list" role="listbox" aria-label="Matching patients">
                                {patientMatches.map((p) => (
                                    <li key={p.patient_id || p._id}>
                                        <button
                                            type="button"
                                            onClick={() => {
                                                setAttachedPatient(p);
                                                setShowAttachMenu(false);
                                                setPatientQuery('');
                                                setPatientMatches([]);
                                                inputRef.current?.focus();
                                            }}
                                        >
                                            <span>{removeSalutation(p.child_name || p.name || 'Patient')}</span>
                                            <span className="sj-ai-lookup-meta">{p.patient_id || p.parent_mobile || ''}</span>
                                        </button>
                                    </li>
                                ))}
                            </ul>
                        )}
                    </div>
                )}

                <form onSubmit={handleSubmit} className="sj-ai-dock">
                    {attachedPatient && (
                        <div className="sj-ai-attached-row">
                            <span className="sj-ai-attached-pill">
                                {removeSalutation(attachedPatient.child_name || attachedPatient.name || 'Patient')}
                                {attachedPatient.patient_id ? ` · ${attachedPatient.patient_id}` : ''}
                                <button
                                    type="button"
                                    onClick={() => setAttachedPatient(null)}
                                    aria-label="Remove attached patient"
                                >
                                    <X size={12} aria-hidden="true" />
                                </button>
                            </span>
                        </div>
                    )}

                    <label htmlFor="sj-ai-prompt" className="sr-only">Ask Sanjeevani AI</label>
                    <textarea
                        ref={inputRef}
                        id="sj-ai-prompt"
                        rows={2}
                        value={promptText}
                        onChange={(e) => setPromptText(e.target.value)}
                        onKeyDown={handleKeyDown}
                        placeholder="Ask Sanjeevani AI (e.g., 'Summarize Vandana Hale', 'Check Dolo vs Warfarin')"
                        className="sj-ai-dock-textarea"
                    />

                    <div className="sj-ai-dock-bar">
                        <button
                            type="button"
                            className="sj-ai-dock-plus"
                            aria-label="Attach patient record"
                            aria-expanded={showAttachMenu}
                            onClick={() => setShowAttachMenu((v) => !v)}
                        >
                            <Plus size={19} strokeWidth={1.9} aria-hidden="true" />
                        </button>

                        <button
                            type="submit"
                            className="sj-ai-dock-send"
                            disabled={generating || !promptText.trim()}
                            aria-label="Send prompt to Sanjeevani AI"
                        >
                            {generating ? <Loader2 size={16} className="animate-spin" aria-hidden="true" /> : <ArrowRight size={17} strokeWidth={2.2} aria-hidden="true" />}
                        </button>
                    </div>
                </form>
            </div>
        </div>
    );
};

export default AIChat;
