import { useState, useRef, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Mic, MicOff, Send } from 'lucide-react';
import { useLang } from '@/lib/LangContext';

// Language code map for SpeechRecognition
const LANG_SPEECH: Record<string, string> = {
  en: 'en-IN', kn: 'kn-IN', hi: 'hi-IN',
  ta: 'ta-IN', te: 'te-IN', ml: 'ml-IN',
};

interface ChatMessage { id: number; role: 'user' | 'ai'; text: string; }

export default function VoicePage() {
  const { lang, t } = useLang();
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [listening, setListening] = useState(false);
  const [processing, setProcessing] = useState(false);
  const [inputText, setInputText] = useState('');
  const [transcript, setTranscript] = useState('');
  const [speechSupported, setSpeechSupported] = useState(true);
  const recognitionRef = useRef<any>(null);
  const chatEndRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const SpeechRecognition = (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;
    if (!SpeechRecognition) setSpeechSupported(false);
    return () => stopListening();
  }, []);

  useEffect(() => {
    chatEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, processing]);

  const stopListening = () => {
    if (recognitionRef.current) {
      try { recognitionRef.current.stop(); } catch {}
      recognitionRef.current = null;
    }
    setListening(false);
  };

  const startListening = () => {
    const SpeechRecognition = (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;
    if (!SpeechRecognition) {
      setInputText('Where do I throw away a plastic bottle?');
      return;
    }

    const recognition = new SpeechRecognition();
    recognition.lang = LANG_SPEECH[lang] || 'en-IN';
    recognition.continuous = false;
    recognition.interimResults = true;
    recognition.maxAlternatives = 1;
    recognitionRef.current = recognition;

    recognition.onstart = () => { setListening(true); setTranscript(''); };

    recognition.onresult = (event: any) => {
      let interim = '';
      let final = '';
      for (let i = event.resultIndex; i < event.results.length; i++) {
        const t = event.results[i][0].transcript;
        if (event.results[i].isFinal) final += t;
        else interim += t;
      }
      setTranscript(final || interim);
      if (final) {
        recognition.stop();
        setListening(false);
        sendQuery(final);
      }
    };

    recognition.onerror = (e: any) => {
      setListening(false);
      if (e.error === 'not-allowed') {
        setInputText('🎤 Microphone permission denied. Type your question instead.');
      } else if (e.error === 'no-speech') {
        setTranscript('No speech detected. Please try again or type below.');
      }
    };

    recognition.onend = () => setListening(false);
    recognition.start();
  };

  const sendQuery = async (query: string) => {
    const userMsg: ChatMessage = { id: Date.now(), role: 'user', text: query };
    setMessages(prev => [...prev, userMsg]);
    setTranscript('');
    setInputText('');
    setProcessing(true);

    try {
      const res = await fetch(`http://localhost:8000/api/v1/voice?query=${encodeURIComponent(query)}&lang=${lang}`);
      const data = await res.json();
      const aiText = data.success ? data.response : (data.error || 'Sorry, I could not process that. Try rephrasing.');
      setMessages(prev => [...prev, { id: Date.now() + 1, role: 'ai', text: aiText }]);
    } catch {
      setMessages(prev => [...prev, { id: Date.now() + 1, role: 'ai', text: '❌ Cannot connect to backend. Make sure Python server is running.' }]);
    } finally {
      setProcessing(false);
    }
  };

  const handleSend = () => {
    const q = inputText.trim();
    if (!q) return;
    sendQuery(q);
  };

  return (
    <div className="flex flex-col pb-24 px-4 pt-2 max-w-md mx-auto h-[calc(100vh-200px)]">
      <div className="mb-3">
        <h1 className="text-xl font-display font-bold">{t('voiceTitle')}</h1>
        <p className="text-xs text-muted-foreground mt-0.5">
          {speechSupported ? t('voiceMicHint') : t('voiceTypeHint')}
        </p>
      </div>

      {/* Chat messages */}
      <div className="flex-1 overflow-y-auto space-y-3 pr-1 mb-3">
        {messages.length === 0 && (
          <div className="flex flex-col items-center justify-center h-full gap-3 opacity-40">
            <Mic className="w-12 h-12 text-muted-foreground" />
            <p className="text-sm text-muted-foreground text-center">
              {t('voiceAskExample')}<br/>e.g. &quot;{t('voiceQ1')}&quot;
            </p>
          </div>
        )}

        <AnimatePresence initial={false}>
          {messages.map(msg => (
            <motion.div
              key={msg.id}
              className={`flex ${msg.role === 'user' ? 'justify-end' : 'justify-start'}`}
              initial={{ opacity: 0, y: 8, scale: 0.95 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              transition={{ type: 'spring', damping: 20 }}
            >
              <div className={`max-w-[85%] px-4 py-3 rounded-2xl text-sm leading-relaxed ${
                msg.role === 'user'
                  ? 'bg-primary text-primary-foreground rounded-br-sm'
                  : 'bg-card border border-border rounded-bl-sm'
              }`}>
                {msg.text}
              </div>
            </motion.div>
          ))}
        </AnimatePresence>

        {/* Processing bubble */}
        {processing && (
          <motion.div className="flex justify-start" initial={{ opacity: 0 }} animate={{ opacity: 1 }}>
            <div className="px-4 py-3 rounded-2xl bg-card border border-border rounded-bl-sm">
              <div className="flex gap-1.5 items-center">
                {[0, 0.2, 0.4].map(d => (
                  <motion.div key={d} className="w-2 h-2 rounded-full bg-primary" animate={{ y: [0, -6, 0] }} transition={{ duration: 0.8, repeat: Infinity, delay: d }} />
                ))}
              </div>
            </div>
          </motion.div>
        )}

        {/* Live transcript preview */}
        {transcript && (
          <motion.div className="flex justify-end" initial={{ opacity: 0 }} animate={{ opacity: 1 }}>
            <div className="max-w-[85%] px-4 py-3 rounded-2xl bg-primary/30 border border-primary/40 text-sm rounded-br-sm italic text-muted-foreground">
              🎤 {transcript}…
            </div>
          </motion.div>
        )}

        <div ref={chatEndRef} />
      </div>

      {/* Input area */}
      <div className="flex gap-2 items-center">
        <input
          type="text"
          value={inputText}
          onChange={e => setInputText(e.target.value)}
          onKeyDown={e => e.key === 'Enter' && handleSend()}
          placeholder={t('voiceInputPlaceholder')}
          className="flex-1 px-4 py-3 bg-muted border border-border rounded-xl text-sm text-foreground outline-none focus:border-primary transition-colors"
          disabled={listening || processing}
        />
        {inputText.trim() ? (
          <motion.button
            onClick={handleSend}
            disabled={processing}
            className="w-12 h-12 rounded-xl bg-primary flex items-center justify-center flex-shrink-0"
            whileTap={{ scale: 0.9 }}
          >
            <Send className="w-4.5 h-4.5 text-primary-foreground" />
          </motion.button>
        ) : (
          <motion.button
            onClick={listening ? stopListening : startListening}
            disabled={processing}
            className={`w-12 h-12 rounded-xl flex items-center justify-center flex-shrink-0 transition-colors ${
              listening ? 'bg-red-500' : 'bg-primary'
            }`}
            whileTap={{ scale: 0.9 }}
          >
            {listening
              ? <MicOff className="w-5 h-5 text-white" />
              : <Mic className="w-5 h-5 text-primary-foreground" />
            }
          </motion.button>
        )}
      </div>

      {/* Mic status */}
      {listening && (
        <motion.div className="flex items-center justify-center gap-2 mt-2" initial={{ opacity: 0 }} animate={{ opacity: 1 }}>
          <motion.div className="w-2 h-2 rounded-full bg-red-500" animate={{ scale: [1, 1.5, 1] }} transition={{ duration: 0.6, repeat: Infinity }} />
          <span className="text-xs text-red-400 font-medium">{t('listeningNow')}</span>
        </motion.div>
      )}

      {/* Quick suggestion chips */}
      {messages.length === 0 && !listening && (
        <div className="flex flex-wrap gap-2 mt-3">
          {[
            t('voiceQ1'),
            t('voiceQ2'),
            t('voiceQ3'),
            t('voiceQ4'),
          ].map(q => (
            <button
              key={q}
              onClick={() => sendQuery(q)}
              className="text-[11px] px-3 py-1.5 rounded-full bg-muted text-muted-foreground border border-border"
            >
              {q}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
