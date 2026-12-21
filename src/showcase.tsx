// src/showcase.tsx
// Studio marketing showcase — recent, visually verified studio work.
// Data comes from the public /api/showcase endpoint's `videos` array.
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

// Editorial selection: newest strong pieces from the current production run.
const CURATED: { id: string; label: string }[] = [
  { id: 'b162ea8c-c5e0-487a-ba8f-55379b92e4ca', label: 'Builders Republic — French Tech market film' },
  { id: '80f1025f-934c-4100-bf80-a1940cd7b2be', label: 'Feedspot — Content discovery platform film' },
  { id: 'bd0c30dc-34cc-4479-867e-2190a519dc7d', label: 'Vrinsoft AU — Enterprise technology film' },
  { id: '5f8afad8-449c-4b81-8bad-c2ac320ea776', label: 'Digcy Design — Product design film' },
  { id: 'c7ddbf89-fd0e-4d58-b4e3-8294064c6b37', label: 'CodeGear Tech — Web development studio film' },
  { id: '69b85d40-f641-461e-a0e1-d90c06b66deb', label: 'Tracy Lindley — Voice actor micro-lesson' },
];

let cached: { videos: ShowcaseVideo[]; at: number } | null = null;
const TTL_MS = 5 * 60_000;

async function getShowcase(): Promise<ShowcaseVideo[]> {
  if (cached && Date.now() - cached.at < TTL_MS) return cached.videos;
  try {
    const ids = CURATED.map((item) => item.id).join(',');
    const res = await fetch(`${API_BASE}/api/showcase?ids=${encodeURIComponent(ids)}`, { cache: 'no-store' });
    const d = await res.json();
    const videos: ShowcaseVideo[] = Array.isArray(d?.videos) ? d.videos : [];
    cached = { videos, at: Date.now() };
    return videos;
  } catch {
    return [];
  }
}

function deliveryUuid(v: ShowcaseVideo): string {
  const m = v.delivery?.match(/\/delivery\/([0-9a-f-]+)/i);
  return m ? m[1].toLowerCase() : '';
}

function labelFor(v: ShowcaseVideo): string {
  const id = deliveryUuid(v);
  const hit = CURATED.find((x) => x.id === id);
  return hit ? hit.label : v.title;
}

function pickRecentWork(videos: ShowcaseVideo[], limit = 6): ShowcaseVideo[] {
  const seen = new Set<string>();
  const clean = videos.filter((v) => {
    if (!v?.url || !v?.title || !v?.delivery || typeof v.score !== 'number' || v.score < 8) return false;
    const id = deliveryUuid(v);
    if (!id || seen.has(id)) return false;
    seen.add(id);
    return true;
  });
  const byId = new Map(clean.map((v) => [deliveryUuid(v), v]));
  const chosen = CURATED.map((c) => byId.get(c.id)).filter((v): v is ShowcaseVideo => Boolean(v));
  if (chosen.length >= limit) return chosen.slice(0, limit);
  const chosenIds = new Set(chosen.map(deliveryUuid));
  const rest = clean.filter((v) => !chosenIds.has(deliveryUuid(v)));
  return [...chosen, ...rest].slice(0, limit);
}

function VideoCard({ video }: { video: ShowcaseVideo }) {
  const ref = useRef<HTMLVideoElement>(null);
  const [inView, setInView] = useState(false);
  const [ready, setReady] = useState(false);
  const [failed, setFailed] = useState(false);
  const [invalid, setInvalid] = useState(false);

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
    if (!el || failed || invalid) return;
    const reduce = typeof window !== 'undefined'
      && window.matchMedia
      && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (inView && !reduce) el.play().catch(() => undefined);
    else el.pause();
  }, [inView, failed, invalid]);

  if (invalid) return null;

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
      aria-label={`Watch ${labelFor(video)}`}
      sx={{
        position: 'relative',
        display: 'block',
        overflow: 'hidden',
        textDecoration: 'none',
        color: 'inherit',
        aspectRatio: portrait ? '4 / 5' : '16 / 9',
        borderRadius: '12px',
        bgcolor: 'background.paper',
        border: '1px solid',
        borderColor: 'divider',
        boxShadow: '0 8px 24px rgba(2,6,23,0.24)',
        transition: 'transform 0.24s ease, border-color 0.24s ease, box-shadow 0.24s ease',
        '&:hover': {
          transform: 'translateY(-3px)',
          borderColor: 'rgba(129,140,248,0.45)',
          boxShadow: '0 16px 36px rgba(2,6,23,0.36)',
        },
        '&:hover .showcase-video': { transform: 'scale(1.025)' },
        '&:hover .showcase-play': { opacity: 1, transform: 'translate(-50%, -50%) scale(1)' },
        '&:focus-visible': { outline: '2px solid #818cf8', outlineOffset: '3px' },
      }}
    >
      {failed ? (
        <Box
          sx={{
            width: '100%', height: '100%',
            background: 'radial-gradient(circle at 25% 20%, rgba(99,102,241,0.24), transparent 45%), linear-gradient(145deg,#0e1a2b,#0a1320)',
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
          onLoadedMetadata={(e) => {
            const d = e.currentTarget.duration;
            if (Number.isFinite(d) && d > 0 && d < 10) setInvalid(true);
          }}
          onLoadedData={() => setReady(true)}
          onError={() => setFailed(true)}
          style={{
            display: 'block',
            width: '100%',
            height: '100%',
            objectFit: 'cover',
            opacity: ready ? 1 : 0,
            transform: 'scale(1)',
            transition: 'opacity 0.45s ease, transform 0.4s ease',
            background: '#0e1a2b',
          }}
        />
      )}

      {!ready && !failed && (
        <Box
          sx={{
            position: 'absolute', inset: 0,
            background: 'linear-gradient(135deg, #0e1a2b 0%, #111f36 50%, #0e1a2b 100%)',
          }}
        />
      )}

      <Box
        className="showcase-play"
        sx={{
          position: 'absolute', top: '50%', left: '50%',
          width: 44, height: 44, borderRadius: '50%',
          display: 'flex', alignItems: 'center', justifyContent: 'center',
          bgcolor: 'rgba(7,17,29,0.6)',
          border: '1px solid rgba(255,255,255,0.24)',
          backdropFilter: 'blur(8px)',
          pointerEvents: 'none',
          opacity: 0,
          transform: 'translate(-50%, -50%) scale(0.92)',
          transition: 'opacity 0.2s ease, transform 0.2s ease',
        }}
      >
        <svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
          <path d="M8 5v14l11-7z" />
        </svg>
      </Box>

      <Box
        sx={{
          position: 'absolute', top: 10, left: 10,
          display: 'inline-flex', alignItems: 'center', gap: '6px',
          px: 1, py: 0.5, borderRadius: '999px',
          bgcolor: 'rgba(7,17,29,0.72)',
          border: '1px solid rgba(148,163,184,0.22)',
          backdropFilter: 'blur(10px)',
        }}
      >
        <Box sx={{ width: 6, height: 6, borderRadius: '50%', bgcolor: 'success.main' }} />
        <Typography variant="caption" sx={{ color: '#e2e8f0', fontWeight: 700, lineHeight: 1, letterSpacing: '0.01em' }}>
          {video.score}/10 Studio QA
        </Typography>
      </Box>

      <Box
        sx={{
          position: 'absolute', inset: 'auto 0 0 0',
          px: { xs: 1.75, sm: 2 }, pt: 5, pb: { xs: 1.5, sm: 1.75 },
          background: 'linear-gradient(180deg, rgba(7,17,29,0) 0%, rgba(7,17,29,0.7) 55%, rgba(7,17,29,0.94) 100%)',
        }}
      >
        <Typography
          variant="subtitle1"
          sx={{
            fontWeight: 700, color: 'text.primary', lineHeight: 1.35,
            display: '-webkit-box', WebkitLineClamp: 2, WebkitBoxOrient: 'vertical', overflow: 'hidden',
          }}
        >
          {labelFor(video)}
        </Typography>
        <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 2, mt: 0.75 }}>
          <Typography variant="caption" sx={{ color: 'rgba(226,232,240,0.7)', fontWeight: 600 }}>
            {categoryLabel}
          </Typography>
          <Typography variant="caption" sx={{ color: 'primary.light', fontWeight: 700, whiteSpace: 'nowrap' }}>
            Watch sample ↗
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
      setVideos(pickRecentWork(all, 6));
    });
    return () => { alive = false; };
  }, []);

  if (videos.length === 0) return null;

  return (
    <Box component="section" id="work" sx={{ pt: { xs: 5, md: 7 }, pb: { xs: 4, md: 5 } }}>
      <Box
        sx={{
          display: 'flex', justifyContent: 'space-between', alignItems: { xs: 'flex-start', md: 'flex-end' },
          flexDirection: { xs: 'column', md: 'row' }, gap: 2, mb: { xs: 3, md: 4 },
        }}
      >
        <Box>
          <Typography
            variant="overline"
            sx={{ color: 'primary.light', fontWeight: 700, letterSpacing: '0.14em' }}
          >
            Recent deliveries
          </Typography>
          <Typography variant="h2" component="h2" sx={{ mt: 0.25, mb: 1 }}>
            Recent Work
          </Typography>
          <Typography variant="body1" color="text.secondary" sx={{ maxWidth: 640 }}>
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
