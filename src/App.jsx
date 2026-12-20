import React, { useState, useEffect, useRef, lazy, Suspense } from 'react';
import { BrowserRouter as Router, Routes, Route, Link, useLocation, useNavigate, Navigate } from 'react-router-dom';
import './compact-theme.css';
import './sanjeevani-theme.css';
import {
    Home,
    Activity,
    Calendar,
    Users,
    Settings as SettingsIcon,
    Clock,
    Bell,
    Search,
    LogOut,
    MessageCircle,
    Stethoscope,
    Shield,
    TrendingUp,
    Link as LinkIcon,
    Copy,
    Check,
    X,
    Loader2,
    Menu,
    Clipboard as ClipboardIcon,
    BookOpen,
    ChevronDown,
    PanelLeft,
    LayoutGrid,
    Plus,
    LifeBuoy,
    Sparkles
} from 'lucide-react';

// Lazy load page components
const AIChat = lazy(() => import('./pages/AIChat'));
const Dashboard = lazy(() => import('./pages/Dashboard'));
const Appointments = lazy(() => import('./pages/Appointments'));
const Patients = lazy(() => import('./pages/Patients'));

const Login = lazy(() => import('./pages/Login'));
const Settings = lazy(() => import('./pages/Settings'));
const PublicRegister = lazy(() => import('./pages/PublicRegister'));
const BotInteractions = lazy(() => import('./pages/BotInteractions'));
const Doctors = lazy(() => import('./pages/Doctors'));
const Admins = lazy(() => import('./pages/Admins'));
const QueueDisplay = lazy(() => import('./pages/QueueDisplay'));
const Notifications = lazy(() => import('./pages/Notifications'));
const ClinicDisplay = lazy(() => import('./pages/ClinicDisplay'));
const Feedback = lazy(() => import('./pages/Feedback'));
const FeedbackReports = lazy(() => import('./pages/FeedbackReports'));
const Analytics = lazy(() => import('./pages/Analytics'));
const ClinicalEntry = lazy(() => import('./pages/ClinicalEntry'));
const ClinicalTemplates = lazy(() => import('./pages/ClinicalTemplates'));


import { hasPermission, getUser, getToken } from './utils/auth';
import { removeSalutation } from './utils/formatters';
import NotificationDropdown from './components/NotificationDropdown';
import { getNotifications, scheduleReminder, getDoctors, searchPatients } from './api';

const MobileNav = () => {
    const location = useLocation();

    const navItems = [
        { name: 'Appointment', path: '/appointments', icon: Calendar, permission: 'view_appointments' },
        { name: 'Patients', path: '/patients', icon: Users, permission: 'view_patients' },
        { name: 'Settings', path: '/settings', icon: SettingsIcon, permission: 'view_settings' },
    ].filter(item => hasPermission(item.permission));

    return (
        <nav className="mobile-bottom-nav" aria-label="Quick mobile navigation">
            {navItems.map((item) => {
                const isActive = location.pathname === item.path;
                return (
                    <Link
                        key={item.name}
                        to={item.path}
                        className={`mobile-nav-item ${isActive ? 'active' : ''}`}
                        aria-current={isActive ? 'page' : undefined}
                    >
                        <item.icon size={20} aria-hidden="true" />
                        <span>{item.name}</span>
                    </Link>
                );
            })}
        </nav>
    );
};


const ROUTE_TITLES = {
    '/': 'AI Chat',
    '/ai-chat': 'AI Chat',
    '/dashboard': 'Dashboard',
    '/queue': 'Patient Flow',
    '/appointments': 'Scheduling',
    '/bot-interactions': 'Message',
    '/patients': 'Patients',
    '/doctors': 'Staff & Clinical Roster',
    '/clinical-entry': 'E-prescription',
    '/templates': 'Clinical Templates',
    '/analytics': 'Analytics',
    '/notifications': 'Notifications',
    '/feedback': 'Feedback',
    '/settings': 'Settings',
    '/admins': 'Admins'
};

const Sidebar = ({ onLogout, isCollapsed, onToggleCollapse, isMobileMenuOpen, onMobileClose, unreadCount, onOpenReminder }) => {
    const location = useLocation();
    const user = getUser();
    const displayName = removeSalutation(user.full_name || user.username || 'Admin');
    const [showBrandMenu, setShowBrandMenu] = useState(false);

    const operationsItems = [
        { name: 'Dashboard', path: '/dashboard', icon: Home, permission: 'view_dashboard' },
        { name: 'Patient Flow', path: '/queue', icon: Activity, permission: 'view_queue' },
        { name: 'Scheduling', path: '/appointments', icon: Calendar, permission: 'view_appointments' },
        { name: 'Message', path: '/bot-interactions', icon: MessageCircle, permission: 'view_bot_hub', badge: unreadCount > 0 ? unreadCount : null },
    ].filter(item => hasPermission(item.permission));

    const aiItems = [
        { name: 'Sanjeevani AI', path: '/', matchPaths: ['/', '/ai-chat'], icon: MessageCircle, isAi: true },
    ];

    const recordItems = [
        { name: 'Patients', path: '/patients', icon: Users, permission: 'view_patients' },
        { name: 'Doctors', path: '/doctors', icon: Stethoscope, permission: 'view_doctors' },
        { name: 'E-prescription', path: '/clinical-entry', icon: ClipboardIcon, permission: 'view_mrd' },
        { name: 'Templates', path: '/templates', icon: BookOpen, permission: 'view_settings' },
        { name: 'Analytics', path: '/analytics', icon: TrendingUp, permission: 'view_reports' },
    ].filter(item => hasPermission(item.permission));

    const footerItems = [
        { name: 'Help', path: '/notifications', icon: LifeBuoy, permission: 'view_notifications' },
        { name: 'Settings', path: '/settings', icon: SettingsIcon, permission: 'view_settings' },
    ].filter(item => hasPermission(item.permission));

    useEffect(() => {
        if (isMobileMenuOpen && onMobileClose) {
            onMobileClose();
        }
    }, [location.pathname]);

    const renderNavItem = (item) => {
        const isActive = item.matchPaths
            ? item.matchPaths.includes(location.pathname)
            : location.pathname === item.path;
        return (
            <li key={item.name}>
                <Link
                    to={item.path}
                    className={`sj-nav-item ${isActive ? 'is-active' : ''} ${item.isAi ? 'is-ai-pill' : ''}`}
                    aria-current={isActive ? 'page' : undefined}
                    title={item.name}
                >
                    <item.icon size={17} strokeWidth={1.85} className="sj-nav-icon" aria-hidden="true" />
                    {!isCollapsed && <span className="sj-nav-label">{item.name}</span>}
                    {!isCollapsed && item.badge && (
                        <span className="sj-nav-badge" aria-label={`${item.badge} unread`}>{item.badge}</span>
                    )}
                </Link>
            </li>
        );
    };

    return (
        <>
            {isMobileMenuOpen && <div className="mobile-sidebar-overlay" onClick={onMobileClose} aria-hidden="true"></div>}
            <nav
                aria-label="Primary clinic navigation"
                className={`sidebar sj-sidebar ${isCollapsed ? 'collapsed' : ''} ${isMobileMenuOpen ? 'mobile-open' : ''}`}
            >
                <div className="sj-sidebar-top">
                    <div className="sj-brand-wrap">
                        <button
                            type="button"
                            className="sj-brand-trigger"
                            onClick={() => setShowBrandMenu(v => !v)}
                            aria-expanded={showBrandMenu}
                            aria-label="Sanjeevani workspace menu"
                        >
                            <span className="sj-brand-badge" aria-hidden="true">
                                <Plus size={14} strokeWidth={3} />
                            </span>
                            {!isCollapsed && (
                                <>
                                    <span className="sj-brand-name">Sanjeevani</span>
                                    <ChevronDown size={14} className="sj-brand-chevron" aria-hidden="true" />
                                </>
                            )}
                        </button>
                        {showBrandMenu && (
                            <div className="sj-popover sj-brand-menu" role="menu">
                                <div className="sj-popover-header">
                                    <strong>{displayName}</strong>
                                    <span>{user.role || 'Staff'}</span>
                                </div>
                                <button type="button" role="menuitem" className="sj-popover-item" onClick={() => { setShowBrandMenu(false); onOpenReminder(); }}>
                                    <Clock size={14} aria-hidden="true" />
                                    Schedule reminder
                                </button>
                                <button type="button" role="menuitem" className="sj-popover-item" onClick={onLogout}>
                                    <LogOut size={14} aria-hidden="true" />
                                    Sign out
                                </button>
                            </div>
                        )}
                    </div>
                    <button
                        type="button"
                        className="sj-collapse-btn mobile-hide"
                        onClick={onToggleCollapse}
                        aria-label={isCollapsed ? 'Expand sidebar' : 'Collapse sidebar'}
                        title={isCollapsed ? 'Expand sidebar' : 'Collapse sidebar'}
                    >
                        <PanelLeft size={16} aria-hidden="true" />
                    </button>
                </div>

                <div className="sj-sidebar-scroll">
                    {operationsItems.length > 0 && (
                        <div className="sj-nav-group">
                            {!isCollapsed && <span className="sj-nav-heading">Operations</span>}
                            <ul className="sj-nav-list">
                                {operationsItems.map(renderNavItem)}
                            </ul>
                        </div>
                    )}

                    <div className="sj-nav-group">
                        {!isCollapsed && <span className="sj-nav-heading">Clinical AI</span>}
                        <ul className="sj-nav-list">
                            {aiItems.map(renderNavItem)}
                        </ul>
                    </div>

                    {recordItems.length > 0 && (
                        <div className="sj-nav-group">
                            {!isCollapsed && <span className="sj-nav-heading">Clinic OS</span>}
                            <ul className="sj-nav-list">
                                {recordItems.map(renderNavItem)}
                            </ul>
                        </div>
                    )}
                </div>

                <div className="sj-sidebar-footer">
                    <ul className="sj-nav-list">
                        {footerItems.map(renderNavItem)}
                    </ul>
                </div>
            </nav>
        </>
    );
};

const Header = ({ onMenuClick, onLogout, unreadCount, showReminderModal, setShowReminderModal }) => {
    const location = useLocation();
    const navigate = useNavigate();
    const user = getUser();
    const displayName = user.full_name || user.username || 'Admin';
    const initial = displayName.charAt(0).toUpperCase();
    const pageTitle = ROUTE_TITLES[location.pathname] || 'Sanjeevani';

    const [showFormModal, setShowFormModal] = useState(false);
    const [showFeedbackModal, setShowFeedbackModal] = useState(false);
    const [reminder, setReminder] = useState({ patient_id: '', doctor_id: '', message: '', scheduled_at: '' });
    const [doctors, setDoctors] = useState([]);
    const [savingReminder, setSavingReminder] = useState(false);
    const [patientSearch, setPatientSearch] = useState('');
    const [selectedPatients, setSelectedPatients] = useState([]);
    const [patientsList, setPatientsList] = useState([]);
    const [loadingPatients, setLoadingPatients] = useState(false);
    const [copied, setCopied] = useState(false);
    const [feedbackCopied, setFeedbackCopied] = useState(false);
    const [isNotifOpen, setIsNotifOpen] = useState(false);
    const [isAppsOpen, setIsAppsOpen] = useState(false);
    const [isNewOpen, setIsNewOpen] = useState(false);
    const [isUserMenuOpen, setIsUserMenuOpen] = useState(false);

    const [globalSearch, setGlobalSearch] = useState('');
    const [globalResults, setGlobalResults] = useState([]);
    const [globalSearching, setGlobalSearching] = useState(false);
    const searchInputRef = useRef(null);

    const publicFormUrl = `${window.location.origin}/register-form`;
    const feedbackFormUrl = `${window.location.origin}/feedback-form`;

    useEffect(() => {
        getDoctors({ all: true }).then(r => setDoctors(r.data?.data || [])).catch(() => { });
    }, []);

    useEffect(() => {
        const handleKey = (e) => {
            if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
                e.preventDefault();
                searchInputRef.current?.focus();
            } else if (e.key === 'Escape') {
                setIsAppsOpen(false);
                setIsNewOpen(false);
                setIsUserMenuOpen(false);
                setGlobalResults([]);
            }
        };
        window.addEventListener('keydown', handleKey);
        return () => window.removeEventListener('keydown', handleKey);
    }, []);

    const handleGlobalSearch = async (val) => {
        setGlobalSearch(val);
        if (val.trim().length < 2) {
            setGlobalResults([]);
            return;
        }
        setGlobalSearching(true);
        try {
            const res = await searchPatients(val.trim());
            const list = res.data?.data || res.data || [];
            setGlobalResults(Array.isArray(list) ? list.slice(0, 6) : []);
        } catch {
            setGlobalResults([]);
        } finally {
            setGlobalSearching(false);
        }
    };

    const handleScheduleReminder = async (e) => {
        e.preventDefault();
        if (selectedPatients.length === 0 && !reminder.patient_id) {
            alert('Please select or search at least one patient.');
            return;
        }
        setSavingReminder(true);
        try {
            const pIds = [...selectedPatients.map(p => p.patient_id)];
            if (reminder.patient_id && !pIds.includes(reminder.patient_id)) {
                pIds.push(reminder.patient_id);
            }

            await Promise.all(pIds.map(pId =>
                scheduleReminder({ ...reminder, patient_id: pId })
            ));

            setShowReminderModal(false);
            setReminder({ patient_id: '', doctor_id: '', message: '', scheduled_at: '' });
            setPatientSearch('');
            setSelectedPatients([]);
        } catch (err) {
            console.error('Failed to schedule reminders', err);
        } finally {
            setSavingReminder(false);
        }
    };

    const handleCopy = () => {
        navigator.clipboard.writeText(publicFormUrl).then(() => {
            setCopied(true);
            setTimeout(() => setCopied(false), 2000);
        });
    };

    const handleFeedbackCopy = () => {
        navigator.clipboard.writeText(feedbackFormUrl).then(() => {
            setFeedbackCopied(true);
            setTimeout(() => setFeedbackCopied(false), 2000);
        });
    };

    const closeAllMenus = () => {
        setIsAppsOpen(false);
        setIsNewOpen(false);
        setIsUserMenuOpen(false);
        setIsNotifOpen(false);
    };

    return (
        <>
            <header className="sj-header">
                <div className="sj-header-left">
                    <button
                        type="button"
                        className="mobile-menu-btn sj-icon-circle"
                        onClick={onMenuClick}
                        aria-label="Open navigation menu"
                    >
                        <Menu size={18} aria-hidden="true" />
                    </button>
                    <span className="sj-page-title">{pageTitle}</span>
                </div>

                <div className="sj-header-right">
                    <div className="sj-search-wrap mobile-hide">
                        <label htmlFor="sj-global-search" className="sr-only">Search patients, ABHA ID, or prescriptions</label>
                        <input
                            ref={searchInputRef}
                            id="sj-global-search"
                            type="search"
                            className="sj-search-input"
                            placeholder="Search patients, ABHA ID, Rx..."
                            value={globalSearch}
                            onChange={(e) => handleGlobalSearch(e.target.value)}
                        />
                        <kbd className="sj-kbd-chip" aria-hidden="true">⌘ K</kbd>
                        {(globalSearching || globalResults.length > 0) && (
                            <div className="sj-popover sj-search-popover" role="listbox" aria-label="Search results">
                                {globalSearching && <div className="sj-popover-empty">Searching patients...</div>}
                                {!globalSearching && globalResults.map((p) => (
                                    <button
                                        key={p.patient_id || p._id}
                                        type="button"
                                        className="sj-popover-item sj-search-row"
                                        onClick={() => {
                                            setGlobalResults([]);
                                            setGlobalSearch('');
                                            navigate('/patients');
                                        }}
                                    >
                                        <span>{removeSalutation(p.child_name || p.name || 'Patient')}</span>
                                        <span className="sj-ai-lookup-meta">{p.patient_id || p.parent_mobile || ''}</span>
                                    </button>
                                ))}
                            </div>
                        )}
                    </div>

                    <div className="sj-menu-anchor mobile-hide">
                        <button
                            type="button"
                            className="sj-icon-circle"
                            aria-label="Quick clinic tools"
                            aria-expanded={isAppsOpen}
                            onClick={() => { const next = !isAppsOpen; closeAllMenus(); setIsAppsOpen(next); }}
                        >
                            <LayoutGrid size={17} aria-hidden="true" />
                        </button>
                        {isAppsOpen && (
                            <div className="sj-popover" role="menu">
                                <button type="button" role="menuitem" className="sj-popover-item" onClick={() => { setIsAppsOpen(false); setShowReminderModal(true); }}>
                                    <Clock size={14} aria-hidden="true" />
                                    Schedule reminder
                                </button>
                                <button type="button" role="menuitem" className="sj-popover-item" onClick={() => { setIsAppsOpen(false); setShowFormModal(true); }}>
                                    <LinkIcon size={14} aria-hidden="true" />
                                    Public registration form
                                </button>
                                <button type="button" role="menuitem" className="sj-popover-item" onClick={() => { setIsAppsOpen(false); setShowFeedbackModal(true); }}>
                                    <MessageCircle size={14} aria-hidden="true" />
                                    Patient feedback form
                                </button>
                            </div>
                        )}
                    </div>

                    <div className="sj-menu-anchor mobile-hide">
                        <button
                            type="button"
                            className="sj-icon-circle"
                            onClick={() => { const next = !isNotifOpen; closeAllMenus(); setIsNotifOpen(next); }}
                            aria-label={unreadCount > 0 ? `Open notifications (${unreadCount} unread)` : 'Open notifications'}
                            aria-expanded={isNotifOpen}
                        >
                            <Bell size={17} aria-hidden="true" />
                            {unreadCount > 0 && <span className="sj-notif-dot" aria-hidden="true">{unreadCount}</span>}
                        </button>
                        <NotificationDropdown isOpen={isNotifOpen} onClose={() => setIsNotifOpen(false)} />
                    </div>

                    <div className="sj-menu-anchor">
                        <button
                            type="button"
                            className="sj-new-pill-btn"
                            aria-expanded={isNewOpen}
                            onClick={() => { const next = !isNewOpen; closeAllMenus(); setIsNewOpen(next); }}
                        >
                            <Plus size={14} strokeWidth={2.5} aria-hidden="true" />
                            <span>New</span>
                        </button>
                        {isNewOpen && (
                            <div className="sj-popover" role="menu">
                                <button type="button" role="menuitem" className="sj-popover-item" onClick={() => { setIsNewOpen(false); navigate('/appointments'); }}>
                                    <Calendar size={14} aria-hidden="true" />
                                    New appointment
                                </button>
                                <button type="button" role="menuitem" className="sj-popover-item" onClick={() => { setIsNewOpen(false); navigate('/patients'); }}>
                                    <Users size={14} aria-hidden="true" />
                                    Enroll patient
                                </button>
                                <button type="button" role="menuitem" className="sj-popover-item" onClick={() => { setIsNewOpen(false); navigate('/clinical-entry'); }}>
                                    <ClipboardIcon size={14} aria-hidden="true" />
                                    E-prescription
                                </button>
                                <button type="button" role="menuitem" className="sj-popover-item" onClick={() => { setIsNewOpen(false); setShowReminderModal(true); }}>
                                    <Clock size={14} aria-hidden="true" />
                                    Schedule reminder
                                </button>
                            </div>
                        )}
                    </div>

                    <div className="sj-menu-anchor mobile-hide">
                        <button
                            type="button"
                            className="sj-avatar-btn"
                            aria-label={`Account menu for ${displayName}`}
                            aria-expanded={isUserMenuOpen}
                            onClick={() => { const next = !isUserMenuOpen; closeAllMenus(); setIsUserMenuOpen(next); }}
                        >
                            {initial}
                        </button>
                        {isUserMenuOpen && (
                            <div className="sj-popover" role="menu">
                                <div className="sj-popover-header">
                                    <strong>{displayName}</strong>
                                    <span>{user.role || 'Staff'}</span>
                                </div>
                                <button type="button" role="menuitem" className="sj-popover-item" onClick={() => { setIsUserMenuOpen(false); navigate('/settings'); }}>
                                    <SettingsIcon size={14} aria-hidden="true" />
                                    Settings
                                </button>
                                <button type="button" role="menuitem" className="sj-popover-item" onClick={onLogout}>
                                    <LogOut size={14} aria-hidden="true" />
                                    Sign out
                                </button>
                            </div>
                        )}
                    </div>
                </div>
            </header>

            {/* Public Form Link Modal */}
            {showFormModal && (
                <div
                    onClick={() => setShowFormModal(false)}
                    className="modal-overlay"
                >
                    <div
                        onClick={e => e.stopPropagation()}
                        className="modal-card"
                    >
                        <div className="modal-header">
                            <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
                                <div className="modal-header-icon-container">
                                    <LinkIcon size={20} color="#fff" />
                                </div>
                                <div>
                                    <h3 className="modal-header-title">Public Registration Form</h3>
                                    <p className="modal-header-subtitle">Share this link with patients to register</p>
                                </div>
                            </div>
                            <button
                                onClick={() => setShowFormModal(false)}
                                className="modal-header-close"
                            >
                                <X size={18} color="#64748b" />
                            </button>
                        </div>

                        <div className="modal-copy-container">
                            <span className="modal-copy-text">
                                {publicFormUrl}
                            </span>
                            <button
                                onClick={handleCopy}
                                className={`modal-copy-btn ${copied ? 'copied' : 'default'}`}
                            >
                                {copied ? <Check size={14} /> : <Copy size={14} />}
                                {copied ? 'Copied!' : 'Copy'}
                            </button>
                        </div>

                        <div className="modal-footer">
                            <a
                                href={publicFormUrl}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="modal-footer-btn-open"
                            >
                                <LinkIcon size={15} /> Open Form
                            </a>
                            <button
                                onClick={() => setShowFormModal(false)}
                                className="modal-footer-btn-close"
                            >
                                Close
                            </button>
                        </div>
                    </div>
                </div>
            )}

            {/* Feedback Form Link Modal */}
            {showFeedbackModal && (
                <div
                    onClick={() => setShowFeedbackModal(false)}
                    className="modal-overlay"
                >
                    <div
                        onClick={e => e.stopPropagation()}
                        className="modal-card"
                    >
                        <div className="modal-header">
                            <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
                                <div className="modal-header-icon-container" style={{ background: 'linear-gradient(135deg, #10b981, #059669)' }}>
                                    <MessageSquare size={20} color="#fff" />
                                </div>
                                <div>
                                    <h3 className="modal-header-title">Patient Feedback Form</h3>
                                    <p className="modal-header-subtitle">Share this link with patients after their visit</p>
                                </div>
                            </div>
                            <button
                                onClick={() => setShowFeedbackModal(false)}
                                className="modal-header-close"
                            >
                                <X size={18} color="#64748b" />
                            </button>
                        </div>

                        <div className="modal-copy-container">
                            <span className="modal-copy-text">
                                {feedbackFormUrl}
                            </span>
                            <button
                                onClick={handleFeedbackCopy}
                                className={`modal-copy-btn ${feedbackCopied ? 'copied' : 'default'}`}
                            >
                                {feedbackCopied ? <Check size={14} /> : <Copy size={14} />}
                                {feedbackCopied ? 'Copied!' : 'Copy'}
                            </button>
                        </div>

                        <div className="modal-footer">
                            <a
                                href={feedbackFormUrl}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="modal-footer-btn-open"
                            >
                                <LinkIcon size={15} /> Open Form
                            </a>
                            <button
                                onClick={() => setShowFeedbackModal(false)}
                                className="modal-footer-btn-close"
                            >
                                Close
                            </button>
                        </div>
                    </div>
                </div>
            )}
            {/* Schedule Reminder Modal */}
            {showReminderModal && (
                <div
                    style={{
                        position: 'fixed',
                        inset: 0,
                        background: 'rgba(15,23,42,0.6)',
                        backdropFilter: 'blur(4px)',
                        zIndex: 10000,
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center'
                    }}
                    onClick={() => setShowReminderModal(false)}
                >
                    <div
                        style={{
                            background: '#fff',
                            borderRadius: '12px',
                            padding: '16px',
                            width: '100%',
                            maxWidth: '360px',
                            boxShadow: '0 25px 50px rgba(0,0,0,0.25)',
                            margin: '20px'
                        }}
                        onClick={e => e.stopPropagation()}
                    >
                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '16px' }}>
                            <h3 style={{ margin: 0, fontSize: '15px', fontWeight: 800, color: '#1e293b', display: 'flex', alignItems: 'center', gap: '6px' }}>
                                <Clock size={16} color="#f59e0b" /> Schedule Reminder
                            </h3>
                            <button
                                onClick={() => setShowReminderModal(false)}
                                style={{ background: '#f1f5f9', border: 'none', borderRadius: '8px', padding: '6px', cursor: 'pointer' }}
                            >
                                <X size={20} color="#64748b" />
                            </button>
                        </div>

                        <form onSubmit={handleScheduleReminder} style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
                            <div style={{ position: 'relative' }}>
                                <label style={{ display: 'block', fontSize: '11px', fontWeight: 700, color: '#475569', marginBottom: '4px' }}>Patient (ID / Name / Mobile)</label>
                                <input
                                    type="text"
                                    required={selectedPatients.length === 0}
                                    placeholder="e.g. 26-AA1 or Search Patient"
                                    value={patientSearch}
                                    onChange={(e) => {
                                        const val = e.target.value;
                                        setPatientSearch(val);
                                        setReminder(prev => ({ ...prev, patient_id: val }));
                                        
                                        if (val.trim().length >= 2) {
                                            setLoadingPatients(true);
                                            searchPatients(val)
                                                .then(res => {
                                                    setPatientsList(res.data?.data || []);
                                                })
                                                .catch(() => {})
                                                .finally(() => setLoadingPatients(false));
                                        } else {
                                            setPatientsList([]);
                                        }
                                    }}
                                    style={{ width: '100%', border: '1.5px solid #e2e8f0', borderRadius: '6px', padding: '6px 10px', fontSize: '12px', outline: 'none' }}
                                />
                                {loadingPatients && (
                                    <div style={{ position: 'absolute', right: '12px', top: '28px' }}>
                                        <Loader2 size={14} className="animate-spin text-slate-400" />
                                    </div>
                                )}
                                {patientsList.length > 0 && (
                                    <div style={{ position: 'absolute', top: '100%', left: 0, right: 0, background: '#fff', border: '1px solid #e2e8f0', borderRadius: '6px', boxShadow: '0 10px 25px rgba(0,0,0,0.1)', zIndex: 10050, maxHeight: '160px', overflowY: 'auto', marginTop: '2px' }}>
                                        {patientsList.map(p => (
                                            <div
                                                key={p.patient_id}
                                                onClick={() => {
                                                    if (!selectedPatients.some(sp => sp.patient_id === p.patient_id)) {
                                                        setSelectedPatients([...selectedPatients, p]);
                                                    }
                                                    setPatientSearch('');
                                                    setReminder(prev => ({ ...prev, patient_id: '' }));
                                                    setPatientsList([]);
                                                }}
                                                style={{ padding: '6px 10px', cursor: 'pointer', borderBottom: '1px solid #f8fafc', fontSize: '12px', transition: 'background 0.2s' }}
                                                onMouseEnter={(e) => e.target.style.background = '#f8fafc'}
                                                onMouseLeave={(e) => e.target.style.background = 'transparent'}
                                            >
                                                <div style={{ fontWeight: 700, color: '#1e293b' }}>{p.child_name || p.patient_name}</div>
                                                <div style={{ fontSize: '10px', color: '#64748b' }}>ID: {p.patient_id} | Mobile: {p.patient_mobile}</div>
                                            </div>
                                        ))}
                                    </div>
                                )}
                            </div>

                            {/* Selected Patients Chips */}
                            {selectedPatients.length > 0 && (
                                <div style={{ display: 'flex', flexWrap: 'wrap', gap: '4px', marginTop: '2px' }}>
                                    {selectedPatients.map(p => (
                                        <div 
                                            key={p.patient_id} 
                                            style={{ display: 'flex', alignItems: 'center', gap: '4px', background: '#f8fafc', border: '1px solid #cbd5e1', borderRadius: '8px', padding: '2px 6px', fontSize: '10px', fontWeight: 700, color: '#1e293b' }}
                                        >
                                            <span>{p.child_name || p.patient_name || p.patient_id}</span>
                                            <button 
                                                type="button"
                                                onClick={() => setSelectedPatients(selectedPatients.filter(sp => sp.patient_id !== p.patient_id))}
                                                style={{ border: 'none', background: 'transparent', cursor: 'pointer', color: '#ef4444', display: 'flex', padding: 0 }}
                                            >
                                                <X size={10} />
                                            </button>
                                        </div>
                                    ))}
                                </div>
                            )}
                            <div>
                                <label style={{ display: 'block', fontSize: '11px', fontWeight: 700, color: '#475569', marginBottom: '4px' }}>Attending Clinician</label>
                                <select
                                    value={reminder.doctor_id}
                                    onChange={e => setReminder(p => ({ ...p, doctor_id: e.target.value }))}
                                    style={{ width: '100%', border: '1.5px solid #e2e8f0', borderRadius: '6px', padding: '6px 10px', fontSize: '12px', background: '#fff', outline: 'none' }}
                                >
                                    <option value="">Select Doctor (Optional)</option>
                                    {doctors.map(d => <option key={d.doctor_id} value={d.doctor_id}>{d.name}</option>)}
                                </select>
                            </div>
                            <div>
                                <label style={{ display: 'block', fontSize: '11px', fontWeight: 700, color: '#475569', marginBottom: '4px' }}>Reminder Message</label>
                                <textarea
                                    required
                                    rows={2}
                                    placeholder="Type instructions here..."
                                    value={reminder.message}
                                    onChange={e => setReminder(p => ({ ...p, message: e.target.value }))}
                                    style={{ width: '100%', border: '1.5px solid #e2e8f0', borderRadius: '6px', padding: '6px 10px', fontSize: '12px', resize: 'none', outline: 'none' }}
                                />
                            </div>
                            <div>
                                <label style={{ display: 'block', fontSize: '11px', fontWeight: 700, color: '#475569', marginBottom: '4px' }}>Schedule Time</label>
                                <input
                                    type="datetime-local"
                                    required
                                    value={reminder.scheduled_at}
                                    onChange={e => setReminder(p => ({ ...p, scheduled_at: e.target.value }))}
                                    style={{ width: '100%', border: '1.5px solid #e2e8f0', borderRadius: '6px', padding: '6px 10px', fontSize: '12px', outline: 'none' }}
                                />
                            </div>
                            <div style={{ display: 'flex', gap: '8px', marginTop: '6px' }}>
                                <button
                                    type="submit"
                                    disabled={savingReminder}
                                    style={{ flex: 1, padding: '8px 12px', borderRadius: '6px', background: 'linear-gradient(135deg, #0d7f6e, #0d7f6e)', color: '#fff', border: 'none', fontWeight: 800, fontSize: '12px', cursor: 'pointer' }}
                                >
                                    {savingReminder ? '...' : 'Schedule Now'}
                                </button>
                                <button
                                    type="button"
                                    onClick={() => setShowReminderModal(false)}
                                    style={{ flex: 1, padding: '8px 12px', borderRadius: '6px', border: '1.5px solid #e2e8f0', background: '#fff', color: '#64748b', fontWeight: 700, fontSize: '12px', cursor: 'pointer' }}
                                >
                                    Discard
                                </button>
                            </div>
                        </form>
                    </div>
                </div>
            )}
        </>
    );
};

const ProtectedRoute = ({ children, permission }) => {
    const location = useLocation();
    if (!hasPermission(permission)) {
        if (location.pathname === '/') {
            return (
                <div className="not-authorized-container">
                    <Shield size={64} className="not-authorized-icon" />
                    <h2 className="not-authorized-title">Access Restricted</h2>
                    <p className="not-authorized-text">
                        Your role does not have the required permissions to view the Dashboard hub. Please contact your system administrator.
                    </p>
                    <Link to="/login" onClick={() => localStorage.clear()} className="btn btn-primary not-authorized-btn">Sign in as different user</Link>
                </div>
            )
        }
        return <Navigate to="/" replace />;
    }
    return children;
};

const App = () => {
    const [isAuthenticated, setIsAuthenticated] = useState(!!getToken());
    const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);
    const [isSidebarCollapsed, setIsSidebarCollapsed] = useState(false);
    const [unreadCount, setUnreadCount] = useState(0);
    const [showReminderModal, setShowReminderModal] = useState(false);

    useEffect(() => {
        if (!isAuthenticated) return;
        const fetchUnread = async () => {
            try {
                const res = await getNotifications({ status: 'UNREAD' });
                setUnreadCount(res.data?.data?.length || 0);
            } catch { }
        };
        fetchUnread();
        const interval = setInterval(fetchUnread, 60000);
        return () => clearInterval(interval);
    }, [isAuthenticated]);

    const handleLogin = (token) => {
        setIsAuthenticated(true);
    };

    const handleLogout = () => {
        localStorage.removeItem('token');
        localStorage.removeItem('user');
        sessionStorage.removeItem('token');
        sessionStorage.removeItem('user');
        setIsAuthenticated(false);
    };

    const PageLoader = () => (
        <div className="flex items-center justify-center min-h-screen w-full flex-col gap-4">
            <Loader2 className="animate-spin text-indigo-600" size={48} />
            <p className="text-slate-500 font-medium animate-pulse">Loading experience...</p>
        </div>
    );

    if (!isAuthenticated) {
        return (
            <Router>
                <Suspense fallback={<PageLoader />}>
                    <Routes>
                        <Route path="/login" element={<Login onLogin={handleLogin} />} />
                        <Route path="/register-form" element={<PublicRegister />} />
                        <Route path="/feedback-form" element={<Feedback />} />
                        <Route path="/clinic-display" element={<ClinicDisplay />} />
                        <Route path="*" element={<Navigate to="/login" replace />} />
                    </Routes>
                </Suspense>
            </Router>
        );
    }

    return (
        <Router>
            <Suspense fallback={<PageLoader />}>
                <Routes>
                    {/* Standalone Public Routes (No Sidebar/Header) */}
                    <Route path="/register-form" element={<PublicRegister />} />
                    <Route path="/feedback-form" element={<Feedback />} />
                    <Route path="/clinic-display" element={<ClinicDisplay />} />

                    {/* Admin Layout Routes */}
                    <Route path="/*" element={
                        <div className={`app-container ${isSidebarCollapsed ? 'sidebar-is-collapsed' : ''}`}>
                            <Sidebar
                                onLogout={handleLogout}
                                isCollapsed={isSidebarCollapsed}
                                onToggleCollapse={() => setIsSidebarCollapsed(c => !c)}
                                isMobileMenuOpen={isMobileMenuOpen}
                                onMobileClose={() => setIsMobileMenuOpen(false)}
                                unreadCount={unreadCount}
                                onOpenReminder={() => setShowReminderModal(true)}
                            />
                            <main className="main-content sj-main-content">
                                <Header
                                    onMenuClick={() => setIsMobileMenuOpen(true)}
                                    onLogout={handleLogout}
                                    unreadCount={unreadCount}
                                    showReminderModal={showReminderModal}
                                    setShowReminderModal={setShowReminderModal}
                                />
                                <Routes>
                                    <Route path="/" element={<AIChat />} />
                                    <Route path="/ai-chat" element={<AIChat />} />
                                    <Route path="/dashboard" element={<ProtectedRoute permission="view_dashboard"><Dashboard /></ProtectedRoute>} />
                                    <Route path="/appointments" element={<ProtectedRoute permission="view_appointments"><Appointments /></ProtectedRoute>} />

                                    <Route path="/patients" element={<ProtectedRoute permission="view_patients"><Patients /></ProtectedRoute>} />
                                    <Route path="/bot-interactions" element={<ProtectedRoute permission="view_bot_hub"><BotInteractions /></ProtectedRoute>} />
                                    <Route path="/doctors" element={<ProtectedRoute permission="view_doctors"><Doctors /></ProtectedRoute>} />
                                    <Route path="/admins" element={<ProtectedRoute permission="view_admins"><Admins /></ProtectedRoute>} />
                                    <Route path="/clinical-entry" element={<ProtectedRoute permission="view_mrd"><ClinicalEntry /></ProtectedRoute>} />
                        <Route path="/templates" element={<ProtectedRoute permission="view_settings"><ClinicalTemplates /></ProtectedRoute>} />

                                    <Route path="/queue" element={<ProtectedRoute permission="view_queue"><QueueDisplay /></ProtectedRoute>} />
                                    <Route path="/reports" element={<Navigate to="/analytics" replace />} />
                                    <Route path="/analytics" element={<ProtectedRoute permission="view_reports"><Analytics /></ProtectedRoute>} />
                                    <Route path="/notifications" element={<ProtectedRoute permission="view_notifications"><Notifications /></ProtectedRoute>} />
                                    <Route path="/feedback" element={<ProtectedRoute permission="view_feedback"><FeedbackReports /></ProtectedRoute>} />
                                    <Route path="/settings" element={<ProtectedRoute permission="view_settings"><Settings /></ProtectedRoute>} />
                                    <Route path="/login" element={<Navigate to="/" replace />} />
                                </Routes>
                            </main>
                        </div>
                    } />
                </Routes>
            </Suspense>
        </Router>
    );
};

export default App;
