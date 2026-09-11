import { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import toast from 'react-hot-toast';
import examService from '../../services/examService';

const STATUS_COLORS = {
    draft:     { bg: 'rgba(100,116,139,0.15)', color: '#94a3b8', label: 'Draft' },
    published: { bg: 'rgba(34,197,94,0.12)',   color: '#4ade80', label: 'Published' },
    active:    { bg: 'rgba(59,130,246,0.15)',   color: '#60a5fa', label: 'Active' },
    completed: { bg: 'rgba(168,85,247,0.12)',   color: '#c084fc', label: 'Completed' },
    archived:  { bg: 'rgba(100,116,139,0.1)',   color: '#64748b', label: 'Archived' },
};

const StatusBadge = ({ status }) => {
    const s = STATUS_COLORS[status] || STATUS_COLORS.draft;
    return (
        <span style={{
            background: s.bg, color: s.color,
            padding: '3px 10px', borderRadius: '20px',
            fontSize: '12px', fontWeight: 600, textTransform: 'uppercase',
            letterSpacing: '0.05em',
        }}>{s.label}</span>
    );
};

export default function ManageExams() {
    const [exams, setExams] = useState([]);
    const [loading, setLoading] = useState(true);
    const [filter, setFilter] = useState('all');
    const [search, setSearch] = useState('');
    const [deleteId, setDeleteId] = useState(null);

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

    const handlePublish = async (id) => {
        try {
            await examService.publishExam(id);
            toast.success('Exam published!');
            fetchExams();
        } catch (err) {
            toast.error(err.response?.data?.message || 'Failed to publish exam.');
        }
    };

    const handleDelete = async (id) => {
        if (!window.confirm('Delete this exam and all its questions? This cannot be undone.')) return;
        try {
            await examService.deleteExam(id);
            toast.success('Exam deleted.');
            setExams(prev => prev.filter(e => e._id !== id));
        } catch {
            toast.error('Failed to delete exam.');
        }
    };

    return (
        <div className="page-container">
            {/* Header */}
            <div className="page-header">
                <div>
                    <h1 className="page-title">My Exams</h1>
                    <p className="page-subtitle">Create and manage your exams and questions</p>
                </div>
                <Link to="/proctor/exams/create" className="btn btn--primary">+ Create Exam</Link>
            </div>

            {/* Filters */}
            <div className="exam-list__filters">
                <div className="exam-list__tabs">
                    {['all', 'draft', 'published', 'active', 'completed'].map(s => (
                        <button key={s}
                            className={`exam-list__tab${filter === s ? ' active' : ''}`}
                            onClick={() => setFilter(s)}>
                            {s.charAt(0).toUpperCase() + s.slice(1)}
                        </button>
                    ))}
                </div>
                <input className="auth-form__input exam-list__search" placeholder="Search exams…"
                    value={search} onChange={e => setSearch(e.target.value)} />
            </div>

            {/* Table */}
            {loading ? (
                <div className="page-loading">Loading exams…</div>
            ) : exams.length === 0 ? (
                <div className="page-empty">
                    <p>No exams found. <Link to="/proctor/exams/create">Create your first exam →</Link></p>
                </div>
            ) : (
                <div className="exam-list__table-wrap">
                    <table className="exam-list__table">
                        <thead>
                            <tr>
                                <th>Title</th>
                                <th>Subject</th>
                                <th>Duration</th>
                                <th>Questions</th>
                                <th>Status</th>
                                <th>Created</th>
                                <th>Actions</th>
                            </tr>
                        </thead>
                        <tbody>
                            {exams.map(exam => (
                                <tr key={exam._id}>
                                    <td>
                                        <div className="exam-list__name">{exam.title}</div>
                                        <div className="exam-list__code">{exam.code}</div>
                                    </td>
                                    <td>{exam.subject}</td>
                                    <td>{exam.duration} min</td>
                                    <td>{exam.questions?.length ?? 0}</td>
                                    <td><StatusBadge status={exam.status} /></td>
                                    <td>{new Date(exam.createdAt).toLocaleDateString()}</td>
                                    <td>
                                        <div className="exam-list__actions">
                                            {exam.status === 'draft' && (
                                                <>
                                                    <Link to={`/proctor/exams/${exam._id}/edit`}
                                                        className="btn btn--xs btn--secondary">Edit</Link>
                                                    <button className="btn btn--xs btn--primary"
                                                        onClick={() => handlePublish(exam._id)}>Publish</button>
                                                </>
                                            )}
                                            {exam.status !== 'draft' && (
                                                <Link
                                                    to={`/proctor/exams/${exam._id}/submissions`}
                                                    className="btn btn--xs btn--outline"
                                                >
                                                    Submissions
                                                </Link>
                                            )}
                                            <button className="btn btn--xs btn--danger"
                                                onClick={() => handleDelete(exam._id)}>Delete</button>
                                        </div>
                                    </td>
                                </tr>
                            ))}
                        </tbody>
                    </table>
                </div>
            )}
        </div>
    );
}
