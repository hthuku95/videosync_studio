// src/showcase.tsx
// Studio marketing showcase — recent high-QA, studio-produced videos.
// Data comes from the public /api/showcase endpoint's `videos` array.
// The storefront shows finished work only and never exposes internals.
import React, { useEffect, useRef, useState } from 'react';
import Box from '@mui/material/Box';
import Typography from '@mui/material/Typography';
import Button from '@mui/material/Button';
import { API_BASE } from './config';

interface ShowcaseVideo {
  kind?: string;
  url: string;
  title: string;
  gig_type?: string;
  orientation?: string;
  delivery?: string;
  score?: number;
  category?: 'landing_page' | 'education' | 'studio' | string;
  completed_at?: string;
}

let cached: { videos: ShowcaseVideo[]; at: number } | null = null;
const TTL_MS = 5 * 60_000;

async function getShowcase(): Promise<ShowcaseVideo[]> {
  if (cached && Date.now() - cached.at < TTL_MS) return cached.videos;
  try {
    const res = await fetch(`${API_BASE}/api/showcase`, { cache: 'no-store' });
    const d = await res.json();
    const videos: ShowcaseVideo[] = Array.isArray(d?.videos) ? d.videos : [];
    cached = { videos, at: Date.now() };
    return videos;
  } catch {
    return [];
  }
}

function pickRecentMix(videos: ShowcaseVideo[], limit = 6): ShowcaseVideo[] {
  const seen = new Set<string>();
  const clean = videos.filter((v) => {
    if (!v?.url || !v?.title || typeof v.score !== 'number' || v.score < 8) return false;
    const key = v.delivery || v.url;
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });
  const landing = clean.filter((v) => v.category === 'landing_page');
  const education = clean.filter((v) => v.category === 'education');
  const other = clean.filter((v) => v.category !== 'landing_page' && v.category !== 'education');
  const out: ShowcaseVideo[] = [];
  let i = 0;
  while (out.length < limit && (i < landing.length || i < education.length || i < other.length)) {
    if (i < landing.length) out.push(landing[i]);
    if (out.length >= limit) break;
    if (i < education.length) out.push(education[i]);
    if (out.length >= limit) break;
    if (i < other.length) out.push(other[i]);
    i += 1;
  }
  return out;
}

function VideoCard({ video }: { video: ShowcaseVideo }) {
  const ref = useRef<HTMLVideoElement>(null);
  const [inView, setInView] = useState(false);
  const [ready, setReady] = useState(false);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const obs = new IntersectionObserver(
      (entries) => setInView(entries[0]?.isIntersecting ?? false),
      { threshold: 0.25, rootMargin: '80px 0px' },
    );
    obs.observe(el);
    return () => obs.disconnect();
  }, []);

  useEffect(() => {
    const el = ref.current;
    if (!el || failed) return;
    const reduce = typeof window !== 'undefined'
      && window.matchMedia
      && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (inView && !reduce) el.play().catch(() => undefined);
    else el.pause();
  }, [inView, failed]);

  const portrait = video.orientation === 'portrait';
  const href = video.delivery ? `https://studio.videosync.ink${video.delivery}` : undefined;
  const categoryLabel = video.category === 'landing_page'
    ? 'Product & Landing Page'
    : video.category === 'education'
      ? 'Education'
      : 'Studio sample';

  return (
    <Box
      component="a"
      href={href}
      target="_blank"
      rel="noopener noreferrer"
      aria-label={`Watch ${video.title}`}
      sx={{
        position: 'relative',
        display: 'block',
        overflow: 'hidden',
        textDecoration: 'none',
        color: 'inherit',
        aspectRatio: portrait ? '4 / 5' : '16 / 9',
        borderRadius: '18px',
        bgcolor: '#0c1627',
        border: '1px solid rgba(148,163,184,0.16)',
        boxShadow: '0 10px 30px rgba(2,6,23,0.26)',
        transition: 'transform 0.28s cubic-bezier(.2,.7,.2,1), border-color 0.28s ease, box-shadow 0.28s ease',
        '&:hover': {
          transform: 'translateY(-5px)',
          borderColor: 'rgba(129,140,248,0.62)',
          boxShadow: '0 22px 48px rgba(2,6,23,0.48), 0 0 0 1px rgba(129,140,248,0.12)',
        },
        '&:hover .showcase-video': { transform: 'scale(1.035)' },
        '&:hover .showcase-play': { opacity: 1, transform: 'translate(-50%, -50%) scale(1)' },
        '&:focus-visible': { outline: '2px solid #818cf8', outlineOffset: '3px' },
      }}
    >
      {failed ? (
        <Box
          sx={{
            width: '100%', height: '100%',
            background: 'radial-gradient(circle at 25% 20%, rgba(99,102,241,.34), transparent 45%), linear-gradient(145deg,#111c31,#0a1220)',
          }}
        />
      ) : (
        <video
          ref={ref}
          className="showcase-video"
          src={video.url}
          muted
          loop
          playsInline
          preload="metadata"
          onLoadedData={() => setReady(true)}
          onError={() => setFailed(true)}
          style={{
            display: 'block',
            width: '100%',
            height: '100%',
            objectFit: 'cover',
            opacity: ready ? 1 : 0,
            transform: 'scale(1)',
            transition: 'opacity 0.6s ease, transform 0.45s cubic-bezier(.2,.7,.2,1)',
            background: '#0a1220',
          }}
        />
      )}

      {!ready && !failed && (
        <Box
          sx={{
            position: 'absolute', inset: 0,
            background: 'linear-gradient(110deg, rgba(15,23,42,.9) 20%, rgba(30,41,59,.75) 40%, rgba(15,23,42,.9) 60%)',
            backgroundSize: '220% 100%',
            animation: 'showcaseShimmer 1.8s linear infinite',
            '@keyframes showcaseShimmer': { '0%': { backgroundPosition: '120% 0' }, '100%': { backgroundPosition: '-120% 0' } },
          }}
        />
      )}

      <Box
        className="showcase-play"
        sx={{
          position: 'absolute', top: '50%', left: '50%',
          width: 50, height: 50, borderRadius: '50%',
          display: 'flex', alignItems: 'center', justifyContent: 'center',
          bgcolor: 'rgba(7,17,29,0.58)',
          border: '1px solid rgba(255,255,255,0.28)',
          backdropFilter: 'blur(8px)',
          pointerEvents: 'none',
          opacity: 0,
          transform: 'translate(-50%, -50%) scale(0.9)',
          transition: 'opacity 0.24s ease, transform 0.24s ease',
        }}
      >
        <svg width="18" height="18" viewBox="0 0 24 24" fill="white" aria-hidden="true">
          <path d="M8 5v14l11-7z" />
        </svg>
      </Box>

      <Box
        sx={{
          position: 'absolute', top: 12, left: 12,
          display: 'inline-flex', alignItems: 'center', gap: '6px',
          px: 1.1, py: 0.55, borderRadius: '999px',
          bgcolor: 'rgba(5,12,22,0.72)',
          border: '1px solid rgba(148,163,184,0.24)',
          backdropFilter: 'blur(10px)',
        }}
      >
        <Box sx={{ width: 6, height: 6, borderRadius: '50%', bgcolor: '#34d399', boxShadow: '0 0 10px rgba(52,211,153,0.7)' }} />
        <Typography component="span" sx={{ fontSize: '0.68rem', fontWeight: 700, color: '#e2e8f0', letterSpacing: '0.02em', lineHeight: 1 }}>
          {video.score}/10 Studio QA
        </Typography>
      </Box>

      <Box
        sx={{
          position: 'absolute', inset: 'auto 0 0 0',
          px: { xs: 1.6, sm: 2 }, pt: 5, pb: { xs: 1.5, sm: 1.8 },
          background: 'linear-gradient(180deg, rgba(4,9,17,0) 0%, rgba(4,9,17,0.72) 55%, rgba(4,9,17,0.94) 100%)',
        }}
      >
        <Typography
          sx={{
            fontWeight: 700, color: '#f8fafc', fontSize: '0.94rem', lineHeight: 1.38,
            display: '-webkit-box', WebkitLineClamp: 2, WebkitBoxOrient: 'vertical', overflow: 'hidden',
          }}
        >
          {video.title}
        </Typography>
        <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 2, mt: 0.8 }}>
          <Typography component="span" sx={{ fontSize: '0.7rem', fontWeight: 600, color: 'rgba(203,213,225,0.72)', letterSpacing: '0.02em' }}>
            {categoryLabel}
          </Typography>
          <Typography component="span" sx={{ fontSize: '0.7rem', fontWeight: 700, color: '#a5b4fc', whiteSpace: 'nowrap' }}>
            Watch full sample ↗
          </Typography>
        </Box>
      </Box>
    </Box>
  );
}

/** Recent-work wall — renders nothing if there are no passing studio samples. */
export function ShowcaseStrip() {
  const [videos, setVideos] = useState<ShowcaseVideo[]>([]);

  useEffect(() => {
    let alive = true;
    getShowcase().then((all) => {
      if (!alive) return;
      setVideos(pickRecentMix(all, 6));
    });
    return () => { alive = false; };
  }, []);

  if (videos.length === 0) return null;

  return (
    <Box component="section" sx={{ py: { xs: 7, md: 9 }, position: 'relative' }}>
      <Box
        sx={{
          display: 'flex', justifyContent: 'space-between', alignItems: 'flex-end',
          gap: 3, mb: { xs: 3, md: 4 }, flexWrap: 'wrap',
        }}
      >
        <Box>
          <Typography
            variant="overline"
            sx={{ color: 'primary.light', fontWeight: 700, letterSpacing: '0.16em', fontSize: '0.72rem' }}
          >
            Recent deliveries
          </Typography>
          <Typography variant="h2" component="h2" sx={{ mt: 0.4, mb: 1 }}>
            Recent Work
          </Typography>
          <Typography variant="body1" color="text.secondary" sx={{ maxWidth: 620 }}>
            A sample of recent videos produced end-to-end by our Studio team — brief, script, voiceover, animation, sound, and final render.
          </Typography>
        </Box>
        <Button variant="outlined" color="primary" href="#services" sx={{ whiteSpace: 'nowrap' }}>
          Explore services
        </Button>
      </Box>

      <Box
        sx={{
          display: 'grid',
          gap: { xs: 2, md: 2.5 },
          gridTemplateColumns: {
            xs: 'minmax(0, 1fr)',
            sm: 'repeat(2, minmax(0, 1fr))',
            md: 'repeat(3, minmax(0, 1fr))',
          },
        }}
      >
        {videos.map((v) => <VideoCard key={v.delivery || v.url} video={v} />)}
      </Box>
    </Box>
  );
}
