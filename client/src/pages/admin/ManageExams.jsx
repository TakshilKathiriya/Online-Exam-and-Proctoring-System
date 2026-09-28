import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import examService from '../../services/examService';
import toast from 'react-hot-toast';

const STATUS_COLORS = {
    draft:     { bg: 'rgba(100,116,139,0.15)', color: '#94a3b8' },
    published: { bg: 'rgba(34,197,94,0.12)',   color: '#4ade80' },
    active:    { bg: 'rgba(59,130,246,0.15)',   color: '#60a5fa' },
    completed: { bg: 'rgba(168,85,247,0.12)',   color: '#c084fc' },
    archived:  { bg: 'rgba(100,116,139,0.1)',   color: '#64748b' },
};

export default function AdminManageExams() {
    const navigate = useNavigate();
    const [exams, setExams] = useState([]);
    const [loading, setLoading] = useState(true);
    const [filter, setFilter] = useState('all');
    const [search, setSearch] = useState('');

    const fetchExams = async () => {
        setLoading(true);
        try {
            const params = {};
            if (filter !== 'all') params.status = filter;
            if (search.trim()) params.search = search.trim();
            const res = await examService.getExams(params);
            setExams(res.data || []);
        } catch {
            toast.error('Failed to load exams.');
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => { fetchExams(); }, [filter, search]);

    const handleForceDelete = async (id, title) => {
        if (!window.confirm(`Force delete "${title}"? This will permanently remove the exam and all its questions.`)) return;
        try {
            await examService.deleteExam(id);
            toast.success('Exam removed.');
            setExams(prev => prev.filter(e => e._id !== id));
        } catch {
            toast.error('Failed to delete exam.');
        }
    };

    return (
        <div className="page-container">
            <div className="page-header" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <div>
                    <h1 className="page-title">All Exams</h1>
                    <p className="page-subtitle">System-wide exam oversight — all proctors</p>
                </div>
                <button
                    style={{ background: 'var(--primary, #6366f1)', color: '#fff', border: 'none', padding: '0.55rem 1.15rem', borderRadius: '8px', fontWeight: '600', cursor: 'pointer' }}
                    onClick={() => navigate('/admin/exams/create')}
                >
                    + Create Exam
                </button>
            </div>

            <div className="exam-list__filters">
                <div className="exam-list__tabs">
                    {['all', 'draft', 'published', 'active', 'completed', 'archived'].map(s => (
                        <button key={s}
                            className={`exam-list__tab${filter === s ? ' active' : ''}`}
                            onClick={() => setFilter(s)}>
                            {s.charAt(0).toUpperCase() + s.slice(1)}
                        </button>
                    ))}
                </div>
                <input className="auth-form__input exam-list__search"
                    placeholder="Search by title, subject, code…"
                    value={search} onChange={e => setSearch(e.target.value)} />
            </div>

            {loading ? (
                <div className="page-loading">Loading…</div>
            ) : exams.length === 0 ? (
                <div className="page-empty"><p>No exams match the current filter.</p></div>
            ) : (
                <div className="exam-list__table-wrap">
                    <table className="exam-list__table">
                        <thead>
                            <tr>
                                <th>Title / Code</th>
                                <th>Subject</th>
                                <th>Created By</th>
                                <th>Duration</th>
                                <th>Questions</th>
                                <th>Status</th>
                                <th>Created</th>
                                <th>Action</th>
                            </tr>
                        </thead>
                        <tbody>
                            {exams.map(exam => {
                                const s = STATUS_COLORS[exam.status] || STATUS_COLORS.draft;
                                return (
                                    <tr key={exam._id}>
                                        <td>
                                            <div className="exam-list__name">{exam.title}</div>
                                            <div className="exam-list__code">{exam.code}</div>
                                        </td>
                                        <td>{exam.subject}</td>
                                        <td>
                                            <div>{exam.createdBy?.name || '—'}</div>
                                            <div style={{ fontSize: '12px', color: 'var(--text-muted)' }}>{exam.createdBy?.email}</div>
                                        </td>
                                        <td>{exam.duration} min</td>
                                        <td>{exam.questions?.length ?? 0}</td>
                                        <td>
                                            <span style={{
                                                background: s.bg, color: s.color,
                                                padding: '3px 10px', borderRadius: '20px',
                                                fontSize: '12px', fontWeight: 600,
                                            }}>{exam.status}</span>
                                        </td>
                                        <td>{new Date(exam.createdAt).toLocaleDateString()}</td>
                                        <td>
                                            <button className="btn btn--xs btn--danger"
                                                onClick={() => handleForceDelete(exam._id, exam.title)}>
                                                Force Delete
                                            </button>
                                        </td>
                                    </tr>
                                );
                            })}
                        </tbody>
                    </table>
                </div>
            )}
        </div>
    );
}
