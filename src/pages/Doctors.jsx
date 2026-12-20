import React, { useCallback, useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
    RefreshCw,
    RotateCw,
    Plus,
    Edit2,
    Trash2,
    X,
    User,
    Activity,
    Clock3,
    History,
    CheckCircle2,
    AlertCircle,
    Calendar as CalendarIcon,
    Shield,
    Sliders,
    ArrowLeft,
    BarChart2,
    TrendingUp,
    Users,
    ChevronLeft,
    ChevronRight,
    Bell,
    Search,
    Download
} from 'lucide-react';
import {
    getDoctors,
    getDoctorById,
    createDoctor,
    updateDoctor,
    deleteDoctor,
    getDoctorAvailability,
    updateDoctorAvailability,
    patchDoctorAvailabilityStatus,
    patchDoctorAvailabilityEta,
    getDoctorLateCheckins,
    getDoctorAvailabilityDashboard,
    notifyDelay,
    toIsoDate,
    getTokenConfig,
    updateTokenConfig,
    addDateOverride,
    getDoctorHistory,
    setTodayStartTime,
    notifyPatientsOfTime
} from '../api/index';
import StatCard from '../components/StatCard';
import { getUser } from '../utils/auth';
import '../doctors.css';

const DAY_NAMES = ['monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday', 'sunday'];

const DEFAULT_WEEKLY_CONFIG = {
    monday: { total_tokens: 40, online_limit: 40, start_time: '17:00', is_active: true },
    tuesday: { total_tokens: 40, online_limit: 40, start_time: '16:00', is_active: true },
    wednesday: { total_tokens: 40, online_limit: 40, start_time: '11:00', is_active: true },
    thursday: { total_tokens: 40, online_limit: 40, start_time: '10:00', is_active: true },
    friday: { total_tokens: 40, online_limit: 40, start_time: '10:00', is_active: true },
    saturday: { total_tokens: 40, online_limit: 40, start_time: '10:00', is_active: true },
    sunday: { total_tokens: 40, online_limit: 40, start_time: '18:00', is_active: true }
};

const STATUS_OPTIONS = ['PRESENT', 'LATE', 'ABSENT', 'ON_LEAVE'];
const todayISO = () => toIsoDate();
const prettyStatus = (v) => (v || 'N/A').replace(/_/g, ' ');
const getStatusColor = (status) => {
    switch (status) {
        case 'PRESENT': return { color: 'var(--accent-ai-fg)', bg: 'var(--accent-ai-bg)', border: 'var(--accent-ai-bg)' };
        case 'LATE': return { color: 'var(--fg-default)', bg: 'var(--accent-tile-bg)', border: 'var(--border-subtle)' };
        case 'ABSENT': return { color: 'var(--fg-default)', bg: 'var(--bg-subtle)', border: 'var(--border-strong)' };
        case 'ON_LEAVE': return { color: 'var(--fg-muted)', bg: 'var(--bg-panel)', border: 'var(--border-default)' };
        default: return { color: 'var(--fg-muted)', bg: 'var(--bg-subtle)', border: 'var(--border-subtle)' };
    }
};

const Doctors = () => {
    const navigate = useNavigate();
    const currentUser = React.useMemo(() => getUser(), []);
    const isSuperAdmin = currentUser?.role?.toLowerCase() === 'super_admin' || currentUser?.role?.toLowerCase() === 'superadmin';
    const isDoctor = currentUser?.role?.toLowerCase() === 'doctor';
    const [doctors, setDoctors] = useState([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState('');
    const [success, setSuccess] = useState('');

    const [showDoctorForm, setShowDoctorForm] = useState(false);
    const [editingId, setEditingId] = useState('');
    const [doctorForm, setDoctorForm] = useState({
        name: '',
        speciality: 'General Medicine',
        qualification: '',
        experience: '',
        is_active: true,
        available_slots_json: ''
    });

    const [showAvailability, setShowAvailability] = useState(false);
    const [selectedDoctor, setSelectedDoctor] = useState(null);
    const [calendarMonth, setCalendarMonth] = useState(new Date());
    const [selectedDate, setSelectedDate] = useState(todayISO());
    const [availability, setAvailability] = useState(null);
    const [dashboard, setDashboard] = useState(null);
    const [history, setHistory] = useState([]);
    const [availabilityLoading, setAvailabilityLoading] = useState(false);

    const [statusForm, setStatusForm] = useState({ status: 'PRESENT', notes: '' });
    const [etaForm, setEtaForm] = useState({ eta_minutes: '', eta_time: '', reason: '' });
    const [delayNotifyForm, setDelayNotifyForm] = useState({ delay_minutes: '30' });
    const [cardAvailability, setCardAvailability] = useState({});
    const [dailyLimit, setDailyLimit] = useState('');

    // Token Config State
    const [weeklyConfig, setWeeklyConfig] = useState(null);
    const [dateOverrides, setDateOverrides] = useState([]);
    const [configLoading, setConfigLoading] = useState(false);

    // Doctor History State
    const [doctorHistory, setDoctorHistory] = useState(null);
    const [historyLoading, setHistoryLoading] = useState(false);

    // Expandable Card & Hub State
    const [expandedId, setExpandedId] = useState(null);
    const [viewingHubDoc, setViewingHubDoc] = useState(null);
    const [cardHistory, setCardHistory] = useState({});
    const [cardHistoryLoading, setCardHistoryLoading] = useState({});
    const [hubActiveSection, setHubActiveSection] = useState('IDENTITY'); // IDENTITY, MONITOR, SCHEDULE, HISTORY
    const [isEditingProfile, setIsEditingProfile] = useState(false);
    const [toastMsg, setToastMsg] = useState('');
    const [showCalModal, setShowCalModal] = useState(null);
    const [rosterTab, setRosterTab] = useState('directory');
    const [rosterSearch, setRosterSearch] = useState('');

    const showToast = (msg) => {
        setToastMsg(msg);
        setTimeout(() => setToastMsg(''), 3000);
    };

    const generateMonthDays = (baseDate) => {
        const days = [];
        const y = baseDate.getFullYear();
        const m = baseDate.getMonth();
        const daysInMonth = new Date(y, m + 1, 0).getDate();
        for (let i = 1; i <= daysInMonth; i++) {
            days.push(new Date(y, m, i));
        }
        return days;
    };
    const calendarDays = generateMonthDays(calendarMonth);

    const fetchDoctorsData = useCallback(async () => {
        setLoading(true);
        setError('');
        try {
            const res = await getDoctors({ all: true });
            let allDocs = res.data?.data || [];

            if (isDoctor) {
                allDocs = allDocs.filter(d =>
                    (d.doctor_id && d.doctor_id === currentUser.doctor_id) ||
                    (d.name && (d.name === currentUser.full_name || d.name === currentUser.username))
                );
            }

            const availMap = {};
            const enrichedDocs = [...allDocs];
            await Promise.allSettled(
                allDocs.map(async (doc, idx) => {
                    if (!doc.doctor_id) return;
                    try {
                        const [profileRes, dashRes, avRes] = await Promise.all([
                            getDoctorById(doc.doctor_id),
                            getDoctorAvailabilityDashboard(doc.doctor_id),
                            getDoctorAvailability(doc.doctor_id, { date: todayISO() })
                        ]);
                        const profile = profileRes.data?.data || {};
                        enrichedDocs[idx] = { ...doc, ...profile };
                        availMap[doc.doctor_id] = {
                            dash: dashRes.data?.data || null,
                            av: avRes.data?.data || null
                        };
                    } catch {
                        availMap[doc.doctor_id] = null;
                    }
                })
            );

            setDoctors(enrichedDocs);
            setCardAvailability(availMap);
        } catch (e) {
            setError(e.response?.data?.message || e.response?.data?.error || e.message || 'Failed to load doctors');
        } finally {
            setLoading(false);
        }
    }, [isDoctor, currentUser.doctor_id, currentUser.full_name, currentUser.username]);

    const openHub = async (doc) => {
        setViewingHubDoc(doc);
        setEditingId(doc.doctor_id);
        setShowDoctorForm(true);

        // Initialize forms with doc data
        setDoctorForm({
            name: doc.name,
            speciality: doc.speciality,
            qualification: doc.qualification || '',
            experience: doc.experience || '',
            is_active: doc.is_active,
            available_slots_json: doc.available_slots_json || ''
        });

        // Fetch everything needed for the Hub
        setHistoryLoading(true);
        setConfigLoading(true);
        setAvailabilityLoading(true);

        try {
            const [histRes, confRes, avRes, dashRes] = await Promise.all([
                getDoctorHistory(doc.doctor_id),
                getTokenConfig(doc.doctor_id),
                getDoctorAvailability(doc.doctor_id, { date: selectedDate }),
                getDoctorAvailabilityDashboard(doc.doctor_id)
            ]);

            setDoctorHistory(histRes.data);
            setWeeklyConfig(confRes.data?.data?.weekly_config || DEFAULT_WEEKLY_CONFIG);
            setDateOverrides(confRes.data?.data?.date_overrides || []);
            setAvailability(avRes.data?.data || null);
            setDashboard(dashRes.data?.data || null);

            // Sync forms
            setStatusForm({
                status: avRes.data?.data?.status || dashRes.data?.data?.availability?.status || 'PRESENT',
                notes: avRes.data?.data?.notes || ''
            });
            setEtaForm({
                eta_minutes: avRes.data?.data?.eta_minutes || '',
                eta_time: avRes.data?.data?.eta_time || '',
                reason: avRes.data?.data?.reason || ''
            });
            setDailyLimit(avRes.data?.data?.online_limit || '');

        } catch (err) {
            console.error("Hub data fetch failed:", err);
            setError("Failed to load full doctor details");
        } finally {
            setHistoryLoading(false);
            setConfigLoading(false);
            setAvailabilityLoading(false);
        }
    };

    useEffect(() => {
        fetchDoctorsData();
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, []);

    useEffect(() => {
        if (success || error) {
            const timer = setTimeout(() => {
                setSuccess('');
                setError('');
            }, 4500);
            return () => clearTimeout(timer);
        }
    }, [success, error]);

    const clearMessages = () => {
        setError('');
        setSuccess('');
    };

    const fetchAvailabilityData = useCallback(async (doctorId, date) => {
        setAvailabilityLoading(true);
        setError('');
        try {
            const [avRes, dashRes, histRes] = await Promise.all([
                getDoctorAvailability(doctorId, { date }),
                getDoctorAvailabilityDashboard(doctorId),
                getDoctorLateCheckins(doctorId)
            ]);
            const av = avRes.data?.data || null;
            setAvailability(av);
            setDashboard(dashRes.data?.data || null);
            setHistory(histRes.data?.data || []);
            setStatusForm({ status: av?.status || 'PRESENT', notes: av?.notes || '' });
            setDailyLimit(av?.online_limit || '');
        } catch (e) {
            setError(e.response?.data?.message || e.response?.data?.error || 'Failed to load availability');
        } finally {
            setAvailabilityLoading(false);
        }
    }, []);

    const openCreate = () => {
        clearMessages();
        setEditingId('');
        setDoctorForm({
            name: '',
            speciality: 'General Medicine',
            qualification: '',
            experience: '',
            is_active: true,
            available_slots_json: ''
        });
        setWeeklyConfig(DEFAULT_WEEKLY_CONFIG);
        setViewingHubDoc({ name: 'New Doctor', doctor_id: 'NEW-REGISTER' });
        setHubActiveSection('IDENTITY');
        setShowDoctorForm(true);
    };

    const openEdit = async (doc) => {
        openHub(doc);
    };

    const toggleHubSection = (section) => {
        setHubActiveSection(prev => prev === section ? null : section);
    };

    const saveDoctor = async (e) => {
        e.preventDefault();
        clearMessages();
        try {
            const payload = {
                name: doctorForm.name.trim(),
                speciality: doctorForm.speciality.trim(),
                qualification: doctorForm.qualification.trim() || undefined,
                experience: doctorForm.experience.trim() || undefined,
                is_active: !!doctorForm.is_active
            };

            let finalDocId = editingId;
            if (editingId) {
                await updateDoctor(editingId, payload);
            } else {
                const newDocRes = await createDoctor(payload);
                finalDocId = newDocRes.data?.data?.doctor_id;
            }

            if (finalDocId && weeklyConfig) {
                try {
                    await updateTokenConfig({
                        doctor_id: finalDocId,
                        weekly_config: weeklyConfig,
                        date_overrides: dateOverrides
                    });
                } catch (err) {
                    console.error("Failed to save token config:", err);
                }
            }

            // setShowDoctorForm(false); // Keep hub open after update
            setSuccess(editingId ? 'Doctor profile updated.' : 'Doctor profile created.');
            fetchDoctorsData();
        } catch (e2) {
            setError(e2.response?.data?.message || e2.response?.data?.error || e2.message || 'Failed to save doctor');
        }
    };

    const removeDoctor = async (doctorId) => {
        clearMessages();
        if (!window.confirm('Delete this doctor profile?')) return;
        try {
            await deleteDoctor(doctorId);
            setSuccess('Doctor profile deleted.');
            fetchDoctorsData();
        } catch (e) {
            setError(e.response?.data?.message || e.response?.data?.error || 'Failed to delete doctor');
        }
    };

    const toggleActive = async (doc) => {
        clearMessages();
        try {
            await updateDoctor(doc.doctor_id, { is_active: !doc.is_active });
            setSuccess('Doctor active status updated.');
            fetchDoctorsData();
        } catch (e) {
            setError(e.response?.data?.message || e.response?.data?.error || 'Failed to update status');
        }
    };

    const quickUpdateStatus = async (doc, newStatus) => {
        clearMessages();
        try {
            await patchDoctorAvailabilityStatus(doc.doctor_id, { status: newStatus });
            setSuccess(`Status updated to ${newStatus.replace(/_/g, ' ')}`);
            fetchDoctorsData();
        } catch (e) {
            setError(e.response?.data?.message || e.response?.data?.error || 'Failed to update status');
        }
    };

    const openAvailabilityModal = async (doc) => {
        clearMessages();
        const date = todayISO();
        setSelectedDoctor(doc);
        setSelectedDate(date);
        setShowAvailability(true);
        await fetchAvailabilityData(doc.doctor_id, date);
    };

    const reloadAvailability = async () => {
        if (!selectedDoctor) return;
        await fetchAvailabilityData(selectedDoctor.doctor_id, selectedDate);
    };

    const runAvailabilityAction = async (runner, okMessage) => {
        clearMessages();
        try {
            await runner();
            setSuccess(okMessage);
            await reloadAvailability();
        } catch (e) {
            setError(e.response?.data?.message || e.response?.data?.error || 'Availability update failed');
        }
    };

    const getDocStatus = (doc) => {
        const ca = cardAvailability[doc.doctor_id];
        return ca?.av?.status || ca?.dash?.availability?.status || null;
    };

    const getDocQueue = (doc) => {
        const ca = cardAvailability[doc.doctor_id];
        return ca?.av?.queue?.total ?? ca?.dash?.queue_summary?.total ?? 0;
    };

    const getDocEta = (doc) => {
        const ca = cardAvailability[doc.doctor_id];
        return ca?.av?.eta_minutes;
    };

    const onDutyDoctors = doctors.filter((d) => getDocStatus(d) === 'PRESENT');
    const delayedOrAwayDoctors = doctors.filter((d) => ['LATE', 'ABSENT', 'ON_LEAVE'].includes(getDocStatus(d)));
    const activeProfilesCount = doctors.filter((d) => d.is_active !== false).length;
    const totalWaitingQueue = doctors.reduce((sum, d) => sum + (Number(getDocQueue(d)) || 0), 0);
    const dutyPct = doctors.length > 0 ? Math.round((onDutyDoctors.length / doctors.length) * 100) : 0;

    const filteredRoster = doctors.filter((d) => {
        const status = getDocStatus(d);
        if (rosterTab === 'on_duty' && status !== 'PRESENT') return false;
        if (rosterTab === 'attention' && !['LATE', 'ABSENT', 'ON_LEAVE'].includes(status)) return false;
        if (!rosterSearch.trim()) return true;
        const q = rosterSearch.trim().toLowerCase();
        return [d.name, d.speciality, d.qualification, d.doctor_id]
            .some((field) => String(field || '').toLowerCase().includes(q));
    });

    const handleExportRosterCsv = () => {
        const header = ['Doctor ID', 'Name', 'Speciality', 'Qualification', 'Experience', 'Status', 'Waiting Queue'];
        const rows = filteredRoster.map((d) => [
            d.doctor_id || '',
            d.name || '',
            d.speciality || 'General Medicine',
            d.qualification || '',
            d.experience || '',
            getDocStatus(d) || 'OFFLINE',
            getDocQueue(d)
        ]);
        const csv = [header, ...rows]
            .map((r) => r.map((cell) => `"${String(cell).replace(/"/g, '""')}"`).join(','))
            .join('\n');
        const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
        const url = URL.createObjectURL(blob);
        const link = document.createElement('a');
        link.href = url;
        link.download = `sanjeevani-roster-${todayISO()}.csv`;
        link.click();
        URL.revokeObjectURL(url);
    };

    const getRosterPill = (status) => {
        if (status === 'PRESENT') return { label: 'Active (On Duty)', cls: 'is-ok' };
        if (status === 'LATE') return { label: 'Delayed / Late', cls: 'is-warn' };
        if (status === 'ON_LEAVE') return { label: 'On Leave', cls: 'is-warn' };
        if (status === 'ABSENT') return { label: 'Absent Today', cls: 'is-warn' };
        return { label: 'Scheduled', cls: 'is-neutral' };
    };

    return (
        <div className="appointments-page-v4 sj-roster-page">
            {!showDoctorForm ? (
                <>
                    <p className="sj-roster-subtitle">
                        Active duty roster · {doctors.length} providers · Live clinic status
                    </p>

                    {/* Top KPI Strip */}
                    <section className="sj-roster-kpi-card" aria-label="Roster summary metrics">
                        <div className="sj-roster-kpi">
                            <span className="sj-roster-kpi-icon" aria-hidden="true">
                                <Users size={18} />
                            </span>
                            <div className="sj-roster-kpi-body">
                                <span className="sj-roster-kpi-label">Active Staff On Duty</span>
                                <div className="sj-roster-kpi-val-row">
                                    <strong>{onDutyDoctors.length}</strong>
                                    <span className="sj-kpi-chip is-ok">{dutyPct}% on duty</span>
                                </div>
                            </div>
                        </div>

                        <div className="sj-roster-kpi">
                            <span className="sj-roster-kpi-icon" aria-hidden="true">
                                <Activity size={18} />
                            </span>
                            <div className="sj-roster-kpi-body">
                                <span className="sj-roster-kpi-label">Active Directory</span>
                                <div className="sj-roster-kpi-val-row">
                                    <strong>{activeProfilesCount}</strong>
                                    <span className="sj-kpi-chip is-ok">{activeProfilesCount}/{doctors.length} active</span>
                                </div>
                            </div>
                        </div>

                        <div className="sj-roster-kpi">
                            <span className="sj-roster-kpi-icon" aria-hidden="true">
                                <CalendarIcon size={18} />
                            </span>
                            <div className="sj-roster-kpi-body">
                                <span className="sj-roster-kpi-label">Waiting Queue</span>
                                <div className="sj-roster-kpi-val-row">
                                    <strong>{totalWaitingQueue}</strong>
                                    <span className="sj-kpi-chip is-ok">Live OPD</span>
                                </div>
                            </div>
                        </div>

                        <div className="sj-roster-kpi">
                            <span className="sj-roster-kpi-icon" aria-hidden="true">
                                <Shield size={18} />
                            </span>
                            <div className="sj-roster-kpi-body">
                                <span className="sj-roster-kpi-label">Delayed / Away</span>
                                <div className="sj-roster-kpi-val-row">
                                    <strong>{delayedOrAwayDoctors.length}</strong>
                                    <span className={`sj-kpi-chip ${delayedOrAwayDoctors.length > 0 ? 'is-warn' : 'is-ok'}`}>
                                        {delayedOrAwayDoctors.length > 0 ? 'Needs review' : 'All clear'}
                                    </span>
                                </div>
                            </div>
                        </div>
                    </section>

                    {/* Segmented Tabs + Search + CTA Toolbar */}
                    <div className="sj-roster-toolbar">
                        <div className="sj-seg-tabs" role="tablist" aria-label="Roster filter views">
                            <button
                                type="button"
                                role="tab"
                                aria-selected={rosterTab === 'on_duty'}
                                className={`sj-seg-tab ${rosterTab === 'on_duty' ? 'is-active' : ''}`}
                                onClick={() => setRosterTab('on_duty')}
                            >
                                <span>On Duty</span>
                                <span className="sj-seg-count">{onDutyDoctors.length}</span>
                            </button>
                            <button
                                type="button"
                                role="tab"
                                aria-selected={rosterTab === 'directory'}
                                className={`sj-seg-tab ${rosterTab === 'directory' ? 'is-active' : ''}`}
                                onClick={() => setRosterTab('directory')}
                            >
                                <span>Directory</span>
                                <span className="sj-seg-count">{doctors.length}</span>
                            </button>
                            <button
                                type="button"
                                role="tab"
                                aria-selected={rosterTab === 'attention'}
                                className={`sj-seg-tab ${rosterTab === 'attention' ? 'is-active' : ''}`}
                                onClick={() => setRosterTab('attention')}
                            >
                                <span>Delayed / Away</span>
                                <span className="sj-seg-count">{delayedOrAwayDoctors.length}</span>
                            </button>
                        </div>

                        <div className="sj-roster-actions">
                            <div className="sj-roster-search">
                                <Search size={14} aria-hidden="true" />
                                <label htmlFor="sj-roster-search-input" className="sr-only">
                                    Find doctor, speciality, or ID
                                </label>
                                <input
                                    id="sj-roster-search-input"
                                    type="search"
                                    value={rosterSearch}
                                    onChange={(e) => setRosterSearch(e.target.value)}
                                    placeholder="Find doctor, speciality, ID..."
                                />
                            </div>
                            <button
                                type="button"
                                className="sj-roster-filter-btn"
                                onClick={fetchDoctorsData}
                                aria-label="Sync roster data"
                            >
                                <RotateCw size={14} aria-hidden="true" className={loading ? 'spinning' : ''} />
                                <span>Sync</span>
                            </button>
                            {!isDoctor && (
                                <button
                                    type="button"
                                    className="sj-roster-add-btn"
                                    onClick={openCreate}
                                >
                                    <Plus size={15} strokeWidth={2.4} aria-hidden="true" />
                                    <span>Add Doctor</span>
                                </button>
                            )}
                        </div>
                    </div>

                    {/* Main Roster Table Card */}
                    <section className="sj-roster-table-card" aria-label="Doctor directory and availability">
                        <div className="sj-roster-card-head">
                            <div>
                                <h2>Clinician Directory &amp; Availability</h2>
                                <p>Provider profiles, qualifications, live queue load, and duty status</p>
                            </div>
                            <button
                                type="button"
                                className="sj-roster-export-btn"
                                onClick={handleExportRosterCsv}
                            >
                                <Download size={14} aria-hidden="true" />
                                <span>Export Roster CSV</span>
                            </button>
                        </div>

                        {loading ? (
                            <div className="modal-loading" style={{ height: '240px' }}>
                                <RefreshCw size={24} aria-hidden="true" className="spinning" />
                                <p>Loading doctors...</p>
                            </div>
                        ) : filteredRoster.length === 0 ? (
                            <div className="doc-empty">
                                <User size={36} aria-hidden="true" style={{ opacity: 0.35, marginBottom: 'var(--space-2)' }} />
                                <p>No providers match the selected filter.</p>
                            </div>
                        ) : (
                            <div className="sj-roster-table-wrap">
                                <table className="sj-roster-table">
                                    <thead>
                                        <tr>
                                            <th>Provider Name</th>
                                            <th>Speciality</th>
                                            <th>Qualification &amp; Exp</th>
                                            <th>Queue / ETA</th>
                                            <th>Duty Status</th>
                                            <th style={{ textAlign: 'right' }}>Action</th>
                                        </tr>
                                    </thead>
                                    <tbody>
                                        {filteredRoster.map((doc) => {
                                            const status = getDocStatus(doc);
                                            const queue = getDocQueue(doc);
                                            const eta = getDocEta(doc);
                                            const pill = getRosterPill(status);
                                            return (
                                                <tr key={doc.doctor_id} onClick={() => openHub(doc)}>
                                                    <td>
                                                        <div className="sj-provider-cell">
                                                            <strong>{doc.name}</strong>
                                                            <span>{doc.doctor_id}</span>
                                                        </div>
                                                    </td>
                                                    <td>{doc.speciality || 'General Medicine'}</td>
                                                    <td>
                                                        <div className="sj-qual-cell">
                                                            <span>{doc.qualification || 'MBBS'}</span>
                                                            {doc.experience && <small>{doc.experience}</small>}
                                                        </div>
                                                    </td>
                                                    <td className="sj-num-cell">
                                                        {queue > 0 ? `${queue} waiting` : 'Queue empty'}
                                                        {eta !== undefined && eta !== null ? ` · ETA ${eta}m` : ''}
                                                    </td>
                                                    <td>
                                                        <span className={`sj-status-chip ${pill.cls}`}>{pill.label}</span>
                                                    </td>
                                                    <td style={{ textAlign: 'right' }} onClick={(e) => e.stopPropagation()}>
                                                        <div className="sj-row-actions">
                                                            {status === 'PRESENT' ? (
                                                                <button
                                                                    type="button"
                                                                    className="sj-verified-btn"
                                                                    onClick={() => openHub(doc)}
                                                                >
                                                                    <CheckCircle2 size={14} aria-hidden="true" />
                                                                    Manage
                                                                </button>
                                                            ) : (
                                                                <button
                                                                    type="button"
                                                                    className="sj-action-green-btn"
                                                                    onClick={() => openHub(doc)}
                                                                >
                                                                    Manage
                                                                </button>
                                                            )}
                                                            {isSuperAdmin && (
                                                                <button
                                                                    type="button"
                                                                    className="sj-icon-trash-btn"
                                                                    onClick={() => removeDoctor(doc.doctor_id)}
                                                                    aria-label={`Delete ${doc.name}`}
                                                                    title="Delete profile"
                                                                >
                                                                    <Trash2 size={14} aria-hidden="true" />
                                                                </button>
                                                            )}
                                                        </div>
                                                    </td>
                                                </tr>
                                            );
                                        })}
                                    </tbody>
                                </table>
                            </div>
                        )}
                    </section>
                </>
            ) : viewingHubDoc ? (
                <div className="doc-hub-premium">
                    <aside className="doc-hub-sidebar">
                        <button className="d-back-btn d-top-actions" onClick={() => { setViewingHubDoc(null); setEditingId(''); setShowDoctorForm(false); setIsEditingProfile(false); }}>
                            <ArrowLeft size={16} /> Back
                        </button>

                        <div className={`d-avatar-ring ${statusForm.status}`}>
                            <div className="d-avatar-inner">{doctorForm.name ? doctorForm.name.charAt(0).toUpperCase() : 'D'}</div>
                            <div className={`d-status-badge ${statusForm.status}`}>
                                <div className="d-status-dot"></div>
                                {prettyStatus(statusForm.status)}
                            </div>
                        </div>

                        {!isEditingProfile ? (
                            <div className="d-identity-info">
                                <h2>{doctorForm.name || 'New Doctor'}</h2>
                                <h3>{doctorForm.speciality}</h3>
                                <div style={{ display: 'flex', gap: 'var(--space-1)', justifyContent: 'center', marginBottom: 'var(--space-5)', flexWrap: 'wrap' }}>
                                    <span className="d-chip">{doctorForm.qualification || 'MBBS'}</span>
                                    <span className="d-chip">{doctorForm.experience || 'New'}</span>
                                </div>
                                <button className="d-btn d-btn-outline" onClick={() => setIsEditingProfile(true)}>
                                    <Edit2 size={16} /> Edit Profile
                                </button>
                            </div>
                        ) : (
                            <form className="d-identity-form" onSubmit={(e) => { saveDoctor(e).then(() => { setIsEditingProfile(false); showToast("Profile Updated successfully"); }); }}>
                                <div className="d-input-group">
                                    <label>Full Name</label>
                                    <input required value={doctorForm.name} onChange={e => setDoctorForm({ ...doctorForm, name: e.target.value })} />
                                </div>
                                <div className="d-input-group">
                                    <label>Speciality</label>
                                    <input required value={doctorForm.speciality} onChange={e => setDoctorForm({ ...doctorForm, speciality: e.target.value })} />
                                </div>
                                <div className="d-input-group">
                                    <label>Qualification</label>
                                    <input value={doctorForm.qualification} onChange={e => setDoctorForm({ ...doctorForm, qualification: e.target.value })} />
                                </div>
                                <div className="d-input-group">
                                    <label>Experience</label>
                                    <input value={doctorForm.experience} onChange={e => setDoctorForm({ ...doctorForm, experience: e.target.value })} />
                                </div>
                                <button type="submit" className="d-btn d-btn-primary" style={{ width: '100%', marginTop: '0.5rem' }}>
                                    Save Changes
                                </button>
                                <button type="button" className="d-btn d-btn-outline" onClick={() => setIsEditingProfile(false)}>
                                    Cancel
                                </button>
                            </form>
                        )}
                    </aside>

                    <main className="doc-hub-main">
                        {/* Section 2: Live Operational Controls */}
                        <div className="d-card">
                            <div className="d-card-header">
                                <div className="d-card-title"><Activity size={18} aria-hidden="true" /> Live operational controls</div>
                            </div>

                            <div className="d-status-controls">
                                {STATUS_OPTIONS.map(s => (
                                    <button
                                        key={s}
                                        className={`d-status-btn ${s} ${statusForm.status === s ? 'active' : ''}`}
                                        onClick={() => {
                                            setStatusForm({ ...statusForm, status: s });
                                            if (editingId) {
                                                runAvailabilityAction(() => patchDoctorAvailabilityStatus(editingId, { status: s }), `Status set to ${prettyStatus(s)}`).then(() => showToast(`Status updated to ${prettyStatus(s)}`));
                                            }
                                        }}
                                    >
                                        {{
                                            'PRESENT': <CheckCircle2 size={24} />,
                                            'LATE': <Clock3 size={24} />,
                                            'ABSENT': <X size={24} />,
                                            'ON_LEAVE': <User size={24} />
                                        }[s]}
                                        {prettyStatus(s)}
                                    </button>
                                ))}
                            </div>

                            <div className="d-delay-panel">
                                <div className="d-delay-box border-right">
                                    <label>Broadcast Dynamic Delay</label>
                                    <div className="d-delay-row">
                                        <input type="number" placeholder="Min" value={etaForm.eta_minutes} onChange={e => setEtaForm({ ...etaForm, eta_minutes: e.target.value })} style={{ width: '80px' }} />
                                        <button className="d-btn d-btn-primary" onClick={() => {
                                            if (editingId) {
                                                runAvailabilityAction(() => patchDoctorAvailabilityEta(editingId, { eta_minutes: Number(etaForm.eta_minutes) }), 'Delay broadcasted').then(() => showToast(`Waiting patients notified of ${etaForm.eta_minutes} min delay`));
                                            }
                                        }}>Notify Delay</button>
                                    </div>
                                </div>
                                <div className="d-delay-box">
                                    <label>Today's Start Time Override</label>
                                    <div className="d-delay-row">
                                        <input type="time" value={etaForm.eta_time} onChange={e => setEtaForm({ ...etaForm, eta_time: e.target.value })} />
                                        <button className="d-btn d-btn-primary" onClick={() => {
                                            if (editingId && etaForm.eta_time) {
                                                runAvailabilityAction(() => setTodayStartTime({ doctor_id: editingId, start_time: etaForm.eta_time, notify_patients: true }), 'Start time updated and patients notified').then(() => showToast(`Today's start time set to ${etaForm.eta_time}`));
                                            }
                                        }}>Set & Notify</button>
                                    </div>
                                </div>
                            </div>

                            <div style={{ paddingTop: 'var(--space-4)', marginTop: 'var(--space-4)', borderTop: '1px solid var(--border-subtle)', display: 'flex', justifyContent: 'center' }}>
                                <button
                                    type="button"
                                    className="d-btn d-btn-outline"
                                    style={{ width: '100%' }}
                                    onClick={() => {
                                        if (editingId) {
                                            runAvailabilityAction(() => notifyPatientsOfTime({ doctor_id: editingId }), 'Patient notifications triggered').then(() => showToast('All waiting patients have been notified of their current slots'));
                                        }
                                    }}
                                >
                                    <Bell size={15} aria-hidden="true" /> Sync waiting patient notifications
                                </button>
                            </div>
                        </div>

                        {/* Section 3: Calendar */}
                        <div className="d-card">
                            <div className="d-card-header">
                                <div className="d-card-title"><CalendarIcon size={18} aria-hidden="true" /> Session schedule</div>
                                <button type="button" className="d-btn d-btn-primary" onClick={(e) => { saveDoctor(e).then(() => showToast('Schedule saved successfully')); }}>Save changes</button>
                            </div>

                            <h4 style={{ marginBottom: 'var(--space-3)', color: 'var(--fg-muted)', fontSize: 'var(--font-size-xs)', fontWeight: 600 }}>Weekly recurring schedule</h4>
                            <div className="d-calendar" style={{ marginBottom: 'var(--space-5)' }}>
                                {['monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday', 'sunday'].map((day) => {
                                    const dayConf = weeklyConfig?.[day] || { is_active: false, start_time: '10:00', online_limit: 0 };
                                    const isActive = dayConf.is_active;
                                    return (
                                        <div key={day} className={`d-cal-tile ${isActive ? 'active-bg' : 'absent-bg'}`} style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-2)', padding: 'var(--space-3) var(--space-1)', cursor: 'default', minHeight: 'auto' }}>
                                            <div className="sj-doc-day-label">{day.substring(0, 3)}</div>

                                            <select
                                                className={isActive ? 'PRESENT' : 'ABSENT'}
                                                value={isActive ? 'PRESENT' : 'ABSENT'}
                                                onChange={(e) => setWeeklyConfig(prev => ({ ...prev, [day]: { ...prev[day], is_active: e.target.value === 'PRESENT' } }))}
                                                style={{ width: '90%', padding: '0.4rem', borderRadius: '0.4rem', border: isActive ? '1px solid #10b981' : '1px solid #fecaca', fontSize: '0.8rem', fontWeight: 'bold', background: '#fff', color: isActive ? '#10b981' : '#f43f5e', margin: '0 auto', cursor: 'pointer' }}
                                            >
                                                <option value="PRESENT">Present</option>
                                                <option value="ABSENT">Absent</option>
                                            </select>

                                            <div style={{ width: '90%', margin: '0 auto', display: 'flex', flexDirection: 'column', gap: '0.2rem', alignItems: 'flex-start' }}>
                                                <label style={{ fontSize: '0.65rem', fontWeight: 600, color: '#64748b' }}>Approx Appointment time</label>
                                                <input
                                                    type="time"
                                                    value={dayConf.start_time || '10:00'}
                                                    onChange={e => setWeeklyConfig(prev => ({ ...prev, [day]: { ...prev[day], start_time: e.target.value } }))}
                                                    disabled={!isActive}
                                                    style={{ width: '100%', padding: '0.4rem', borderRadius: '0.4rem', border: '1px solid #cbd5e1', fontFamily: 'DM Mono, monospace', fontSize: '0.85rem', background: '#fff' }}
                                                />
                                            </div>

                                            <div style={{ width: '90%', margin: '0 auto', display: 'flex', flexDirection: 'column', gap: '0.2rem', alignItems: 'flex-start' }}>
                                                <label style={{ fontSize: '0.65rem', fontWeight: 600, color: '#64748b' }}>Limit</label>
                                                <input
                                                    type="number"
                                                    value={dayConf.online_limit || 0}
                                                    onChange={e => setWeeklyConfig(prev => ({ ...prev, [day]: { ...prev[day], online_limit: parseInt(e.target.value) || 0 } }))}
                                                    disabled={!isActive}
                                                    style={{ width: '100%', padding: '0.4rem', borderRadius: '0.4rem', border: '1px solid #cbd5e1', fontFamily: 'DM Mono, monospace', fontSize: '0.85rem', background: '#fff' }}
                                                />
                                            </div>
                                        </div>
                                    )
                                })}
                            </div>

                            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1rem' }}>
                                <h4 style={{ margin: 0, color: '#475569', fontSize: '0.85rem', textTransform: 'uppercase' }}>Monthly Calendar View</h4>
                                <div style={{ display: 'flex', gap: '0.5rem', alignItems: 'center' }}>
                                    <button className="d-btn d-btn-outline" style={{ padding: '0.2rem 0.5rem', borderColor: '#e2e8f0', color: '#475569' }} onClick={() => setCalendarMonth(new Date(calendarMonth.getFullYear(), calendarMonth.getMonth() - 1, 1))}><ChevronLeft size={16} /></button>
                                    <span style={{ color: '#0f1b35', fontWeight: 'bold', minWidth: '100px', textAlign: 'center', fontFamily: 'DM Mono, monospace' }}>{calendarMonth.toLocaleString('default', { month: 'short', year: 'numeric' })}</span>
                                    <button className="d-btn d-btn-outline" style={{ padding: '0.2rem 0.5rem', borderColor: '#e2e8f0', color: '#475569' }} onClick={() => setCalendarMonth(new Date(calendarMonth.getFullYear(), calendarMonth.getMonth() + 1, 1))}><ChevronRight size={16} /></button>
                                    <button className="d-btn d-btn-outline" onClick={() => setCalendarMonth(new Date())} style={{ padding: '0.2rem 0.5rem', borderColor: '#e2e8f0', color: '#475569', fontSize: '0.75rem', fontWeight: 600 }}>Today</button>
                                </div>
                            </div>
                            <div className="d-calendar">
                                {['MON', 'TUE', 'WED', 'THU', 'FRI', 'SAT', 'SUN'].map(day => (
                                    <div key={day} style={{ textAlign: 'center', fontWeight: '700', color: '#64748b', fontSize: '0.8rem', paddingBottom: '0.5rem' }}>{day}</div>
                                ))}
                                {/* Add empty placeholders for days before the start of the month */}
                                {Array.from({ length: (calendarDays[0].getDay() === 0 ? 6 : calendarDays[0].getDay() - 1) }).map((_, i) => (
                                    <div key={`empty-${i}`} />
                                ))}
                                {calendarDays.map((d, i) => {
                                    const dayName = DAY_NAMES[d.getDay() === 0 ? 6 : d.getDay() - 1] || 'monday';
                                    const baseDayConf = weeklyConfig?.[dayName] || { is_active: false, online_limit: 0, start_time: '10:00' };

                                    const isPast = d.setHours(0, 0, 0, 0) < new Date().setHours(0, 0, 0, 0);
                                    const dateKey = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;

                                    const histRecord = isPast ? doctorHistory?.history?.find(h => h.date && h.date.substring(0, 10) === dateKey) : null;
                                    const override = dateOverrides.find(o => o.date && toIsoDate(o.date) === dateKey);

                                    const isActive = isPast
                                        ? (!!histRecord && histRecord.status !== 'ABSENT')
                                        : (override ? !override.is_holiday : baseDayConf.is_active);

                                    const limit = isPast
                                        ? (histRecord?.visit_count || histRecord?.patients || 0)
                                        : (override ? override.online_limit : baseDayConf.online_limit) || 0;

                                    const startTime = override ? override.start_time : baseDayConf.start_time;

                                    return (
                                        <div key={i} className={`d-cal-tile ${isActive ? 'active-bg' : 'absent-bg'}`} style={{ opacity: isPast ? 0.6 : 1, cursor: isPast ? 'default' : 'pointer' }} onClick={() => !isPast && setShowCalModal({ date: d, dayName, conf: { is_active: isActive, online_limit: limit, start_time: startTime } })}>
                                            <div className="d-cal-date">{d.getDate()}</div>
                                            <div className="d-cal-day">{d.toLocaleDateString('en-US', { month: 'short' })}</div>
                                            {isActive && limit > 0 && <div className="d-cal-badge" style={{ background: isPast || !!override ? '#64748b' : '#3b82f6' }}>{limit}</div>}
                                        </div>
                                    )
                                })}
                            </div>
                        </div>

                        {/* Section 4: Insights Strip */}
                        {editingId && (
                            <div className="d-insights-grid">
                                <div className="d-insight-card">
                                    <div className="d-insight-icon"><Activity size={20} /></div>
                                    <div className="d-insight-val">{doctorHistory?.summary?.total_days || 0}</div>
                                    <div className="d-insight-label">Total Sessions</div>
                                    <div className="d-trend-up"><TrendingUp size={14} /> +12%</div>
                                </div>
                                <div className="d-insight-card">
                                    <div className="d-insight-icon" style={{ color: '#10b981', background: '#ecfdf5' }}><Users size={20} /></div>
                                    <div className="d-insight-val">{doctorHistory?.summary?.total_patients || 0}</div>
                                    <div className="d-insight-label">Patient Base</div>
                                    <div className="d-trend-up"><TrendingUp size={14} /> +5%</div>
                                </div>
                                <div className="d-insight-card">
                                    <div className="d-insight-icon" style={{ color: '#f59e0b', background: '#fffbeb' }}><CheckCircle2 size={20} /></div>
                                    <div className="d-insight-val">{doctorHistory?.summary?.avg_patients_per_day || 0}</div>
                                    <div className="d-insight-label">Avg Attendance</div>
                                </div>
                                <div className="d-insight-card">
                                    <div className="d-insight-icon" style={{ color: '#f43f5e', background: '#fef2f2' }}><TrendingUp size={20} /></div>
                                    <div className="d-insight-val">{doctorHistory?.summary?.max_patients || doctorHistory?.summary?.peak_attendance || 0}</div>
                                    <div className="d-insight-label">Peak Inflow</div>
                                </div>
                            </div>
                        )}

                        {/* Section 5: Session Breakdown Table */}
                        {editingId && doctorHistory?.history && doctorHistory.history.length > 0 && (
                            <div className="d-card" style={{ padding: '0', overflow: 'hidden' }}>
                                <div className="d-card-header" style={{ padding: '1.5rem', marginBottom: 0, borderBottom: '1px solid #e2e8f0' }}>
                                    <div className="d-card-title"><History size={20} color="#3b82f6" /> Session Breakdown</div>
                                </div>
                                <div className="d-table-wrapper" style={{ border: 'none', borderRadius: 0 }}>
                                    <table className="d-table">
                                        <thead>
                                            <tr>
                                                <th>Date</th>
                                                <th>Session Status</th>
                                                <th>Patients Served</th>
                                                <th>Completion Rate</th>
                                                <th>Action</th>
                                            </tr>
                                        </thead>
                                        <tbody>
                                            {doctorHistory.history.map((row, idx) => {
                                                const compRate = Math.min(100, Math.round(((row.visit_count || 0) / 20) * 100));
                                                const isCompleted = row.status === 'COMPLETED';
                                                return (
                                                    <tr key={idx}>
                                                        <td style={{ fontFamily: 'DM Mono', fontWeight: 500 }}>{row.date ? new Date(row.date).toLocaleDateString() : 'Unknown'}</td>
                                                        <td>
                                                            <span className={`d-chip ${isCompleted ? 'COMPLETED' : 'INCOMPLETE'}`}>
                                                                {isCompleted ? 'Completed' : 'Incomplete'}
                                                            </span>
                                                        </td>
                                                        <td style={{ fontFamily: 'DM Mono', fontWeight: 700, textAlign: 'center' }}>{row.visit_count || row.patients || 0}</td>
                                                        <td>
                                                            <div className="d-progress-wrap">
                                                                <div className="d-progress-bg"><div className={`d-progress-fill ${isCompleted ? 'green' : 'orange'}`} style={{ width: `${compRate}%` }}></div></div>
                                                                <span style={{ fontFamily: 'DM Mono', fontSize: '0.75rem', fontWeight: 600 }}>{compRate}%</span>
                                                            </div>
                                                        </td>
                                                        <td>
                                                            <button type="button" className="d-btn d-btn-outline" style={{ padding: '4px 12px', fontSize: 'var(--font-size-xs)' }}>View</button>
                                                        </td>
                                                    </tr>
                                                )
                                            })}
                                        </tbody>
                                    </table>
                                </div>
                            </div>
                        )}
                    </main>

                    {toastMsg && (
                        <div className="d-toast" role="status" aria-live="polite">
                            <CheckCircle2 size={18} aria-hidden="true" />
                            {toastMsg}
                        </div>
                    )}

                    {showCalModal && (
                        <div className="d-modal-overlay" onClick={() => setShowCalModal(null)}>
                            <div className="d-modal-content" onClick={e => e.stopPropagation()}>
                                <h3>Edit Override for {showCalModal.date.toLocaleDateString()}</h3>
                                <p style={{ fontSize: '0.8rem', color: '#64748b', marginBottom: '1.5rem' }}>Changes made here apply only to this specific date.</p>
                                <div className="d-input-group" style={{ marginBottom: '1rem' }}>
                                    <label>Status</label>
                                    <select
                                        value={showCalModal.conf?.is_active ? 'PRESENT' : 'ABSENT'}
                                        onChange={e => {
                                            const isActive = e.target.value === 'PRESENT';
                                            setShowCalModal({ ...showCalModal, conf: { ...showCalModal.conf, is_active: isActive } });
                                        }}
                                        style={{ color: '#0f1b35', background: '#f8fafc', borderColor: '#e2e8f0' }}
                                    >
                                        <option value="PRESENT">Present</option>
                                        <option value="ABSENT">Absent</option>
                                    </select>
                                </div>
                                <div className="d-input-group" style={{ marginBottom: '1rem' }}>
                                    <label>Approx Appointment time</label>
                                    <input
                                        type="time"
                                        value={showCalModal.conf?.start_time || '10:00'}
                                        onChange={e => {
                                            const st = e.target.value;
                                            setShowCalModal({ ...showCalModal, conf: { ...showCalModal.conf, start_time: st } });
                                        }}
                                        style={{ color: '#0f1b35', background: '#f8fafc', borderColor: '#e2e8f0' }}
                                        disabled={!showCalModal.conf?.is_active}
                                    />
                                </div>
                                <div className="d-input-group">
                                    <label>Online Limit</label>
                                    <input
                                        type="number"
                                        value={showCalModal.conf?.online_limit || 0}
                                        onChange={e => {
                                            const lim = parseInt(e.target.value) || 0;
                                            setShowCalModal({ ...showCalModal, conf: { ...showCalModal.conf, online_limit: lim } });
                                        }}
                                        style={{ color: '#0f1b35', background: '#f8fafc', borderColor: '#e2e8f0' }}
                                        disabled={!showCalModal.conf?.is_active}
                                    />
                                </div>
                                <div className="d-modal-actions">
                                    <button className="d-btn d-btn-outline" onClick={() => setShowCalModal(null)} style={{ color: '#64748b', borderColor: '#e2e8f0' }}>Cancel</button>
                                    <button className="d-btn d-btn-primary" onClick={async () => {
                                        // Generate the new override object for this specific date
                                        const dateKey = toIsoDate(showCalModal.date);
                                        const newOverride = {
                                            date: dateKey,
                                            is_holiday: !showCalModal.conf.is_active,
                                            start_time: showCalModal.conf.start_time,
                                            online_limit: showCalModal.conf.online_limit,
                                            total_tokens: showCalModal.conf.online_limit,
                                            walkin_limit: 0
                                        };

                                        // Remove any existing override for this same date so we don't duplicate
                                        const updatedOverrides = dateOverrides.filter(o => o.date && toIsoDate(o.date) !== dateKey);
                                        updatedOverrides.push(newOverride);

                                        try {
                                            await updateTokenConfig({
                                                doctor_id: editingId,
                                                weekly_config: weeklyConfig,
                                                date_overrides: updatedOverrides
                                            });
                                            showToast(`Date Override saved successfully`);
                                            setDateOverrides(updatedOverrides);
                                            setShowCalModal(null);
                                        } catch (e) {
                                            setError(e.response?.data?.message || 'Failed to save override');
                                        }
                                    }}>Save Override</button>
                                </div>
                            </div>
                        </div>
                    )}
                </div>
            ) : null}

            {!!error && (
                <div className="doc-alert doc-alert-error">
                    <AlertCircle size={18} />
                    <span>{error}</span>
                    <button onClick={() => setError('')}><X size={14} /></button>
                </div>
            )}
            {!!success && (
                <div className="doc-alert doc-alert-success">
                    <CheckCircle2 size={18} />
                    <span>{success}</span>
                    <button onClick={() => setSuccess('')}><X size={14} /></button>
                </div>
            )}
        </div>
    );
};

export default Doctors;
