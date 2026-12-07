import React, { useEffect, useRef } from 'react';
import { Mic, MicOff, Trash2, Github, AlertCircle } from 'lucide-react';
import { useGeminiLive } from './hooks/useGeminiLive';
import { Visualizer } from './components/Visualizer';
import { TranscriptItem } from './components/TranscriptItem';

const App: React.FC = () => {
  const { isConnected, transcripts, volume, error, connect, disconnect, clearTranscripts } = useGeminiLive();
  const bottomRef = useRef<HTMLDivElement>(null);

  // Auto-scroll to bottom when new transcripts arrive
  useEffect(() => {
    if (bottomRef.current) {
      bottomRef.current.scrollIntoView({ behavior: 'smooth' });
    }
  }, [transcripts]);

  const toggleConnection = () => {
    if (isConnected) {
      disconnect();
    } else {
      connect();
    }
  };

  return (
    <div className="flex flex-col h-screen bg-slate-950 text-slate-200">
      
      {/* Header */}
      <header className="flex-none h-16 border-b border-slate-800 bg-slate-900/50 backdrop-blur-md flex items-center justify-between px-6 z-10">
        <div className="flex items-center gap-3">
          <div className="w-8 h-8 rounded-lg bg-gradient-to-br from-indigo-500 to-purple-600 flex items-center justify-center shadow-lg shadow-indigo-500/20">
             <Mic size={18} className="text-white" />
          </div>
          <h1 className="font-bold text-lg tracking-tight text-slate-100">
            Gemini <span className="text-indigo-400 font-light">Live Transcribe</span>
          </h1>
        </div>
        
        <div className="flex items-center gap-4">
          <a href="#" className="text-slate-400 hover:text-white transition-colors">
            <Github size={20} />
          </a>
        </div>
      </header>

      {/* Main Content Area */}
      <main className="flex-1 overflow-y-auto relative scrollbar-hide px-4 md:px-6 py-6 max-w-4xl mx-auto w-full">
        {transcripts.length === 0 && !error && (
          <div className="h-full flex flex-col items-center justify-center text-center opacity-40">
            <Mic size={48} className="mb-4 text-slate-600" />
            <p className="text-lg font-medium text-slate-400">Ready to transcribe</p>
            <p className="text-sm text-slate-600 mt-2">Click the microphone to start the live session</p>
          </div>
        )}

        {error && (
           <div className="mb-6 p-4 rounded-lg bg-red-500/10 border border-red-500/20 flex items-center gap-3 text-red-400">
              <AlertCircle size={20} />
              <p>{error}</p>
           </div>
        )}

        {/* Transcript List */}
        <div className="space-y-2 pb-24">
          {transcripts.map((item) => (
            <TranscriptItem key={item.id} item={item} />
          ))}
          <div ref={bottomRef} />
        </div>
      </main>

      {/* Floating Visualizer (Background style or sticky) */}
      {isConnected && (
         <div className="fixed bottom-28 left-1/2 -translate-x-1/2 pointer-events-none z-0">
            <Visualizer volume={volume} isActive={isConnected} />
         </div>
      )}

      {/* Footer Controls */}
      <footer className="flex-none p-6 flex justify-center items-center gap-6 relative z-10">
        {/* Clear Button */}
        <button 
          onClick={clearTranscripts}
          disabled={transcripts.length === 0}
          className="p-3 rounded-full text-slate-400 hover:text-red-400 hover:bg-slate-800 transition-all disabled:opacity-30 disabled:hover:bg-transparent disabled:hover:text-slate-400"
          title="Clear transcript"
        >
          <Trash2 size={24} />
        </button>

        {/* Main Mic Button */}
        <button
          onClick={toggleConnection}
          className={`
            relative group flex items-center justify-center w-16 h-16 rounded-full transition-all duration-300 shadow-xl
            ${isConnected 
              ? 'bg-red-500 hover:bg-red-600 shadow-red-500/30' 
              : 'bg-indigo-600 hover:bg-indigo-500 shadow-indigo-500/30 hover:scale-105'
            }
          `}
        >
          {isConnected ? (
             <div className="w-6 h-6 bg-white rounded-sm" /> // Stop icon square
          ) : (
             <Mic size={28} className="text-white" />
          )}
          
          {/* Ripple effect when active */}
          {isConnected && (
             <span className="absolute -inset-1 rounded-full border border-red-500 opacity-50 animate-ping pointer-events-none" />
          )}
        </button>

        {/* Status Indicator */}
        <div className={`absolute bottom-2 left-1/2 -translate-x-1/2 text-xs font-medium tracking-wide
          ${isConnected ? 'text-green-400' : 'text-slate-500'}
        `}>
          {isConnected ? 'LISTENING...' : 'OFFLINE'}
        </div>

      </footer>
    </div>
  );
};

export default App;
