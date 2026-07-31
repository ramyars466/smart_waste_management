import { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Moon, Sun, Globe, Bell, Info, Volume2, Recycle, ChevronDown, X, LogOut } from 'lucide-react';
import { useLang } from '@/lib/LangContext';
import { LangCode } from '@/lib/translations';

const LANG_OPTIONS: { code: LangCode; native: string; english: string }[] = [
  { code: 'en', native: 'English', english: 'English' },
  { code: 'kn', native: 'ಕನ್ನಡ', english: 'Kannada' },
  { code: 'hi', native: 'हिन्दी', english: 'Hindi' },
  { code: 'ta', native: 'தமிழ்', english: 'Tamil' },
  { code: 'te', native: 'తెలుగు', english: 'Telugu' },
  { code: 'ml', native: 'മലയാളം', english: 'Malayalam' },
];

export default function SettingsPage() {
  const { t, lang, setLang } = useLang();
  const [darkMode, setDarkMode] = useState(() => document.documentElement.classList.contains('dark'));
  const [notifications, setNotifications] = useState(true);
  const [sound, setSound] = useState(false);
  const [showAbout, setShowAbout] = useState(false);
  const [currentUser, setCurrentUser] = useState<{name: string, email: string} | null>(null);
  const [totalScans, setTotalScans] = useState(0);

  const getTierInfo = (scans: number) => {
    if (scans < 10) return { name: 'Bronze', color: 'from-amber-700 to-amber-500', next: 10, current: scans };
    if (scans < 50) return { name: 'Silver', color: 'from-slate-400 to-slate-300', next: 50, current: scans };
    if (scans < 100) return { name: 'Gold', color: 'from-yellow-500 to-amber-300', next: 100, current: scans };
    return { name: 'Platinum', color: 'from-cyan-400 to-blue-500', next: 500, current: scans };
  };

  const tier = getTierInfo(totalScans);
  const progressPercent = Math.min(100, Math.round((tier.current / tier.next) * 100));

  useEffect(() => {
    const saved = localStorage.getItem('swachhscan_user');
    if (saved) {
      const parsed = JSON.parse(saved);
      setCurrentUser(parsed);
      
      const url = new URL('http://localhost:8000/api/v1/stats');
      url.searchParams.append('email', parsed.email);
      fetch(url.toString())
        .then(r => r.json())
        .then(d => {
          if (d.success) {
            const total = (d.composition || []).reduce((sum: number, c: any) => sum + c.value, 0);
            setTotalScans(total);
          }
        }).catch(() => {});
    }
  }, []);

  const toggleDark = () => {
    setDarkMode(!darkMode);
    document.documentElement.classList.toggle('dark', !darkMode);
  };

  const wasteInfo = t('wasteInfo') as any[];

  return (
    <div className="px-4 pb-24 pt-2 space-y-5 max-w-md mx-auto">
      <h1 className="text-xl font-display font-bold">{t('settingsTitle')}</h1>

      {/* My Account */}
      {currentUser && (
        <div className="waste-card p-4 space-y-4 bg-primary/5 border-primary/20">
          <h3 className="text-xs font-semibold uppercase tracking-wider text-primary flex items-center gap-2">
            👤 My Account
          </h3>
          <div className="flex items-center gap-4">
            <div className="w-14 h-14 rounded-full bg-gradient-to-br from-primary to-emerald-400 flex items-center justify-center text-primary-foreground text-xl font-bold uppercase shadow-md">
              {currentUser.name.charAt(0)}
            </div>
            <div className="flex-1">
              <h2 className="text-lg font-bold font-display leading-tight">{currentUser.name}</h2>
              <p className="text-xs text-muted-foreground">{currentUser.email}</p>
            </div>
            <div className="text-right">
              <div className="text-xl font-display font-bold text-primary">{totalScans}</div>
              <p className="text-[10px] uppercase text-muted-foreground">Scans</p>
            </div>
          </div>
          
          <div className="pt-3 border-t border-primary/10">
            <div className="flex justify-between items-center mb-1.5">
              <span className={`text-xs font-bold text-transparent bg-clip-text bg-gradient-to-r ${tier.color}`}>
                {tier.name} Tier
              </span>
              <span className="text-[10px] text-muted-foreground">{tier.current} / {tier.next} to next</span>
            </div>
            <div className="h-2.5 w-full bg-primary/10 rounded-full overflow-hidden">
              <motion.div 
                className={`h-full rounded-full bg-gradient-to-r ${tier.color}`}
                initial={{ width: 0 }}
                animate={{ width: `${progressPercent}%` }}
                transition={{ duration: 1, delay: 0.2 }}
              />
            </div>
          </div>
        </div>
      )}

      {/* Appearance */}
      <div className="waste-card space-y-1">
        <h3 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground mb-2">{t('appearance')}</h3>
        <button onClick={toggleDark} className="w-full flex items-center justify-between py-3">
          <div className="flex items-center gap-3">
            {darkMode ? <Moon className="w-4 h-4 text-primary" /> : <Sun className="w-4 h-4 text-amber-500" />}
            <span className="text-sm font-medium">{t('darkMode')}</span>
          </div>
          <div className={`w-10 h-6 rounded-full transition-colors ${darkMode ? 'bg-primary' : 'bg-muted'} relative`}>
            <motion.div
              className="absolute top-1 w-4 h-4 rounded-full bg-white shadow"
              animate={{ left: darkMode ? 22 : 2 }}
              transition={{ type: 'spring', stiffness: 400 }}
            />
          </div>
        </button>
      </div>

      {/* Language — REAL switching */}
      <div className="waste-card space-y-3">
        <h3 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground flex items-center gap-2">
          <Globe className="w-3.5 h-3.5" /> {t('language')}
        </h3>
        <div className="flex flex-wrap gap-2">
          {LANG_OPTIONS.map(l => (
            <motion.button
              key={l.code}
              onClick={() => setLang(l.code)}
              className={`px-3 py-1.5 rounded-full text-xs font-medium transition-all ${lang === l.code ? 'bg-primary text-primary-foreground ring-2 ring-primary/40' : 'bg-muted text-muted-foreground'
                }`}
              whileTap={{ scale: 0.95 }}
            >
              {l.native}
            </motion.button>
          ))}
        </div>
        <p className="text-[10px] text-muted-foreground">
          {lang !== 'en' ? `✅ Interface translated to ${LANG_OPTIONS.find(l => l.code === lang)?.english}` : 'Select a language to translate the entire app'}
        </p>
      </div>

      {/* Preferences */}
      <div className="waste-card space-y-1">
        <h3 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground mb-2">{t('preferences')}</h3>
        <button onClick={() => setNotifications(!notifications)} className="w-full flex items-center justify-between py-3 border-b border-border">
          <div className="flex items-center gap-3">
            <Bell className="w-4 h-4 text-muted-foreground" />
            <span className="text-sm font-medium">{t('notifications')}</span>
          </div>
          <div className={`w-10 h-6 rounded-full transition-colors ${notifications ? 'bg-primary' : 'bg-muted'} relative`}>
            <motion.div className="absolute top-1 w-4 h-4 rounded-full bg-white shadow" animate={{ left: notifications ? 22 : 2 }} transition={{ type: 'spring', stiffness: 400 }} />
          </div>
        </button>
        <button onClick={() => setSound(!sound)} className="w-full flex items-center justify-between py-3">
          <div className="flex items-center gap-3">
            <Volume2 className="w-4 h-4 text-muted-foreground" />
            <span className="text-sm font-medium">{t('soundEffects')}</span>
          </div>
          <div className={`w-10 h-6 rounded-full transition-colors ${sound ? 'bg-primary' : 'bg-muted'} relative`}>
            <motion.div className="absolute top-1 w-4 h-4 rounded-full bg-white shadow" animate={{ left: sound ? 22 : 2 }} transition={{ type: 'spring', stiffness: 400 }} />
          </div>
        </button>
      </div>

      {/* Waste Info Guide */}
      <div className="waste-card space-y-3">
        <h3 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">{t('wasteInfoTitle')}</h3>
        <div className="space-y-2">
          {wasteInfo?.map((item: any, i: number) => (
            <motion.details key={i} className="rounded-xl overflow-hidden border border-border">
              <summary className={`flex items-center gap-3 p-3 cursor-pointer ${item.color} bg-opacity-10`}>
                <div className={`w-2 h-2 rounded-full ${item.color}`} />
                <span className="text-sm font-semibold flex-1">{item.type}</span>
                <span className="text-xs text-muted-foreground">{item.desc}</span>
              </summary>
              <div className="p-3 bg-muted/30 text-sm text-foreground leading-relaxed">
                {item.detail}
              </div>
            </motion.details>
          ))}
        </div>
      </div>

      {/* About Button */}
      <div className="waste-card">
        <button
          className="w-full flex items-center justify-between py-2"
          onClick={() => setShowAbout(true)}
        >
          <div className="flex items-center gap-3">
            <Info className="w-4 h-4 text-muted-foreground" />
            <span className="text-sm font-medium">{t('aboutTitle')}</span>
          </div>
          <ChevronDown className="w-4 h-4 text-muted-foreground" />
        </button>
      </div>

      <div className="flex items-center justify-center gap-2 pt-4 text-muted-foreground">
        <Recycle className="w-4 h-4" />
        <span className="text-xs">{t('version')}</span>
      </div>

      {/* About Modal */}
      <AnimatePresence>
        {showAbout && (
          <motion.div
            className="fixed inset-0 z-[9999] flex items-end justify-center bg-black/60 backdrop-blur-sm"
            initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
            onClick={() => setShowAbout(false)}
          >
            <motion.div
              className="w-full max-w-md bg-card rounded-t-3xl border-t border-border overflow-y-auto"
              style={{ maxHeight: '90vh' }}
              initial={{ y: '100%' }} animate={{ y: 0 }} exit={{ y: '100%' }}
              transition={{ type: 'spring', damping: 25 }}
              onClick={e => e.stopPropagation()}
            >
              <div className="p-6 space-y-5">
                <div className="flex items-center justify-between">
                  <h2 className="text-lg font-display font-bold">{t('aboutTitle')}</h2>
                  <button onClick={() => setShowAbout(false)}>
                    <X className="w-5 h-5 text-muted-foreground" />
                  </button>
                </div>

                {/* App identity */}
                <div className="flex items-center gap-3">
                  <div className="w-14 h-14 rounded-2xl bg-gradient-to-br from-primary to-emerald-400 flex items-center justify-center shadow-lg">
                    <Recycle className="w-7 h-7 text-primary-foreground" />
                  </div>
                  <div>
                    <p className="font-bold text-base">{t('appName')}</p>
                    <p className="text-xs text-muted-foreground">Edge AI Waste Management Platform</p>
                    <p className="text-[10px] text-primary font-mono mt-0.5">v1.0.0 · Global Edition</p>
                  </div>
                </div>

                <p className="text-sm text-foreground leading-relaxed">{t('aboutDesc')}</p>

                {/* ── Creator Card ── */}
                <div className="rounded-2xl border border-primary/30 bg-primary/5 p-4 space-y-3">
                  <p className="text-[10px] font-bold uppercase tracking-widest text-primary">👩‍💻 Created By</p>

                  {/* Avatar + Name */}
                  <div className="flex items-center gap-3">
                    <div className="w-14 h-14 rounded-full bg-gradient-to-br from-primary via-emerald-400 to-cyan-400 flex items-center justify-center text-2xl font-bold text-primary-foreground shadow-lg flex-shrink-0">
                      R
                    </div>
                    <div>
                      <p className="font-display font-bold text-lg leading-snug">Ramya RS</p>
                      <p className="text-xs text-primary font-medium">AI/ML Engineer · Full-Stack Developer</p>
                      <p className="text-[10px] text-muted-foreground mt-0.5">B.E · AI & ML</p>
                    </div>
                  </div>

                  {/* Bio */}
                  <p className="text-xs text-foreground leading-relaxed border-t border-border pt-3">
                    Passionate about building real-world AI systems that solve environmental and social challenges.
                    Ramya specializes in Edge AI, computer vision, and full-stack development with Python &amp; React.
                    This project -a smart waste classification platform demonstrates applied machine learning
                    for global urban waste segregation challenges using TFLite, YOLOv8, and multilingual NLP.
                  </p>

                  {/* Divider */}
                  <div className="border-t border-border" />

                  {/* Contact details */}
                  <div className="space-y-2">
                    <p className="text-[10px] font-bold uppercase tracking-widest text-muted-foreground">📬 Contact</p>
                    <div className="grid grid-cols-1 gap-2">
                      <a
                        href="tel:+917204085650"
                        className="flex items-center gap-3 p-2.5 rounded-xl bg-muted hover:bg-primary/10 transition-colors group"
                      >
                        <span className="text-lg">📞</span>
                        <div>
                          <p className="text-[10px] text-muted-foreground">Mobile</p>
                          <p className="text-sm font-semibold font-mono group-hover:text-primary transition-colors">+91 7204085650</p>
                        </div>
                      </a>
                      <a
                        href="mailto:ramyars066@gmail.com"
                        className="flex items-center gap-3 p-2.5 rounded-xl bg-muted hover:bg-primary/10 transition-colors group"
                      >
                        <span className="text-lg">✉️</span>
                        <div>
                          <p className="text-[10px] text-muted-foreground">Email</p>
                          <p className="text-sm font-semibold group-hover:text-primary transition-colors">ramyars066@gmail.com</p>
                        </div>
                      </a>
                    </div>
                  </div>
                </div>

                {/* Tech stack */}
                <div className="space-y-2">
                  <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">⚙️ Tech Stack</p>
                  <div className="grid grid-cols-2 gap-2 text-xs">
                    {[
                      { label: 'AI Model', value: 'MobileNetV2 TFLite' },
                      { label: 'Object Detection', value: 'YOLOv8 Nano' },
                      { label: 'Dataset', value: 'TrashNet (2,527 imgs)' },
                      { label: 'Backend', value: 'FastAPI + SQLite' },
                      { label: 'Barcode DB', value: 'OpenFoodFacts API' },
                      { label: 'Maps', value: 'OpenStreetMap + Leaflet' },
                      { label: 'Frontend', value: 'React + Vite + Tailwind' },
                      { label: 'Multilingual', value: '6 Indian Languages' },
                    ].map(item => (
                      <div key={item.label} className="waste-card p-2.5">
                        <p className="text-muted-foreground text-[10px]">{item.label}</p>
                        <p className="font-semibold mt-0.5 text-xs">{item.value}</p>
                      </div>
                    ))}
                  </div>
                </div>

                <button
                  onClick={() => {
                    localStorage.removeItem('swachhscan_user');
                    window.dispatchEvent(new Event('app-logout'));
                  }}
                  className="w-full flex items-center justify-center gap-2 p-3 mt-4 rounded-xl bg-red-500/10 text-red-500 hover:bg-red-500/20 font-semibold transition-colors"
                >
                  <LogOut className="w-5 h-5" />
                  Logout
                </button>

                <p className="text-[10px] text-center text-muted-foreground pb-2 mt-4">{t('version')} · Made with 💚 for a Cleaner Planet</p>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

    </div>
  );
}
