import React, {
  useState,
  useEffect,
  useCallback,
  useRef,
  useMemo,
  lazy,
  Suspense,
} from 'react';
import { motion } from 'motion/react';
import {
  Github,
  Sparkles,
  Activity,
  Cloud,
  Monitor,
  User,
  Terminal,
  ExternalLink,
  ShieldCheck,
  Trophy,
  Layout,
  Coffee,
  Settings2,
  Power,
  ShieldAlert,
  Star,
  History,
  Radio,
  Link as LinkIcon,
  Info,
  Flame,
  Mail,
  Copy,
  Check,
  X,
} from 'lucide-react';
import { db } from './firebase';
import { doc, onSnapshot, setDoc, serverTimestamp } from 'firebase/firestore';

const LazyMinecraftSkinViewer = lazy(() =>
  import('./MinecraftSkinViewer').then((m) => ({
    default: m.MinecraftSkinViewer,
  }))
);

const LANYARD_USER_ID = '811980224711098478';
const KONAMI_CODE = [
  'arrowup',
  'arrowup',
  'arrowdown',
  'arrowdown',
  'arrowleft',
  'arrowright',
  'arrowleft',
  'arrowright',
  'b',
  'a',
];
const SOUND_SOURCES = {
  hover: 'https://assets.mixkit.co/active_storage/sfx/2571/2571-preview.mp3',
  click: 'https://assets.mixkit.co/active_storage/sfx/2568/2568-preview.mp3',
  xp: 'https://www.myinstants.com/media/sounds/levelup.mp3',
  glitch: 'https://assets.mixkit.co/active_storage/sfx/2658/2658-preview.mp3',
} as const;

const PROFILE_ITEMS = [
  { label: 'Name', value: 'Kit' },
  { label: 'Age', value: '21' },
  { label: 'Pronouns', value: 'They/Them' },
  { label: 'Timezone', value: 'GMT' },
] as const;

const PROJECTS = [
  {
    label: 'Calirx',
    desc: 'Personal website commission',
    href: 'https://www.calirx.info/',
  },
  {
    label: 'KitAutoJoin',
    desc: 'Minecraft mod for auto-joining full servers',
    href: 'https://www.curseforge.com/minecraft/mc-mods/kitautojoin',
  },
  {
    label: "Kit's Chunky Offline",
    desc: 'Minecraft mod to run Chunky when offline',
    href: 'https://www.curseforge.com/minecraft/mc-mods/kits-chunky-offline',
  },
] as const;

const SECRETS = ['xp_egg', 'konami', 'profile'] as const;

interface Track {
  name: string;
  artist: string;
  album: string;
  image: string;
  nowPlaying: boolean;
  url: string;
}

interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  color: string;
  size: number;
  life: number;
  isSparkle: boolean;
}

type EmitParticlesFn = (
  x: number,
  y: number,
  count?: number,
  color?: string,
  size?: number,
  isSparkle?: boolean
) => void;

const itemVariants = {
  hidden: { y: 20, opacity: 0 },
  visible: {
    y: 0,
    opacity: 1,
    transition: { type: 'spring' as const, stiffness: 80, damping: 20 },
  },
};

const containerVariants = {
  hidden: { opacity: 0 },
  visible: {
    opacity: 1,
    transition: { staggerChildren: 0.1, delayChildren: 0.2 },
  },
};

const RetroPanel = React.memo(
  ({
    children,
    className = '',
    title,
    icon,
    isUltrakill,
    onClick,
    hoverable,
    rightIcon,
  }: any) => {
    const isClickable = onClick || hoverable;
    return (
      <motion.section
        variants={itemVariants}
        onClick={onClick}
        className={`relative overflow-hidden ${isClickable ? 'cursor-pointer select-none transition-all duration-200 hover:-translate-y-1 hover:-translate-x-1 hover:shadow-[8px_8px_0px_rgba(0,0,0,1)] active:translate-y-1 active:translate-x-1 active:shadow-none' : ''} ${
          isUltrakill
            ? 'bg-[#150000] border-[4px] border-t-red-500/50 border-l-red-500/50 border-b-red-950 border-r-red-950 shadow-[6px_6px_0px_rgba(100,0,0,0.8)]'
            : 'bg-[#0f0c13] border-[4px] border-t-white/20 border-l-white/20 border-b-black/80 border-r-black/80 shadow-[6px_6px_0px_rgba(0,0,0,0.8)]'
        } ${className}`}
      >
        <div className="absolute inset-0 opacity-[0.03] pointer-events-none retro-noise" />

        {title && (
          <div
            className={`p-4 border-b-[4px] flex items-center justify-between ${
              isUltrakill
                ? 'bg-red-900/20 border-b-red-950/80'
                : 'bg-black/40 border-b-black/80'
            }`}
          >
            <h3 className="font-mono text-[10px] opacity-80 uppercase tracking-widest flex items-center gap-2 font-bold text-shadow-hard">
              {icon} {title}
            </h3>
            {rightIcon}
          </div>
        )}
        <div className="relative z-10 w-full">{children}</div>
      </motion.section>
    );
  }
);

const formatTime = (ms: number) => {
  const totalSeconds = Math.floor(ms / 1000);
  const m = Math.floor(totalSeconds / 60);
  const s = Math.floor(totalSeconds % 60);
  return `${m}:${s.toString().padStart(2, '0')}`;
};

// Isolated ticker so the 1-second Spotify progress update doesn't re-render the whole page
const SpotifyProgressBar = React.memo(
  ({
    start,
    end,
    isUltrakill,
  }: {
    start: number;
    end: number;
    isUltrakill: boolean;
  }) => {
    const [progress, setProgress] = useState(0);
    const [time, setTime] = useState({ current: '0:00', total: '0:00' });

    useEffect(() => {
      const total = Math.max(end - start, 1);
      const totalFormatted = formatTime(total);

      const update = () => {
        if (document.hidden) return;
        const current = Math.max(Date.now() - start, 0);
        setProgress(Math.min((current / total) * 100, 100));
        setTime({
          current: formatTime(Math.min(current, total)),
          total: totalFormatted,
        });
      };

      update();
      const interval = setInterval(update, 1000);
      return () => clearInterval(interval);
    }, [start, end]);

    return (
      <div className="w-full flex items-center gap-2 px-3 pb-2 pt-0 mt-auto">
        <div className="flex-1 h-1 md:h-1.5 bg-black/60 shadow-[inset_1px_1px_0px_rgba(0,0,0,1)] relative">
          <div
            className={`absolute top-0 bottom-0 left-0 transition-all duration-1000 ease-linear ${
              isUltrakill
                ? 'bg-red-500 shadow-[0_0_8px_rgba(239,68,68,0.8)]'
                : 'bg-[#ffb7c5] shadow-[0_0_8px_rgba(255,183,197,0.8)]'
            }`}
            style={{ width: `${progress}%` }}
          />
        </div>
        <span className="font-mono text-[8px] md:text-[9px] text-white/50 font-bold tracking-widest leading-none whitespace-nowrap">
          {time.current} / {time.total}
        </span>
      </div>
    );
  }
);

// On-demand canvas particle overlay (0% idle CPU, 0 React re-renders)
const ParticleCanvas = React.memo(
  ({
    emitRef,
    performanceMode,
  }: {
    emitRef: React.MutableRefObject<EmitParticlesFn>;
    performanceMode: boolean;
  }) => {
    const canvasRef = useRef<HTMLCanvasElement | null>(null);
    const particlesRef = useRef<Particle[]>([]);
    const rafRef = useRef(0);
    const perfRef = useRef(performanceMode);

    useEffect(() => {
      perfRef.current = performanceMode;
      if (performanceMode) {
        particlesRef.current.length = 0;
        if (rafRef.current) {
          cancelAnimationFrame(rafRef.current);
          rafRef.current = 0;
        }
        const canvas = canvasRef.current;
        const ctx = canvas?.getContext('2d');
        if (canvas && ctx) ctx.clearRect(0, 0, canvas.width, canvas.height);
      }
    }, [performanceMode]);

    useEffect(() => {
      const canvas = canvasRef.current;
      if (!canvas) return;
      const ctx = canvas.getContext('2d');
      if (!ctx) return;

      let resizeTimer = 0;
      const resize = () => {
        canvas.width = window.innerWidth;
        canvas.height = window.innerHeight;
      };
      resize();

      const onResize = () => {
        clearTimeout(resizeTimer);
        resizeTimer = window.setTimeout(resize, 120);
      };
      window.addEventListener('resize', onResize, { passive: true });

      const loop = () => {
        rafRef.current = 0;
        const list = particlesRef.current;
        ctx.clearRect(0, 0, canvas.width, canvas.height);

        let writeIdx = 0;
        for (let i = 0; i < list.length; i++) {
          const p = list[i];
          p.x += p.vx;
          p.y += p.vy;
          p.vy += p.isSparkle ? 0.01 : 0.1;
          p.life -= p.isSparkle ? 0.015 : 0.02;

          if (p.life > 0) {
            const side = p.size * 1.5;
            ctx.globalAlpha = p.life;
            ctx.fillStyle = p.color;
            ctx.fillRect(p.x - side * 0.5, p.y - side * 0.5, side, side);
            list[writeIdx++] = p;
          }
        }
        list.length = writeIdx;
        ctx.globalAlpha = 1;

        if (list.length > 0 && !perfRef.current) {
          rafRef.current = requestAnimationFrame(loop);
        }
      };

      emitRef.current = (
        x,
        y,
        count = 8,
        color = '#ffb7c5',
        size = 4,
        isSparkle = false
      ) => {
        if (perfRef.current || document.hidden) return;
        const list = particlesRef.current;
        // Hard cap keeps extreme spam smooth on low-end devices
        if (list.length > 220) {
          list.splice(0, list.length - 180);
        }
        for (let i = 0; i < count; i++) {
          const angle = Math.random() * Math.PI * 2;
          const force = isSparkle
            ? Math.random() * 1.5 + 0.5
            : 2 + Math.random() * 5;
          list.push({
            x,
            y,
            vx: Math.cos(angle) * force,
            vy: isSparkle
              ? Math.sin(angle) * force
              : Math.sin(angle) * force - 1.5,
            color,
            size: isSparkle ? Math.random() * 1.8 + 0.8 : Math.random() * size + 2,
            life: 1.0,
            isSparkle,
          });
        }
        if (!rafRef.current) {
          rafRef.current = requestAnimationFrame(loop);
        }
      };

      return () => {
        window.removeEventListener('resize', onResize);
        clearTimeout(resizeTimer);
        if (rafRef.current) {
          cancelAnimationFrame(rafRef.current);
          rafRef.current = 0;
        }
      };
    }, [emitRef]);

    return (
      <canvas
        ref={canvasRef}
        aria-hidden="true"
        className="fixed inset-0 w-full h-full pointer-events-none z-[300]"
      />
    );
  }
);

const useIsDesktop = () => {
  const [isDesktop, setIsDesktop] = useState(() =>
    typeof window !== 'undefined'
      ? window.matchMedia('(min-width: 768px)').matches
      : true
  );

  useEffect(() => {
    const mq = window.matchMedia('(min-width: 768px)');
    const onChange = (e: MediaQueryListEvent) => setIsDesktop(e.matches);
    mq.addEventListener('change', onChange);
    return () => mq.removeEventListener('change', onChange);
  }, []);

  return isDesktop;
};

const App: React.FC = () => {
  const [lanyardData, setLanyardData] = useState<any>(null);
  const [track, setTrack] = useState<Track | null>(null);
  const [cachedTrack, setCachedTrack] = useState<Track | null>(null);
  const [lastFmTrack, setLastFmTrack] = useState<Track | null>(null);
  const [headerClicks, setHeaderClicks] = useState(0);
  const [foundSecrets, setFoundSecrets] = useState<string[]>([]);
  const [performanceMode, setPerformanceMode] = useState(false);
  const [showSettings, setShowSettings] = useState(false);
  const [isUltrakillMode, setIsUltrakillMode] = useState(false);
  const [showEmailPopup, setShowEmailPopup] = useState(false);
  const [copiedEmail, setCopiedEmail] = useState(false);

  const isDesktop = useIsDesktop();
  const hasInteractedRef = useRef(false);
  const audioPoolRef = useRef<Partial<Record<keyof typeof SOUND_SOURCES, HTMLAudioElement>>>({});
  const emitParticlesRef = useRef<EmitParticlesFn>(() => {});
  const konamiProgressRef = useRef<string[]>([]);
  const lastSavedTrackRef = useRef<string>('');
  const isUltrakillRef = useRef(isUltrakillMode);
  isUltrakillRef.current = isUltrakillMode;

  // Keep body classes in sync so index.html canvas & CSS need zero DOM queries or :has()
  useEffect(() => {
    document.body.classList.toggle('ultrakill-active', isUltrakillMode);
    document.body.classList.toggle('perf-off', performanceMode);
    window.dispatchEvent(new Event('kitsuya:state'));
  }, [isUltrakillMode, performanceMode]);

  // Lanyard WebSocket + 5s REST fallback when disconnected
  useEffect(() => {
    let isMounted = true;
    let wsConnected = false;
    let ws: WebSocket | null = null;
    let heartbeatInterval: ReturnType<typeof setInterval>;
    let reconnectTimeout: ReturnType<typeof setTimeout>;
    const controller = new AbortController();

    const fetchLanyard = () => {
      if (wsConnected || document.hidden) return;
      fetch(`https://api.lanyard.rest/v1/users/${LANYARD_USER_ID}`, {
        signal: controller.signal,
      })
        .then((res) => (res.ok ? res.json() : null))
        .then((data) => {
          if (isMounted && data?.success) {
            setLanyardData(data.data);
          }
        })
        .catch(() => {});
    };

    fetchLanyard();
    const pollInterval = setInterval(fetchLanyard, 5000);

    const connectWebSocket = () => {
      ws = new WebSocket('wss://api.lanyard.rest/socket');

      ws.onmessage = (event) => {
        try {
          const data = JSON.parse(event.data);
          if (data.op === 1) {
            ws?.send(
              JSON.stringify({
                op: 2,
                d: { subscribe_to_id: LANYARD_USER_ID },
              })
            );

            clearInterval(heartbeatInterval);
            heartbeatInterval = setInterval(() => {
              if (ws && ws.readyState === WebSocket.OPEN) {
                ws.send(JSON.stringify({ op: 3 }));
              }
            }, data.d.heartbeat_interval || 30000);
          } else if (data.op === 0) {
            wsConnected = true;
            if (isMounted) {
              setLanyardData(data.d);
            }
          }
        } catch {}
      };

      ws.onclose = () => {
        wsConnected = false;
        clearInterval(heartbeatInterval);
        if (isMounted) {
          reconnectTimeout = setTimeout(connectWebSocket, 5000);
        }
      };
    };

    connectWebSocket();

    return () => {
      isMounted = false;
      controller.abort();
      clearInterval(heartbeatInterval);
      clearInterval(pollInterval);
      clearTimeout(reconnectTimeout);
      if (ws) ws.close();
    };
  }, []);

  const createParticles = useCallback<EmitParticlesFn>(
    (x, y, count, color, size, isSparkle) => {
      emitParticlesRef.current(x, y, count, color, size, isSparkle);
    },
    []
  );

  // Reuse cached Audio elements instead of recreating/re-fetching on every click/hover
  const playSound = useCallback((type: keyof typeof SOUND_SOURCES) => {
    if (!hasInteractedRef.current) return;
    try {
      let audio = audioPoolRef.current[type];
      if (!audio) {
        audio = new Audio(SOUND_SOURCES[type]);
        audio.preload = 'auto';
        audio.volume = type === 'hover' ? 0.03 : 0.2;
        audioPoolRef.current[type] = audio;
      }
      audio.currentTime = 0;
      audio.play().catch(() => {});
    } catch {}
  }, []);

  const addSecret = useCallback((id: string) => {
    setFoundSecrets((prev) => (prev.includes(id) ? prev : [...prev, id]));
  }, []);

  // Sparkle trail on fine pointers only (skips touch scrolling overhead)
  useEffect(() => {
    if (performanceMode) return;
    const isCoarse = window.matchMedia('(hover: none) and (pointer: coarse)').matches;
    if (isCoarse) return;

    const handleMouseMove = (e: MouseEvent) => {
      if (Math.random() > 0.8) {
        const color = isUltrakillRef.current
          ? '#ef4444'
          : Math.random() > 0.6
          ? '#ffffff'
          : '#ffb7c5';
        emitParticlesRef.current(e.clientX, e.clientY, 1, color, 1.2, true);
      }
    };
    window.addEventListener('mousemove', handleMouseMove, { passive: true });
    return () => window.removeEventListener('mousemove', handleMouseMove);
  }, [performanceMode]);

  // Single persistent keydown listener for Konami code
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      hasInteractedRef.current = true;
      const key = e.key.toLowerCase();
      const progress = konamiProgressRef.current;
      const expectedKey = KONAMI_CODE[progress.length];

      if (key === expectedKey) {
        progress.push(key);
        if (progress.length === KONAMI_CODE.length) {
          addSecret('konami');
          setIsUltrakillMode(true);
          konamiProgressRef.current = [];
          emitParticlesRef.current(
            window.innerWidth / 2,
            window.innerHeight / 2,
            120,
            '#ef4444',
            10
          );
        }
      } else {
        konamiProgressRef.current = key === KONAMI_CODE[0] ? [key] : [];
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [addSecret]);

  const handleGlobalClick = useCallback(
    (e: React.MouseEvent) => {
      hasInteractedRef.current = true;
      playSound('click');
      const color = isUltrakillRef.current
        ? '#ef4444'
        : Math.random() > 0.4
        ? '#ffffff'
        : '#ffb7c5';
      createParticles(e.clientX, e.clientY, 12, color);
    },
    [playSound, createParticles]
  );

  const handleHeaderClick = useCallback(
    (e: React.MouseEvent) => {
      e.stopPropagation();
      hasInteractedRef.current = true;
      setHeaderClicks((prev) => {
        const nextClicks = prev + 1;
        if (nextClicks === 10) {
          playSound('xp');
          addSecret('xp_egg');
          createParticles(e.clientX, e.clientY, 80, '#4ade80', 8);
        } else {
          playSound('click');
          createParticles(
            e.clientX,
            e.clientY,
            10,
            isUltrakillRef.current ? '#ef4444' : '#ffb7c5'
          );
        }
        return nextClicks;
      });
    },
    [playSound, addSecret, createParticles]
  );

  useEffect(() => {
    const unsub = onSnapshot(
      doc(db, 'status', 'lastTrack'),
      (snap) => {
        if (snap.exists()) {
          const data = snap.data();
          lastSavedTrackRef.current = data.name || '';
          setCachedTrack({
            name: data.name,
            artist: data.artist,
            album: data.album,
            image: data.image,
            nowPlaying: false,
            url: data.url,
          });
        }
      },
      () => {}
    );
    return () => unsub();
  }, []);

  const isSpotifyActive = Boolean(lanyardData?.spotify);

  useEffect(() => {
    if (isSpotifyActive) return;

    const apiKey = import.meta.env.VITE_LASTFM_API_KEY;
    const username = import.meta.env.VITE_LASTFM_USERNAME;
    if (!apiKey || !username) return;

    const controller = new AbortController();

    const fetchLastFm = async () => {
      if (document.hidden) return;
      try {
        const res = await fetch(
          `https://ws.audioscrobbler.com/2.0/?method=user.getrecenttracks&user=${encodeURIComponent(username)}&api_key=${encodeURIComponent(apiKey)}&format=json&limit=1`,
          { signal: controller.signal }
        );
        if (!res.ok) return;
        const data = await res.json();
        const recent = Array.isArray(data?.recenttracks?.track)
          ? data.recenttracks.track[0]
          : data?.recenttracks?.track;
        if (recent?.name) {
          const images = Array.isArray(recent.image) ? recent.image : [];
          const imageUrl = images[images.length - 1]?.['#text'] || '';
          setLastFmTrack({
            name: recent.name,
            artist: recent.artist?.['#text'] || '',
            album: recent.album?.['#text'] || '',
            image: imageUrl,
            nowPlaying: false,
            url: recent.url || '',
          });
        }
      } catch {
        // Silently fall back to cached Firestore track when Last.fm is unreachable
      }
    };

    fetchLastFm();
    const interval = setInterval(fetchLastFm, 60000);

    return () => {
      controller.abort();
      clearInterval(interval);
    };
  }, [isSpotifyActive]);

  useEffect(() => {
    if (lanyardData?.spotify) {
      const newTrack: Track = {
        name: lanyardData.spotify.song,
        artist: lanyardData.spotify.artist,
        album: lanyardData.spotify.album,
        image: lanyardData.spotify.album_art_url || '',
        nowPlaying: true,
        url: `https://open.spotify.com/track/${lanyardData.spotify.track_id}`,
      };
      setTrack(newTrack);

      try {
        if (lastSavedTrackRef.current !== newTrack.name) {
          lastSavedTrackRef.current = newTrack.name;
          const docRef = doc(db, 'status', 'lastTrack');
          setDoc(docRef, {
            ...newTrack,
            nowPlaying: false,
            updatedAt: serverTimestamp(),
          }).catch(() => {});
        }
      } catch {}
    } else if (lastFmTrack) {
      setTrack({
        ...lastFmTrack,
        image: lastFmTrack.image || cachedTrack?.image || '',
      });
    } else {
      setTrack(cachedTrack);
    }
  }, [lanyardData?.spotify, lastFmTrack, cachedTrack]);

  const links = useMemo(
    () => [
      { label: 'GitHub', icon: Github, href: 'https://github.com/KitsuyaDev' },
      { label: 'Twitch', icon: Monitor, href: 'https://twitch.tv/kitsuyatv' },
      {
        label: 'BlueSky',
        icon: Cloud,
        href: 'https://bsky.app/profile/kitsuya.space',
      },
      {
        label: 'Email',
        icon: Mail,
        onClick: (e: React.MouseEvent) => {
          e.preventDefault();
          playSound('click');
          setShowEmailPopup(true);
        },
      },
    ],
    [playSound]
  );

  const handleProfileClick = useCallback(
    (e: React.MouseEvent) => {
      addSecret('profile');
      playSound('glitch');
      createParticles(e.clientX, e.clientY, 25, '#ffffff', 6, true);
    },
    [addSecret, playSound, createParticles]
  );

  const spotifyTimestamps = lanyardData?.spotify?.timestamps;

  return (
    <div
      id="root-container"
      onMouseDown={handleGlobalClick}
      className={`min-h-screen py-8 px-4 md:px-8 transition-colors duration-700 font-retro ${isUltrakillMode ? 'ultrakill-theme text-red-500' : 'text-white'}`}
    >
      <ParticleCanvas
        emitRef={emitParticlesRef}
        performanceMode={performanceMode}
      />

      <motion.div
        className="max-w-6xl mx-auto space-y-6"
        variants={containerVariants}
        initial="hidden"
        animate="visible"
      >
        {/* Header Hero */}
        <RetroPanel isUltrakill={isUltrakillMode} className="p-0 mb-6">
          <div
            className={`px-3 py-2 border-b-[4px] flex items-center justify-between ${isUltrakillMode ? 'bg-red-900/30 border-red-950' : 'bg-black/50 border-black'}`}
          >
            <h3 className="font-mono text-[10px] opacity-70 uppercase tracking-widest flex items-center gap-2 font-bold text-shadow-hard">
              {isUltrakillMode ? (
                <ShieldAlert size={12} className="text-red-500" />
              ) : (
                <Coffee size={12} className="text-sakura-400" />
              )}
              {isUltrakillMode ? 'ULTRAKILL_SESSION.v1' : 'user_identity.init()'}
            </h3>
            <Layout size={12} className="text-white/40" />
          </div>

          <div className="px-6 py-5 md:px-8 md:py-6 relative overflow-hidden flex flex-col items-center sm:items-start text-center sm:text-left gap-5">
            <div className="flex flex-col sm:flex-row items-center gap-5 md:gap-6 relative z-10 w-full">
              <div
                className={`relative w-24 h-24 md:w-28 md:h-28 transition-all duration-300 hover:scale-105 hover:-translate-y-2 hover:rotate-3 cursor-crosshair shrink-0 rounded-full border-[4px] overflow-hidden ${isUltrakillMode ? 'border-red-500 shadow-[0_0_25px_rgba(239,68,68,0.6)]' : 'border-sakura-400 shadow-[0_0_25px_rgba(255,183,197,0.8)]'}`}
                onMouseEnter={() => playSound('hover')}
              >
                <img
                  src="https://cdn.modrinth.com/data/1pGHhzz2/ffc308a879d380f938987cd4e14f6d9b4e54b677_96.webp"
                  decoding="async"
                  className={`w-full h-full object-cover transition-all duration-1000 ${isUltrakillMode ? 'hue-rotate-[320deg] saturate-150' : ''}`}
                  alt="Profile Avatar"
                />
              </div>

              <div
                onClick={handleHeaderClick}
                className="cursor-pointer select-none flex-1 w-full"
              >
                <div className="flex flex-col gap-2 items-center sm:items-start">
                  <h1
                    className={`font-pixel text-shadow-hard text-2xl sm:text-3xl md:text-5xl leading-tight tracking-tight flex items-center justify-center sm:justify-start gap-4 ${isUltrakillMode ? 'text-red-500' : 'text-white'}`}
                  >
                    {isUltrakillMode ? 'ULTRA_KIT' : 'KITSUYA.DEV'}
                    {(headerClicks >= 10 || isUltrakillMode) && (
                      <Trophy
                        size={32}
                        fill="#eab308"
                        className="text-yellow-400 animate-bounce drop-shadow-[4px_4px_0px_rgba(0,0,0,1)]"
                      />
                    )}
                  </h1>

                  <div className="flex items-center justify-center sm:justify-start gap-3 mt-1">
                    <span className="relative flex items-center justify-center border-[3px] border-black shadow-[2px_2px_0px_rgba(0,0,0,0.8)] p-1 bg-black/40">
                      <span
                        className={`w-2 h-2 ${track?.nowPlaying ? 'bg-[#55ff55]' : isUltrakillMode ? 'bg-[#ff5555]' : 'bg-[#ffb7c5]'}`}
                      />
                      {!performanceMode && (
                        <span
                          className={`absolute w-full h-full animate-ping opacity-50 ${track?.nowPlaying ? 'bg-[#55ff55]' : isUltrakillMode ? 'bg-[#ff5555]' : 'bg-[#ffb7c5]'}`}
                        />
                      )}
                    </span>
                    <p
                      className={`font-pixel text-shadow-hard text-[10px] md:text-xs uppercase tracking-widest ${isUltrakillMode ? 'text-red-400' : 'text-sakura-200'}`}
                    >
                      {isUltrakillMode ? '~ blood_is_fuel' : '~ root@kitsuya'}
                    </p>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </RetroPanel>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* Main Content Area */}
          <div className="lg:col-span-3 space-y-6 flex flex-col order-2 lg:order-1">
            <RetroPanel
              isUltrakill={isUltrakillMode}
              title={isUltrakillMode ? 'SUBJECT_DATA' : 'Profile'}
              icon={<User size={14} />}
              hoverable
              onClick={handleProfileClick}
            >
              <div className="p-5 flex flex-col gap-3">
                {PROFILE_ITEMS.map((item) => (
                  <div
                    key={item.label}
                    className="flex justify-between items-center py-2 px-3 border-[3px] border-t-[#333] border-l-[#333] border-b-[#000] border-r-[#000] bg-[#1a1a1a]"
                  >
                    <span className="font-mono text-[10px] text-white/60 uppercase tracking-widest text-shadow-hard">
                      {item.label}
                    </span>
                    <span
                      className={`text-[17px] tracking-tight font-bold text-shadow-hard ${isUltrakillMode ? 'text-red-400' : 'text-white/90'}`}
                    >
                      {item.value}
                    </span>
                  </div>
                ))}
              </div>
            </RetroPanel>

            <RetroPanel
              isUltrakill={isUltrakillMode}
              title={track?.nowPlaying ? 'Now Playing' : 'Last Track'}
              icon={
                track?.nowPlaying ? <Radio size={14} /> : <History size={14} />
              }
              className="p-1"
            >
              <div className="p-3">
                {track ? (
                  <a
                    href={track.url}
                    target="_blank"
                    rel="noreferrer"
                    className={`relative overflow-hidden group/track flex flex-col transition-all duration-200 border-[3px] shadow-[4px_4px_0px_rgba(0,0,0,0.8)] active:translate-x-[2px] active:translate-y-[2px] active:shadow-none hover:-translate-y-[2px] hover:-translate-x-[2px] hover:shadow-[6px_6px_0px_rgba(0,0,0,1)] ${isUltrakillMode ? 'bg-[#330000] border-t-red-900 border-l-red-900 border-b-black border-r-black text-red-200 hover:bg-[#440000]' : 'bg-[#333] border-t-[#555] border-l-[#555] border-b-[#111] border-r-[#111] text-white/90 hover:bg-[#444]'}`}
                  >
                    <div className="pt-1.5 pb-1.5 px-3 flex items-center gap-3 w-full">
                      <div className="w-12 h-12 md:w-14 md:h-14 overflow-hidden shrink-0 relative shadow-[2px_2px_0px_rgba(0,0,0,0.5)] border-2 border-black/50">
                        <img
                          src={track.image || ''}
                          decoding="async"
                          loading="lazy"
                          className={`w-full h-full object-cover hover:scale-110 transition-transform duration-500 bg-[#222] ${isUltrakillMode ? 'sepia hue-rotate-[320deg]' : ''}`}
                          alt="Art"
                        />
                        {track.nowPlaying && (
                          <div className="absolute inset-0 border-2 border-[#ffb7c5]/50 animate-pulse pointer-events-none" />
                        )}
                      </div>
                      <div className="min-w-0 flex-1 flex flex-col justify-center py-0.5">
                        <p
                          className={`text-sm md:text-base font-semibold tracking-wide text-shadow-hard leading-tight break-words ${isUltrakillMode ? 'text-red-400' : 'text-white'}`}
                        >
                          {track.name}
                        </p>
                        <p className="font-mono text-[9px] md:text-[10px] text-white/60 line-clamp-2 uppercase mt-0.5 text-shadow-hard">
                          {track.artist}
                        </p>
                      </div>
                    </div>

                    {spotifyTimestamps && (
                      <SpotifyProgressBar
                        start={spotifyTimestamps.start}
                        end={spotifyTimestamps.end}
                        isUltrakill={isUltrakillMode}
                      />
                    )}
                  </a>
                ) : (
                  <div className="text-center py-4 text-xs font-mono opacity-40 uppercase tracking-widest text-shadow-hard">
                    No Signal
                  </div>
                )}
              </div>
            </RetroPanel>

            <RetroPanel isUltrakill={isUltrakillMode} className="p-1">
              <div className="p-3">
                <a
                  href="https://ko-fi.com/kitsuyadev"
                  target="_blank"
                  rel="noreferrer"
                  className={`group/kofi py-4 px-4 flex items-center justify-center gap-3 transition-all duration-200 border-[3px] shadow-[4px_4px_0px_rgba(0,0,0,0.8)] active:translate-x-[2px] active:translate-y-[2px] active:shadow-none hover:-translate-y-[2px] hover:-translate-x-[2px] hover:shadow-[6px_6px_0px_rgba(0,0,0,1)] ${isUltrakillMode ? 'bg-[#330000] border-t-red-900 border-l-red-900 border-b-black border-r-black text-red-200 hover:bg-[#440000]' : 'bg-[#333] border-t-[#555] border-l-[#555] border-b-[#111] border-r-[#111] text-white/90 hover:bg-[#444]'}`}
                >
                  <Coffee
                    size={24}
                    className={`group-hover/kofi:rotate-12 transition-transform drop-shadow-[2px_2px_0px_rgba(0,0,0,1)] ${isUltrakillMode ? 'text-red-500' : 'text-sakura-400'}`}
                    strokeWidth={2.5}
                  />
                  <span
                    className={`font-pixel text-shadow-hard shadow-[rgba(0,0,0,1)] text-sm ${isUltrakillMode ? 'text-red-500' : 'text-sakura-300'}`}
                  >
                    Support on Ko-fi
                  </span>
                </a>
              </div>
            </RetroPanel>

            <RetroPanel
              isUltrakill={isUltrakillMode}
              title={
                isUltrakillMode ? 'MEMORY_FRAGMENT_LOG' : 'Discovery Log'
              }
              icon={<Flame size={14} />}
            >
              <div className="space-y-3 p-5">
                {SECRETS.map((s) => {
                  const unlocked = foundSecrets.includes(s);
                  return (
                    <div key={s} className="flex items-center gap-4">
                      <div
                        className={`w-3 h-3 border border-black shadow-[2px_2px_0_rgba(0,0,0,0.8)] ${unlocked ? 'bg-[#55ff55]' : 'bg-[#555]'}`}
                      />
                      <span
                        className={`font-mono text-[10px] uppercase tracking-widest text-shadow-hard ${unlocked ? (isUltrakillMode ? 'text-red-400 font-bold' : 'text-white font-bold') : 'text-white/40'}`}
                      >
                        {unlocked ? s.replace('_', ' ') : '??????'}
                      </span>
                    </div>
                  );
                })}
              </div>
            </RetroPanel>
          </div>

          <div className="lg:col-span-6 space-y-6 flex flex-col order-1 lg:order-2">
            <RetroPanel
              isUltrakill={isUltrakillMode}
              title={isUltrakillMode ? 'MANIFEST_LOG.txt' : 'About_Me.txt'}
              icon={
                isUltrakillMode ? (
                  <Terminal size={14} className="text-red-500" />
                ) : (
                  <Sparkles size={14} className="text-sakura-400" />
                )
              }
              rightIcon={<Activity size={14} className="text-white/20" />}
            >
              <div
                className={`p-8 md:p-10 flex flex-col gap-6 text-xl leading-relaxed text-white/90 max-h-[440px] md:max-h-[460px] overflow-y-auto pr-6 md:pr-8 [&::-webkit-scrollbar]:w-2 [&::-webkit-scrollbar-track]:bg-black/40 [&::-webkit-scrollbar-thumb]:border [&::-webkit-scrollbar-thumb]:border-black ${isUltrakillMode ? '[&::-webkit-scrollbar-thumb]:bg-red-500/50 hover:[&::-webkit-scrollbar-thumb]:bg-red-500/80' : '[&::-webkit-scrollbar-thumb]:bg-sakura-400/40 hover:[&::-webkit-scrollbar-thumb]:bg-sakura-400/70'}`}
              >
                <p
                  className={`font-pixel text-shadow-hard text-xl md:text-2xl ${isUltrakillMode ? 'text-red-500 font-bold' : 'text-sakura-200'} tracking-tighter leading-normal`}
                >
                  Hihi :3 I'm Kit!
                </p>
                <p>
                  I've been working in Minecraft development for around{' '}
                  <span
                    className={`${isUltrakillMode ? 'text-red-400' : 'text-sakura-300'} font-bold border-b-4 border-sakura-400/30`}
                  >
                    7–8 years
                  </span>{' '}
                  now, with most of my experience focused on performance,
                  infrastructure, and backend systems. I primarily work with
                  Fabric and NeoForge, although I'm always happy to explore new
                  technologies and approaches.
                </p>
                <p>
                  A lot of my work revolves around figuring out why things
                  break, tracking down performance bottlenecks, investigating
                  TPS issues, digging through crash logs, and generally making
                  systems work better than they did before. I tend to get a
                  little obsessive about understanding{' '}
                  <em
                    className={`italic ${isUltrakillMode ? 'text-red-400' : 'text-sakura-200'}`}
                  >
                    why
                  </em>{' '}
                  something isn't working rather than just finding a quick fix.
                </p>
                <p>
                  Over the years, I've worked on a variety of projects I'm
                  genuinely proud of, including some larger-scale projects and
                  network infrastructure. Unfortunately, quite a few are covered
                  by NDA, so there's only so much I can share publicly.
                  Alongside development, I also create modpacks, work on server
                  infrastructure, and help optimise larger Minecraft networks.
                </p>
                <p>
                  I'm always tinkering with something, whether that's building
                  new tools, improving existing systems, or finding increasingly
                  ridiculous ways to squeeze a little more performance out of
                  Minecraft.
                </p>
              </div>
            </RetroPanel>

            <RetroPanel
              isUltrakill={isUltrakillMode}
              title={
                isUltrakillMode
                  ? 'OPTIMIZED_INFRASTRUCTURE'
                  : 'Recommended Host'
              }
              icon={
                <Star
                  size={14}
                  className={
                    isUltrakillMode ? 'text-red-500' : 'text-sakura-400'
                  }
                />
              }
              rightIcon={<ShieldCheck size={16} className="text-white/30" />}
            >
              <div className="p-6 flex flex-col md:flex-row gap-5 items-center md:items-start">
                <div className="flex flex-col items-center shrink-0 gap-2 md:w-24">
                  <div
                    className={`w-20 h-20 md:w-24 md:h-24 overflow-hidden shrink-0 ${isUltrakillMode ? 'shadow-[4px_4px_0px_rgba(239,68,68,0.5)]' : 'shadow-[4px_4px_0px_rgba(0,0,0,0.8)]'}`}
                  >
                    <img
                      src="https://avatars.githubusercontent.com/u/132858781?s=200&v=4"
                      decoding="async"
                      loading="lazy"
                      className={`w-full h-full object-cover ${isUltrakillMode ? 'grayscale saturate-200' : ''}`}
                      alt="Pyro"
                    />
                  </div>
                  {isDesktop && (
                    <Suspense
                      fallback={
                        <div className="w-[112px] h-[142px] -mx-2" />
                      }
                    >
                      <LazyMinecraftSkinViewer
                        username="Kitzuya"
                        isUltrakill={isUltrakillMode}
                        className="w-[112px] h-[142px] -mx-2"
                      />
                    </Suspense>
                  )}
                </div>
                <div className="flex-1 text-center md:text-left flex flex-col items-center md:items-start gap-3">
                  <div>
                    <h3
                      className={`font-pixel text-shadow-hard text-xl mb-2 leading-normal ${isUltrakillMode ? 'text-red-500' : 'text-white'}`}
                    >
                      Pyro
                    </h3>
                    <p
                      className={`text-base ${isUltrakillMode ? 'text-red-200/80' : 'text-white/80'}`}
                    >
                      High end game servers with super fast connections.
                      Powerful AMD Ryzen processors.
                    </p>
                  </div>

                  <div
                    className={`mt-1 p-4 border-[3px] flex gap-3 text-left shadow-[4px_4px_0px_rgba(0,0,0,0.5)] ${isUltrakillMode ? 'bg-[#2a0000] border-t-red-900 border-l-red-900 border-b-black border-r-black text-red-100/80' : 'bg-[#1a1518] border-t-white/10 border-l-white/10 border-b-black/80 border-r-black/80 text-white/80'}`}
                  >
                    <Info size={20} className="shrink-0 mt-0.5 opacity-80" />
                    <p className="text-sm leading-relaxed text-shadow-hard">
                      <span
                        className={`font-bold ${isUltrakillMode ? 'text-red-400' : 'text-[#ffb7c5]'}`}
                      >
                        Disclaimer:
                      </span>{' '}
                      Kit is not partnered with Pyro, but the link below does
                      support them. It's the only server host i use for my
                      projects because of their outstanding quality and price.
                    </p>
                  </div>

                  <a
                    href="https://pyro.host?ref=CB5HO6LF"
                    target="_blank"
                    rel="noreferrer"
                    className={`mt-2 w-fit py-2.5 px-5 flex items-center justify-center gap-3 transition-all duration-200 border-[3px] shadow-[4px_4px_0px_rgba(0,0,0,0.8)] active:translate-x-[2px] active:translate-y-[2px] active:shadow-none hover:-translate-y-[2px] hover:-translate-x-[2px] hover:shadow-[6px_6px_0px_rgba(0,0,0,1)] ${isUltrakillMode ? 'bg-[#330000] border-t-red-900 border-l-red-900 border-b-black border-r-black text-red-200 hover:bg-[#440000]' : 'bg-[#333] border-t-[#555] border-l-[#555] border-b-[#111] border-r-[#111] text-white/90 hover:bg-[#444]'}`}
                  >
                    <span className="font-pixel text-[10px] md:text-xs">
                      {isUltrakillMode ? 'SECURE_LINK' : 'Visit Pyro'}
                    </span>
                    <ExternalLink
                      size={16}
                      strokeWidth={3}
                      className="opacity-40 group-hover:opacity-100 transition-opacity drop-shadow-[2px_2px_0px_rgba(0,0,0,1)]"
                    />
                  </a>
                </div>
              </div>
            </RetroPanel>
          </div>

          {/* Sidebar */}
          <div className="lg:col-span-3 space-y-6 flex flex-col order-3 lg:order-3">
            <RetroPanel
              isUltrakill={isUltrakillMode}
              title={isUltrakillMode ? 'ACCESS_NODES' : 'Links'}
              icon={<LinkIcon size={14} />}
              className="p-1"
            >
              <nav className="p-3 space-y-3">
                {links.map((link) => {
                  const isButton = 'onClick' in link;
                  const Component = (isButton ? 'button' : 'a') as any;
                  const extraProps = isButton
                    ? { onClick: (link as any).onClick }
                    : {
                        href: (link as any).href,
                        target: '_blank',
                        rel: 'noreferrer',
                      };

                  return (
                    <Component
                      key={link.label}
                      {...extraProps}
                      className={`w-full group/link py-3 px-4 flex items-center justify-between transition-all duration-200 border-[3px] shadow-[4px_4px_0px_rgba(0,0,0,0.8)] active:translate-x-[2px] active:translate-y-[2px] active:shadow-none hover:-translate-y-[2px] hover:-translate-x-[2px] hover:shadow-[6px_6px_0px_rgba(0,0,0,1)] text-left cursor-pointer ${isUltrakillMode ? 'bg-[#330000] border-t-red-900 border-l-red-900 border-b-black border-r-black text-red-200 hover:bg-[#440000]' : 'bg-[#333] border-t-[#555] border-l-[#555] border-b-[#111] border-r-[#111] text-white/90 hover:bg-[#444]'}`}
                    >
                      <div className="flex items-center gap-4 text-lg text-shadow-hard">
                        <link.icon
                          size={20}
                          className={`${isUltrakillMode ? 'text-red-500' : 'text-sakura-400'} drop-shadow-[2px_2px_0px_rgba(0,0,0,1)]`}
                          strokeWidth={2.5}
                        />
                        <span className="font-pixel text-[10px] mt-1">
                          {link.label}
                        </span>
                      </div>
                      <ExternalLink
                        size={16}
                        strokeWidth={3}
                        className="opacity-40 group-hover/link:opacity-100 transition-opacity drop-shadow-[2px_2px_0px_rgba(0,0,0,1)]"
                      />
                    </Component>
                  );
                })}
              </nav>
            </RetroPanel>

            <RetroPanel
              isUltrakill={isUltrakillMode}
              title={isUltrakillMode ? 'ACTIVE_DIRECTIVES' : 'Projects.md'}
              icon={
                isUltrakillMode ? (
                  <Terminal size={14} className="text-red-500" />
                ) : (
                  <Layout size={14} className="text-sakura-400" />
                )
              }
              className="p-1"
            >
              <div className="p-3 space-y-3">
                {PROJECTS.map((proj) => (
                  <a
                    key={proj.href}
                    href={proj.href}
                    target="_blank"
                    rel="noreferrer"
                    className={`group/project py-3 px-4 flex flex-col justify-center transition-all duration-200 border-[3px] shadow-[4px_4px_0px_rgba(0,0,0,0.8)] active:translate-x-[2px] active:translate-y-[2px] active:shadow-none hover:-translate-y-[2px] hover:-translate-x-[2px] hover:shadow-[6px_6px_0px_rgba(0,0,0,1)] ${isUltrakillMode ? 'bg-[#330000] border-t-red-900 border-l-red-900 border-b-black border-r-black text-red-200 hover:bg-[#440000]' : 'bg-[#333] border-t-[#555] border-l-[#555] border-b-[#111] border-r-[#111] text-white/90 hover:bg-[#444]'}`}
                  >
                    <div className="flex justify-between items-center w-full">
                      <span
                        className={`font-pixel text-[10px] mt-1 text-shadow-hard ${isUltrakillMode ? 'text-red-500' : 'text-sakura-300'}`}
                      >
                        {proj.label}
                      </span>
                      <ExternalLink
                        size={16}
                        strokeWidth={3}
                        className="opacity-40 group-hover/project:opacity-100 transition-opacity drop-shadow-[2px_2px_0px_rgba(0,0,0,1)]"
                      />
                    </div>
                    <span
                      className={`font-mono text-[10px] uppercase tracking-widest mt-2 ${isUltrakillMode ? 'text-red-400/70' : 'text-white/50'}`}
                    >
                      {proj.desc}
                    </span>
                  </a>
                ))}
              </div>
            </RetroPanel>
          </div>
        </div>

        <motion.footer variants={itemVariants} className="py-12 text-center">
          <p className="font-mono text-xs text-white/40 uppercase tracking-[0.4em] font-bold text-shadow-hard">
            ~ 2026 - the end of time ~
          </p>
        </motion.footer>
      </motion.div>

      {/* OVERLAYS */}
      {isUltrakillMode && (
        <button
          onClick={() => setIsUltrakillMode(false)}
          className="fixed top-6 right-6 z-[100] bg-black/70 border-4 border-white/20 border-b-black border-r-black px-6 py-3 border-red-500/50 bg-red-950/40 text-red-500 font-pixel text-shadow-hard text-[10px] tracking-widest uppercase hover:bg-red-900/60 flex items-center gap-3 animate-pulse shadow-[4px_4px_0_rgba(239,68,68,1)] transition-all"
        >
          <Power size={16} />
          <span>EXIT_PROTOCOL</span>
        </button>
      )}

      {/* SETTINGS */}
      <div className="fixed bottom-6 left-6 z-[1000] flex flex-col gap-4">
        <button
          onClick={() => {
            playSound('click');
            setShowSettings((prev) => !prev);
          }}
          className={`bg-black/70 border-[4px] border-t-white/30 border-l-white/30 border-b-black border-r-black p-4 transition-transform active:translate-x-1 active:translate-y-1 active:shadow-none shadow-[6px_6px_0px_rgba(0,0,0,0.8)] hover:bg-[#333] ${isUltrakillMode ? 'text-red-500 border-red-500/50 shadow-[6px_6px_0px_rgba(239,68,68,0.5)] bg-red-950/80' : 'text-white/80'}`}
          aria-label="Open Settings"
        >
          <Settings2
            size={24}
            className={`${showSettings ? 'rotate-90' : ''} transition-transform duration-500 drop-shadow-[2px_2px_0px_rgba(0,0,0,1)]`}
          />
        </button>
        {showSettings && (
          <div className="absolute bottom-20 left-0 bg-black/80 border-[4px] border-t-white/20 border-l-white/20 border-b-black border-r-black p-5 w-64 space-y-4 shadow-[8px_8px_0_rgba(0,0,0,0.8)]">
            <h4 className="font-mono text-[10px] text-white/60 font-bold uppercase mb-3 tracking-widest text-shadow-hard">
              Internal_Config
            </h4>
            <button
              onClick={() => setPerformanceMode((prev) => !prev)}
              className="w-full text-left p-3 border-[3px] border-[#333] hover:bg-white/10 flex justify-between items-center transition-colors active:translate-y-1 active:shadow-none shadow-[4px_4px_0px_rgba(0,0,0,1)]"
            >
              <span className="text-sm font-pixel text-shadow-hard text-[10px]">
                PerfFX
              </span>
              <span
                className={`font-mono text-xs font-bold text-shadow-hard ${performanceMode ? 'text-red-400' : 'text-green-400'}`}
              >
                {performanceMode ? '[OFF]' : '[ON]'}
              </span>
            </button>
            <div className="font-mono text-[9px] text-white/30 uppercase text-center mt-3 tracking-widest font-bold">
              Build: 2026.02.revC-Blocky
            </div>
          </div>
        )}
      </div>

      {/* EMAIL POPUP MODAL */}
      {showEmailPopup && (
        <div className="fixed inset-0 z-[2000] flex items-center justify-center p-4">
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={() => setShowEmailPopup(false)}
            className="absolute inset-0 bg-black/80 backdrop-blur-sm"
          />

          <motion.div
            initial={{ scale: 0.9, opacity: 0, y: 20 }}
            animate={{ scale: 1, opacity: 1, y: 0 }}
            className={`relative max-w-sm w-full overflow-hidden z-10 ${
              isUltrakillMode
                ? 'bg-[#150000] border-[4px] border-t-red-500/50 border-l-red-500/50 border-b-red-950 border-r-red-950 shadow-[8px_8px_0px_rgba(100,0,0,0.8)] text-red-200'
                : 'bg-[#0f0c13] border-[4px] border-t-white/20 border-l-white/20 border-b-black/80 border-r-black/80 shadow-[8px_8px_0px_rgba(0,0,0,0.8)] text-white'
            }`}
          >
            <div
              className={`p-4 border-b-[4px] flex items-center justify-between ${
                isUltrakillMode
                  ? 'bg-red-900/20 border-b-red-950/80'
                  : 'bg-black/40 border-b-black/80'
              }`}
            >
              <h3 className="font-mono text-[10px] opacity-80 uppercase tracking-widest flex items-center gap-2 font-bold text-shadow-hard">
                <Mail
                  size={14}
                  className={
                    isUltrakillMode ? 'text-red-500' : 'text-sakura-400'
                  }
                />
                {isUltrakillMode ? 'COMM_NODE_ESTABLISHED' : 'Contact Card'}
              </h3>
              <button
                onClick={() => {
                  playSound('click');
                  setShowEmailPopup(false);
                }}
                className={`p-1.5 border-2 hover:bg-white/10 active:translate-x-[1px] active:translate-y-[1px] ${
                  isUltrakillMode
                    ? 'border-red-500/30 text-red-400'
                    : 'border-white/10 text-white/70'
                }`}
                aria-label="Close"
              >
                <X size={14} strokeWidth={3} />
              </button>
            </div>

            <div className="p-6 space-y-6">
              <div className="space-y-2">
                <div
                  className={`font-mono text-[9px] uppercase tracking-widest ${isUltrakillMode ? 'text-red-400/70' : 'text-white/45'}`}
                >
                  {'Contact me here <3'}
                </div>

                <div
                  className={`relative p-4 border-[3px] font-mono text-center flex flex-col items-center justify-center gap-1 ${
                    isUltrakillMode
                      ? 'bg-[#220000] border-red-950/80 text-red-300'
                      : 'bg-black/60 border-black/80 text-sakura-200'
                  }`}
                >
                  <span className="font-pixel text-[11px] select-all break-all tracking-wider font-bold">
                    kit@kitsuya.space
                  </span>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2">
                <button
                  onClick={() => {
                    navigator.clipboard.writeText('kit@kitsuya.space');
                    setCopiedEmail(true);
                    playSound('xp');
                    setTimeout(() => setCopiedEmail(false), 2000);
                  }}
                  className={`py-3 px-4 flex items-center justify-center gap-2 transition-all duration-200 border-[3px] shadow-[4px_4px_0px_rgba(0,0,0,0.8)] active:translate-x-[2px] active:translate-y-[2px] active:shadow-none hover:-translate-y-[2px] hover:-translate-x-[2px] hover:shadow-[6px_6px_0px_rgba(0,0,0,1)] ${
                    isUltrakillMode
                      ? 'bg-red-900/30 border-t-red-500 border-l-red-500 border-b-black border-r-black text-red-200 hover:bg-red-900/50'
                      : 'bg-[#221a20] border-t-sakura-400/50 border-l-sakura-400/50 border-b-black border-r-black text-sakura-200 hover:bg-[#332630]'
                  }`}
                >
                  {copiedEmail ? (
                    <>
                      <Check
                        size={16}
                        strokeWidth={3}
                        className={
                          isUltrakillMode
                            ? 'text-red-500 animate-bounce'
                            : 'text-green-400 animate-bounce'
                        }
                      />
                      <span className="font-pixel text-[9px] mt-0.5">
                        COPIED
                      </span>
                    </>
                  ) : (
                    <>
                      <Copy size={16} strokeWidth={2.5} className="opacity-70" />
                      <span className="font-pixel text-[9px] mt-0.5">COPY</span>
                    </>
                  )}
                </button>

                <a
                  href="mailto:kit@kitsuya.space"
                  onClick={() => playSound('click')}
                  className={`py-3 px-4 flex items-center justify-center gap-2 transition-all duration-200 border-[3px] shadow-[4px_4px_0px_rgba(0,0,0,0.8)] active:translate-x-[2px] active:translate-y-[2px] active:shadow-none hover:-translate-y-[2px] hover:-translate-x-[2px] hover:shadow-[6px_6px_0px_rgba(0,0,0,1)] ${
                    isUltrakillMode
                      ? 'bg-red-900/30 border-t-red-500 border-l-red-500 border-b-black border-r-black text-red-200 hover:bg-red-900/50'
                      : 'bg-[#221a20] border-t-sakura-400/50 border-l-sakura-400/50 border-b-black border-r-black text-sakura-200 hover:bg-[#332630]'
                  }`}
                >
                  <ExternalLink
                    size={16}
                    strokeWidth={2.5}
                    className="opacity-70"
                  />
                  <span className="font-pixel text-[9px] mt-0.5">OPEN</span>
                </a>
              </div>
            </div>

            <div
              className={`p-2 border-t-[3px] text-center font-mono text-[8px] opacity-40 uppercase tracking-[0.2em] ${
                isUltrakillMode ? 'border-t-red-950/80' : 'border-t-black/80'
              }`}
            >
              End to End encrypted
            </div>
          </motion.div>
        </div>
      )}
    </div>
  );
};

export default App;
