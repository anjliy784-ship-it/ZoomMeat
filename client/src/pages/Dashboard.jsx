import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Video, Plus, LogOut, Copy, Check, Sparkles } from 'lucide-react';
import api from '../api';

export default function Dashboard() {
  const [meetings, setMeetings] = useState([]);
  const [title, setTitle] = useState('');
  const [joinCode, setJoinCode] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [copiedCode, setCopiedCode] = useState('');
  const [summaries, setSummaries] = useState({});
  const [openSummaryCode, setOpenSummaryCode] = useState('');
  const [loadingSummaryCode, setLoadingSummaryCode] = useState('');
  const navigate = useNavigate();

  const user = JSON.parse(localStorage.getItem('user') || '{}');

  // Fetch all meetings created or joined by the user
  const fetchMeetings = async () => {
    try {
      const res = await api.get('/meetings');
      setMeetings(res.data.meetings || []);
    } catch (err) {
      if (err.response?.status === 401) {
        localStorage.removeItem('token');
        localStorage.removeItem('user');
        navigate('/login');
      } else {
        setError('Could not load meetings.');
      }
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    const token = localStorage.getItem('token');
    if (!token) {
      navigate('/login');
      return;
    }
    fetchMeetings();
  }, []);

  // Create a new instant meeting
  const handleCreateMeeting = async (e) => {
    e.preventDefault();
    setError('');
    try {
      const res = await api.post('/meetings', { title });
      setTitle('');
      setMeetings((prev) => [res.data.meeting, ...prev]);
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to create meeting.');
    }
  };

  // Join an existing meeting by code and enter the room
  const handleJoinMeeting = async (e) => {
    e.preventDefault();
    setError('');
    try {
      const code = joinCode.trim();
      await api.post(`/meetings/${code}/join`);
      setJoinCode('');
      navigate(`/meeting/${code}`);
    } catch (err) {
      setError(err.response?.data?.message || 'Could not join meeting.');
    }
  };

  // Copy meeting code to clipboard
  const handleCopy = (code) => {
    navigator.clipboard.writeText(code);
    setCopiedCode(code);
    setTimeout(() => setCopiedCode(''), 1500);
  };

  // Toggle and fetch saved AI summary for a meeting
  const handleToggleSummary = async (code) => {
    if (openSummaryCode === code) {
      setOpenSummaryCode('');
      return;
    }

    setOpenSummaryCode(code);
    if (summaries[code] !== undefined) return;

    setLoadingSummaryCode(code);
    try {
      const res = await api.get(`/meetings/${code}/summary`);
      setSummaries((prev) => ({ ...prev, [code]: res.data.data }));
    } catch (err) {
      setError('Could not load AI summary.');
      setOpenSummaryCode('');
    } finally {
      setLoadingSummaryCode('');
    }
  };

  const handleLogout = () => {
    localStorage.removeItem('token');
    localStorage.removeItem('user');
    navigate('/login');
  };

  return (
    <div className="min-h-screen bg-slate-50">
      {/* Top Navbar */}
      <header className="bg-white border-b border-slate-200 px-6 py-4 flex items-center justify-between">
        <div className="flex items-center gap-2">
          <Video className="w-6 h-6 text-blue-600" />
          <span className="text-lg font-semibold text-slate-900">Zoom Meet</span>
        </div>

        <div className="flex items-center gap-4">
          <span className="text-sm text-slate-600">Hi, {user.name || 'User'}</span>
          <button
            onClick={handleLogout}
            className="flex items-center gap-1.5 text-sm text-slate-600 hover:text-red-600 transition cursor-pointer"
          >
            <LogOut className="w-4 h-4" />
            Logout
          </button>
        </div>
      </header>

      <main className="max-w-5xl mx-auto px-6 py-8">
        {error && (
          <div className="mb-6 p-3 rounded-lg bg-red-50 border border-red-200 text-sm text-red-700">
            {error}
          </div>
        )}

        {/* Create & Join Cards */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6 mb-10">
          {/* Create Meeting */}
          <form
            onSubmit={handleCreateMeeting}
            className="bg-white rounded-2xl border border-slate-200 p-6 shadow-sm"
          >
            <h2 className="text-base font-semibold text-slate-900 mb-1">Start a new meeting</h2>
            <p className="text-sm text-slate-500 mb-4">
              Generate a shareable code for your team.
            </p>
            <div className="flex gap-2">
              <input
                type="text"
                required
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="e.g., Sprint Planning"
                className="flex-1 px-3.5 py-2 rounded-lg border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
              />
              <button
                type="submit"
                className="flex items-center gap-1.5 px-4 py-2 rounded-lg bg-blue-600 text-white text-sm font-medium hover:bg-blue-700 transition cursor-pointer"
              >
                <Plus className="w-4 h-4" />
                Create
              </button>
            </div>
          </form>

          {/* Join Meeting */}
          <form
            onSubmit={handleJoinMeeting}
            className="bg-white rounded-2xl border border-slate-200 p-6 shadow-sm"
          >
            <h2 className="text-base font-semibold text-slate-900 mb-1">Join with a code</h2>
            <p className="text-sm text-slate-500 mb-4">
              Enter a meeting code like <span className="font-mono">zm-a3f8c2</span>.
            </p>
            <div className="flex gap-2">
              <input
                type="text"
                required
                value={joinCode}
                onChange={(e) => setJoinCode(e.target.value)}
                placeholder="Enter meeting code"
                className="flex-1 px-3.5 py-2 rounded-lg border border-slate-300 text-sm font-mono focus:outline-none focus:ring-2 focus:ring-blue-500"
              />
              <button
                type="submit"
                className="px-4 py-2 rounded-lg bg-slate-900 text-white text-sm font-medium hover:bg-slate-800 transition cursor-pointer"
              >
                Join
              </button>
            </div>
          </form>
        </div>

        {/* Meeting History */}
        <section>
          <h2 className="text-lg font-semibold text-slate-900 mb-4">Your Meetings</h2>

          {loading ? (
            <p className="text-sm text-slate-500">Loading meetings...</p>
          ) : meetings.length === 0 ? (
            <div className="bg-white rounded-2xl border border-slate-200 p-8 text-center text-sm text-slate-500">
              No meetings yet. Create your first one above!
            </div>
          ) : (
            <div className="space-y-3">
              {meetings.map((m) => {
                const isOpen = openSummaryCode === m.meetingCode;
                const savedSummary = summaries[m.meetingCode];
                const isLoadingThis = loadingSummaryCode === m.meetingCode;

                return (
                  <div
                    key={m._id}
                    className="bg-white rounded-xl border border-slate-200 p-4"
                  >
                    <div className="flex items-center justify-between gap-3">
                      <div>
                        <h3 className="font-medium text-slate-900">{m.title}</h3>
                        <div className="flex items-center gap-3 mt-1 text-xs text-slate-500">
                          <span className="font-mono bg-slate-100 px-2 py-0.5 rounded">
                            {m.meetingCode}
                          </span>
                          <span className="capitalize">{m.status}</span>
                        </div>
                      </div>

                      <div className="flex items-center gap-2">
                        <button
                          onClick={() => handleToggleSummary(m.meetingCode)}
                          className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200 text-xs font-medium text-slate-700 hover:bg-slate-50 transition cursor-pointer"
                        >
                          <Sparkles className="w-3.5 h-3.5 text-blue-600" />
                          {isOpen ? 'Hide Summary' : 'Summary'}
                        </button>

                        <button
                          onClick={() => handleCopy(m.meetingCode)}
                          className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200 text-xs font-medium text-slate-700 hover:bg-slate-50 transition cursor-pointer"
                        >
                          {copiedCode === m.meetingCode ? (
                            <>
                              <Check className="w-3.5 h-3.5 text-green-600" />
                              Copied
                            </>
                          ) : (
                            <>
                              <Copy className="w-3.5 h-3.5" />
                              Copy Code
                            </>
                          )}
                        </button>

                        <button
                          onClick={() => navigate(`/meeting/${m.meetingCode}`)}
                          className="px-3 py-1.5 rounded-lg bg-blue-600 text-white text-xs font-medium hover:bg-blue-700 transition cursor-pointer"
                        >
                          Join Room
                        </button>
                      </div>
                    </div>

                    {/* Saved AI Summary Panel */}
                    {isOpen && (
                      <div className="mt-4 pt-4 border-t border-slate-100 text-xs text-slate-700">
                        {isLoadingThis ? (
                          <p className="text-slate-500">Loading saved summary...</p>
                        ) : !savedSummary ? (
                          <p className="text-slate-500">
                            No AI summary saved for this meeting yet. Open the room and generate one in the AI Summary tab.
                          </p>
                        ) : (
                          <div className="space-y-3">
                            <div>
                              <h4 className="font-semibold text-slate-900 mb-1">Summary</h4>
                              <p className="leading-relaxed">{savedSummary.summary}</p>
                            </div>

                            {savedSummary.actionItems && savedSummary.actionItems.length > 0 && (
                              <div>
                                <h4 className="font-semibold text-slate-900 mb-1">Action Items</h4>
                                <ul className="list-disc list-inside space-y-1">
                                  {savedSummary.actionItems.map((item, idx) => (
                                    <li key={idx}>{item}</li>
                                  ))}
                                </ul>
                              </div>
                            )}
                          </div>
                        )}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </section>
      </main>
    </div>
  );
}