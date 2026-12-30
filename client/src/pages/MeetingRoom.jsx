import { useEffect, useRef, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { io } from 'socket.io-client';
import {
  Mic,
  MicOff,
  Video,
  VideoOff,
  PhoneOff,
  Send,
  Copy,
  Check,
  MonitorUp,
} from 'lucide-react';

const ICE_SERVERS = {
  iceServers: [{ urls: 'stun:stun.l.google.com:19302' }],
};

const API_URL = import.meta.env.VITE_API_URL || 'http://localhost:5000';
const AI_URL = import.meta.env.VITE_AI_URL || 'http://127.0.0.1:8000';

export default function MeetingRoom() {
  const { meetingCode } = useParams();
  const navigate = useNavigate();
  const user = JSON.parse(localStorage.getItem('user') || '{}');

  const localVideoRef = useRef(null);
  const remoteVideoRef = useRef(null);
  const socketRef = useRef(null);
  const streamRef = useRef(null);
  const screenStreamRef = useRef(null);
  const peerRef = useRef(null);
  const remoteSocketIdRef = useRef(null);

  const [micOn, setMicOn] = useState(true);
  const [camOn, setCamOn] = useState(true);
  const [screenSharing, setScreenSharing] = useState(false);
  const [remoteName, setRemoteName] = useState('');
  const [hasRemoteVideo, setHasRemoteVideo] = useState(false);
  const [messages, setMessages] = useState([]);
  const [text, setText] = useState('');
  const [copied, setCopied] = useState(false);
  const [activeTab, setActiveTab] = useState('chat'); // 'chat' | 'ai'
  const [transcript, setTranscript] = useState('');
  const [aiResult, setAiResult] = useState(null);
  const [aiLoading, setAiLoading] = useState(false);

  const createPeerConnection = (targetSocketId, socket, name) => {
    const pc = new RTCPeerConnection(ICE_SERVERS);
    peerRef.current = pc;
    remoteSocketIdRef.current = targetSocketId;
    if (name) setRemoteName(name);

    // Send local audio/video tracks to the remote peer
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((track) => {
        pc.addTrack(track, streamRef.current);
      });
    }

    // Receive remote audio/video stream
    pc.ontrack = (event) => {
      if (remoteVideoRef.current && event.streams[0]) {
        remoteVideoRef.current.srcObject = event.streams[0];
        setHasRemoteVideo(true);
      }
    };

    // Exchange ICE candidates through Socket.IO
    pc.onicecandidate = (event) => {
      if (event.candidate) {
        socket.emit('webrtc-signal', {
          to: targetSocketId,
          fromName: user.name || 'Guest',
          signal: { type: 'candidate', candidate: event.candidate },
        });
      }
    };

    return pc;
  };

  useEffect(() => {
    const token = localStorage.getItem('token');
    if (!token) {
      navigate('/login');
      return;
    }

    const socket = io(API_URL);
    socketRef.current = socket;

    const init = async () => {
      // 1. Get local camera & mic
      try {
        const stream = await navigator.mediaDevices.getUserMedia({
          video: true,
          audio: true,
        });
        streamRef.current = stream;
        if (localVideoRef.current) {
          localVideoRef.current.srcObject = stream;
        }
      } catch (err) {
        console.error('Could not access camera/mic:', err);
      }

      // 2. Join room AFTER local media is ready
      socket.emit('join-room', {
        meetingCode,
        userName: user.name || 'Guest',
      });
    };

    init();

    // When a second person joins, the existing person creates an OFFER
    socket.on('user-joined', async ({ socketId, userName }) => {
      setMessages((prev) => [
        ...prev,
        {
          id: Date.now().toString(),
          system: true,
          text: `${userName} joined the meeting`,
        },
      ]);

      const pc = createPeerConnection(socketId, socket, userName);
      const offer = await pc.createOffer();
      await pc.setLocalDescription(offer);

      socket.emit('webrtc-signal', {
        to: socketId,
        fromName: user.name || 'Guest',
        signal: { type: 'offer', sdp: offer },
      });
    });

    // Handle incoming offer, answer, or ICE candidate
    socket.on('webrtc-signal', async ({ from, fromName, signal }) => {
      if (signal.type === 'offer') {
        const pc = createPeerConnection(from, socket, fromName);
        await pc.setRemoteDescription(new RTCSessionDescription(signal.sdp));
        const answer = await pc.createAnswer();
        await pc.setLocalDescription(answer);

        socket.emit('webrtc-signal', {
          to: from,
          fromName: user.name || 'Guest',
          signal: { type: 'answer', sdp: answer },
        });
      } else if (signal.type === 'answer' && peerRef.current) {
        await peerRef.current.setRemoteDescription(
          new RTCSessionDescription(signal.sdp)
        );
      } else if (signal.type === 'candidate' && peerRef.current) {
        try {
          await peerRef.current.addIceCandidate(
            new RTCIceCandidate(signal.candidate)
          );
        } catch (err) {
          console.error('Error adding ICE candidate:', err);
        }
      }
    });

    // Live chat messages
    socket.on('receive-message', (msg) => {
      setMessages((prev) => [...prev, msg]);
    });

    return () => {
      if (peerRef.current) peerRef.current.close();
      socket.disconnect();
      if (streamRef.current) {
        streamRef.current.getTracks().forEach((track) => track.stop());
      }
      if (screenStreamRef.current) {
        screenStreamRef.current.getTracks().forEach((track) => track.stop());
      }
    };
  }, [meetingCode, navigate]);

  const toggleMic = () => {
    if (!streamRef.current) return;
    streamRef.current.getAudioTracks().forEach((track) => {
      track.enabled = !track.enabled;
    });
    setMicOn((prev) => !prev);
  };

  const toggleCam = () => {
    if (!streamRef.current) return;
    streamRef.current.getVideoTracks().forEach((track) => {
      track.enabled = !track.enabled;
    });
    setCamOn((prev) => !prev);
  };

  const stopScreenShare = () => {
    if (screenStreamRef.current) {
      screenStreamRef.current.getTracks().forEach((track) => track.stop());
      screenStreamRef.current = null;
    }

    const camTrack = streamRef.current?.getVideoTracks()[0];
    if (peerRef.current && camTrack) {
      const sender = peerRef.current
        .getSenders()
        .find((s) => s.track && s.track.kind === 'video');
      if (sender) sender.replaceTrack(camTrack);
    }

    if (localVideoRef.current && streamRef.current) {
      localVideoRef.current.srcObject = streamRef.current;
    }
    setScreenSharing(false);
  };

  const toggleScreenShare = async () => {
    if (!screenSharing) {
      try {
        const screenStream = await navigator.mediaDevices.getDisplayMedia({
          video: true,
        });
        screenStreamRef.current = screenStream;
        const screenTrack = screenStream.getVideoTracks()[0];

        // Replace video track only if a second peer is connected
        if (peerRef.current) {
          const sender = peerRef.current
            .getSenders()
            .find((s) => s.track && s.track.kind === 'video');
          if (sender) sender.replaceTrack(screenTrack);
        }

        if (localVideoRef.current) {
          localVideoRef.current.srcObject = screenStream;
        }
        setScreenSharing(true);

        // Automatically switch back to camera when user clicks browser "Stop sharing"
        screenTrack.onended = () => {
          stopScreenShare();
        };
      } catch (err) {
        console.error('Screen share cancelled or failed:', err);
      }
    } else {
      stopScreenShare();
    }
  };

  const handleLeave = () => {
    if (peerRef.current) peerRef.current.close();
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((track) => track.stop());
    }
    if (screenStreamRef.current) {
      screenStreamRef.current.getTracks().forEach((track) => track.stop());
    }
    navigate('/dashboard');
  };

  const handleSendMessage = (e) => {
    e.preventDefault();
    if (!text.trim() || !socketRef.current) return;

    socketRef.current.emit('send-message', {
      meetingCode,
      userName: user.name || 'Guest',
      text: text.trim(),
    });
    setText('');
  };

  const handleCopyCode = () => {
    navigator.clipboard.writeText(meetingCode);
    setCopied(true);
    setTimeout(() => setCopied(false), 1500);
  };

  const handleSummarize = async (e) => {
    e.preventDefault();
    if (!transcript.trim()) return;
    setAiLoading(true);
    try {
      const res = await fetch(`${AI_URL}/summarize`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          title: `Meeting ${meetingCode}`,
          transcript,
        }),
      });
      const data = await res.json();
      setAiResult(data);

      // Save to MongoDB via your Node.js backend
      const token = localStorage.getItem('token');
      await fetch(`${API_URL}/api/meetings/${meetingCode}/summary`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          transcript,
          summary: data.summary,
          action_items: data.action_items || [],
        }),
      });
    } catch (err) {
      console.error('AI Service error:', err);
      setAiResult({
        summary: 'Could not reach the AI service. Please try again in a moment.',
        action_items: [],
      });
    } finally {
      setAiLoading(false);
    }
  };

  return (
    <div className="h-screen bg-slate-950 text-white flex flex-col">
      {/* Top Bar */}
      <header className="px-6 py-3 border-b border-slate-800 flex items-center justify-between">
        <div className="flex items-center gap-3">
          <h1 className="font-semibold text-base">Zoom Meet</h1>
          <span className="font-mono text-xs bg-slate-800 px-2.5 py-1 rounded text-slate-300">
            {meetingCode}
          </span>
          <button
            onClick={handleCopyCode}
            className="text-xs flex items-center gap-1 text-slate-400 hover:text-white transition cursor-pointer"
          >
            {copied ? (
              <Check className="w-3.5 h-3.5 text-green-400" />
            ) : (
              <Copy className="w-3.5 h-3.5" />
            )}
            {copied ? 'Copied' : 'Copy'}
          </button>
        </div>
        <span className="text-xs text-slate-400">{user.name || 'Guest'}</span>
      </header>

      {/* Main Content: Video Grid + Tabbed Sidebar */}
      <div className="flex-1 flex overflow-hidden">
        {/* Video Area */}
        <div className="flex-1 p-6 flex items-center justify-center">
          <div
            className={`grid gap-4 w-full max-w-5xl ${
              hasRemoteVideo ? 'grid-cols-1 md:grid-cols-2' : 'grid-cols-1 max-w-3xl'
            }`}
          >
            {/* Local Video */}
            <div className="relative aspect-video bg-slate-900 rounded-2xl overflow-hidden border border-slate-800">
              <video
                ref={localVideoRef}
                autoPlay
                muted
                playsInline
                className={`w-full h-full object-cover ${!camOn && !screenSharing ? 'hidden' : ''}`}
              />
              {!camOn && !screenSharing && (
                <div className="w-full h-full flex items-center justify-center text-slate-500 text-sm">
                  Camera is off
                </div>
              )}
              <div className="absolute bottom-3 left-3 bg-black/60 px-2.5 py-1 rounded-lg text-xs">
                {user.name || 'You'} (You){screenSharing ? ' • Sharing Screen' : ''}
              </div>
            </div>

            {/* Remote Video */}
            <div
              className={`relative aspect-video bg-slate-900 rounded-2xl overflow-hidden border border-slate-800 ${
                hasRemoteVideo ? '' : 'hidden'
              }`}
            >
              <video
                ref={remoteVideoRef}
                autoPlay
                playsInline
                className="w-full h-full object-cover"
              />
              <div className="absolute bottom-3 left-3 bg-black/60 px-2.5 py-1 rounded-lg text-xs">
                {remoteName || 'Participant'}
              </div>
            </div>
          </div>
        </div>

        {/* Sidebar: Live Chat + AI Summary */}
        <aside className="w-80 bg-slate-900 border-l border-slate-800 flex flex-col">
          <div className="flex border-b border-slate-800 text-xs font-semibold">
            <button
              onClick={() => setActiveTab('chat')}
              className={`flex-1 py-3 cursor-pointer transition ${
                activeTab === 'chat'
                  ? 'text-blue-400 border-b-2 border-blue-400'
                  : 'text-slate-400 hover:text-white'
              }`}
            >
              Live Chat
            </button>
            <button
              onClick={() => setActiveTab('ai')}
              className={`flex-1 py-3 cursor-pointer transition ${
                activeTab === 'ai'
                  ? 'text-blue-400 border-b-2 border-blue-400'
                  : 'text-slate-400 hover:text-white'
              }`}
            >
              AI Summary
            </button>
          </div>

          {activeTab === 'chat' ? (
            <>
              <div className="flex-1 overflow-y-auto p-4 space-y-3">
                {messages.length === 0 ? (
                  <p className="text-xs text-slate-500 text-center mt-8">
                    No messages yet. Say hello!
                  </p>
                ) : (
                  messages.map((msg) =>
                    msg.system ? (
                      <p key={msg.id} className="text-xs text-slate-500 text-center italic">
                        {msg.text}
                      </p>
                    ) : (
                      <div key={msg.id} className="bg-slate-800/80 rounded-xl p-2.5 text-sm">
                        <div className="flex items-center justify-between mb-1">
                          <span className="font-medium text-xs text-blue-400">{msg.userName}</span>
                          <span className="text-[10px] text-slate-500">{msg.time}</span>
                        </div>
                        <p className="text-slate-200 text-xs">{msg.text}</p>
                      </div>
                    )
                  )
                )}
              </div>

              <form onSubmit={handleSendMessage} className="p-3 border-t border-slate-800 flex gap-2">
                <input
                  type="text"
                  value={text}
                  onChange={(e) => setText(e.target.value)}
                  placeholder="Send a message..."
                  className="flex-1 bg-slate-800 text-xs rounded-lg px-3 py-2 text-white placeholder-slate-400 focus:outline-none focus:ring-1 focus:ring-blue-500"
                />
                <button
                  type="submit"
                  className="p-2 rounded-lg bg-blue-600 hover:bg-blue-700 transition cursor-pointer"
                >
                  <Send className="w-4 h-4" />
                </button>
              </form>
            </>
          ) : (
            <div className="flex-1 flex flex-col p-4 overflow-y-auto gap-3">
              <form onSubmit={handleSummarize} className="flex flex-col gap-2">
                <textarea
                  rows={5}
                  value={transcript}
                  onChange={(e) => setTranscript(e.target.value)}
                  placeholder="Paste meeting notes or transcript here..."
                  className="w-full bg-slate-800 text-xs rounded-lg p-3 text-white placeholder-slate-400 focus:outline-none focus:ring-1 focus:ring-blue-500 resize-none"
                />
                <button
                  type="submit"
                  disabled={aiLoading}
                  className="w-full py-2 rounded-lg bg-blue-600 hover:bg-blue-700 disabled:opacity-50 text-xs font-medium transition cursor-pointer"
                >
                  {aiLoading ? 'Summarizing...' : 'Generate AI Summary'}
                </button>
              </form>

              {aiResult && (
                <div className="bg-slate-800/80 rounded-xl p-3 space-y-3 text-xs">
                  <div>
                    <h3 className="font-semibold text-blue-400 mb-1">Summary</h3>
                    <p className="text-slate-200 leading-relaxed">{aiResult.summary}</p>
                  </div>

                  {aiResult.action_items && aiResult.action_items.length > 0 && (
                    <div>
                      <h3 className="font-semibold text-green-400 mb-1">Action Items</h3>
                      <ul className="list-disc list-inside space-y-1 text-slate-200">
                        {aiResult.action_items.map((item, idx) => (
                          <li key={idx}>{item}</li>
                        ))}
                      </ul>
                    </div>
                  )}
                </div>
              )}
            </div>
          )}
        </aside>
      </div>

      {/* Bottom Controls */}
      <footer className="py-4 border-t border-slate-800 flex items-center justify-center gap-4">
        <button
          onClick={toggleMic}
          className={`p-3 rounded-full transition cursor-pointer ${
            micOn ? 'bg-slate-800 hover:bg-slate-700' : 'bg-red-600 hover:bg-red-700'
          }`}
          title="Toggle Microphone"
        >
          {micOn ? <Mic className="w-5 h-5" /> : <MicOff className="w-5 h-5" />}
        </button>

        <button
          onClick={toggleCam}
          className={`p-3 rounded-full transition cursor-pointer ${
            camOn ? 'bg-slate-800 hover:bg-slate-700' : 'bg-red-600 hover:bg-red-700'
          }`}
          title="Toggle Camera"
        >
          {camOn ? <Video className="w-5 h-5" /> : <VideoOff className="w-5 h-5" />}
        </button>

        <button
          onClick={toggleScreenShare}
          className={`p-3 rounded-full transition cursor-pointer ${
            screenSharing ? 'bg-blue-600 hover:bg-blue-700' : 'bg-slate-800 hover:bg-slate-700'
          }`}
          title="Share Screen"
        >
          <MonitorUp className="w-5 h-5" />
        </button>

        <button
          onClick={handleLeave}
          className="px-5 py-3 rounded-full bg-red-600 hover:bg-red-700 flex items-center gap-2 text-sm font-medium transition cursor-pointer"
        >
          <PhoneOff className="w-4 h-4" />
          Leave
        </button>
      </footer>
    </div>
  );
}