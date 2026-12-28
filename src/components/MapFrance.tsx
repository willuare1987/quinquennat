import React, { useEffect, useRef, useState } from 'react';
import { REGION_MAP, REGIONS_BASELINE } from '../data/franceBaseline';
import { MAP_VIEWBOX, REGION_GEOMETRIES } from '../data/franceMapGeo';
import type { MapLayer, RegionalActionId, RegionId, RegionState } from '../data/types';
import { REGIONAL_ACTIONS } from '../engine/actions';
import { useGameStore } from '../store/gameStore';
import {
  Check,
  Cpu,
  Factory,
  Flame,
  Handshake,
  HeartHandshake,
  Shield,
  TrendingUp,
  Users,
  X,
  Zap,
} from 'lucide-react';

const LAYERS: { id: MapLayer; label: string; icon: React.ReactNode }[] = [
  { id: 'tension', label: 'Tension', icon: <Flame className="w-3.5 h-3.5" /> },
  { id: 'unemployment', label: 'Chômage', icon: <Users className="w-3.5 h-3.5" /> },
  { id: 'growth', label: 'Croissance', icon: <TrendingUp className="w-3.5 h-3.5" /> },
  { id: 'services', label: 'Services', icon: <HeartHandshake className="w-3.5 h-3.5" /> },
  { id: 'tech', label: 'Tech', icon: <Cpu className="w-3.5 h-3.5" /> },
];

const LAYER_LEGEND: Record<MapLayer, { gradient: string; min: string; mid: string; max: string }> = {
  tension: {
    gradient: 'linear-gradient(90deg, rgb(203,217,242), rgb(232,168,56), rgb(200,35,72))',
    min: '0',
    mid: '46',
    max: '100',
  },
  unemployment: {
    gradient: 'linear-gradient(90deg, rgb(35,155,115), rgb(232,168,56), rgb(200,35,72))',
    min: '5%',
    mid: '11%',
    max: '19%',
  },
  growth: {
    gradient: 'linear-gradient(90deg, rgb(200,35,72), rgb(227,234,246), rgb(35,155,115))',
    min: '-1,5%',
    mid: '+0,5%',
    max: '+3%',
  },
  services: {
    gradient: 'linear-gradient(90deg, rgb(200,35,72), rgb(232,168,56), rgb(35,155,115))',
    min: '25',
    mid: '58',
    max: '90',
  },
  tech: {
    gradient: 'linear-gradient(90deg, rgb(220,230,245), rgb(96,142,216), rgb(29,86,200))',
    min: '20',
    mid: '55',
    max: '90',
  },
};

const ACTION_ICONS: Record<RegionalActionId, React.ReactNode> = {
  local_industry: <Factory className="w-3.5 h-3.5 text-[#9A6300]" />,
  local_services: <HeartHandshake className="w-3.5 h-3.5 text-[#0E7A53]" />,
  local_pilot: <Cpu className="w-3.5 h-3.5 text-[#0037B0]" />,
  local_negotiate: <Handshake className="w-3.5 h-3.5 text-[#9A6300]" />,
  local_order: <Shield className="w-3.5 h-3.5 text-[#BA0035]" />,
};

interface FloatingPopup {
  id: string;
  regionId: RegionId;
  text: string;
  color: string;
}

function fmtDec(value: number, digits = 1): string {
  return value.toFixed(digits).replace('.', ',');
}

function lerpColor(r1: number, g1: number, b1: number, r2: number, g2: number, b2: number, t: number): string {
  const c = Math.max(0, Math.min(1, t));
  return `rgb(${Math.round(r1 + (r2 - r1) * c)}, ${Math.round(g1 + (g2 - g1) * c)}, ${Math.round(b1 + (b2 - b1) * c)})`;
}

function getContrastInk(rgbStr: string): string {
  const match = rgbStr.match(/\d+/g);
  if (!match || match.length < 3) return '#0B1C30';
  const r = Number(match[0]);
  const g = Number(match[1]);
  const b = Number(match[2]);
  return 0.299 * r + 0.587 * g + 0.114 * b < 148 ? '#FFFFFF' : '#0B1C30';
}

function getRegionFill(region: RegionState, layer: MapLayer): string {
  switch (layer) {
    case 'tension': {
      const val = Math.max(region.tension, region.strikeIntensity);
      if (val < 46) return lerpColor(203, 217, 242, 232, 168, 56, val / 46);
      return lerpColor(232, 168, 56, 200, 35, 72, (val - 46) / 54);
    }
    case 'unemployment': {
      const t = (region.unemployment - 5) / 14;
      if (t < 0.4) return lerpColor(35, 155, 115, 232, 168, 56, t / 0.4);
      return lerpColor(232, 168, 56, 200, 35, 72, (t - 0.4) / 0.6);
    }
    case 'growth': {
      const t = (region.localGrowth + 1.5) / 4.5;
      if (t < 0.45) return lerpColor(200, 35, 72, 227, 234, 246, t / 0.45);
      return lerpColor(227, 234, 246, 35, 155, 115, (t - 0.45) / 0.55);
    }
    case 'services': {
      const t = (region.services - 25) / 65;
      if (t < 0.5) return lerpColor(200, 35, 72, 232, 168, 56, t / 0.5);
      return lerpColor(232, 168, 56, 35, 155, 115, (t - 0.5) / 0.5);
    }
    case 'tech': {
      const t = (region.tech - 20) / 70;
      if (t < 0.5) return lerpColor(220, 230, 245, 96, 142, 216, t / 0.5);
      return lerpColor(96, 142, 216, 29, 86, 200, (t - 0.5) / 0.5);
    }
  }
}

function getLayerReadout(region: RegionState, layer: MapLayer): string {
  switch (layer) {
    case 'tension':
      return `${Math.round(region.tension)}`;
    case 'unemployment':
      return `${fmtDec(region.unemployment, 1)}%`;
    case 'growth':
      return `${region.localGrowth >= 0 ? '+' : ''}${fmtDec(region.localGrowth, 1)}%`;
    case 'services':
      return `${Math.round(region.services)}`;
    case 'tech':
      return `${Math.round(region.tech)}`;
  }
}

const PROFILE_LABEL: Record<string, string> = {
  metro_tech: 'Métropole Services & Tech',
  industry: 'Bassin Industriel',
  pme_agri: 'Territoire PME & Agro',
  south_demo: 'Sud Démographique & Aéro',
  drom: 'Territoire d’Outre-Mer',
};

export const MapFrance: React.FC = () => {
  const game = useGameStore((s) => s.game);
  const selectedLayer = useGameStore((s) => s.selectedLayer);
  const selectedRegionId = useGameStore((s) => s.selectedRegionId);
  const crisisDrawerOpen = useGameStore((s) => s.crisisDrawerOpen);
  const setLayer = useGameStore((s) => s.setLayer);
  const selectRegion = useGameStore((s) => s.selectRegion);
  const doPopBubble = useGameStore((s) => s.doPopBubble);
  const doRegionalAction = useGameStore((s) => s.doRegionalAction);

  const [hoveredRegionId, setHoveredRegionId] = useState<RegionId | null>(null);
  const [popups, setPopups] = useState<FloatingPopup[]>([]);
  const popupTimersRef = useRef<number[]>([]);

  useEffect(() => {
    const timers = popupTimersRef.current;
    return () => {
      timers.forEach((id) => window.clearTimeout(id));
      timers.length = 0;
    };
  }, []);

  if (!game) return null;

  const pushPopup = (regionId: RegionId, text: string, color: string) => {
    const id = `${regionId}-${Date.now()}-${Math.random()}`;
    setPopups((prev) => [...prev, { id, regionId, text, color }]);
    const timerId = window.setTimeout(() => {
      setPopups((prev) => prev.filter((p) => p.id !== id));
      popupTimersRef.current = popupTimersRef.current.filter((t) => t !== timerId);
    }, 1200);
    popupTimersRef.current.push(timerId);
  };

  const hasCorridor = game.contagionLinks.some((l) => l.kind === 'corridor');

  const selectedRegion = selectedRegionId ? game.regions[selectedRegionId] : null;
  const selectedBaseline = selectedRegionId ? REGION_MAP[selectedRegionId] : null;
  const cooldownLeft = selectedRegion ? Math.max(0, selectedRegion.actionCooldownUntilDay - game.day) : 0;
  const hoveredRegion = hoveredRegionId ? game.regions[hoveredRegionId] : null;
  const hoveredBaseline = hoveredRegionId ? REGION_MAP[hoveredRegionId] : null;
  const hoveredGeom = hoveredRegionId ? REGION_GEOMETRIES[hoveredRegionId] : null;
  const legend = LAYER_LEGEND[selectedLayer];

  const svgShiftClass =
    selectedRegionId && !crisisDrawerOpen
      ? 'lg:translate-x-28'
      : crisisDrawerOpen && !selectedRegionId
        ? 'lg:-translate-x-28'
        : '';

  const permCount = selectedRegion ? selectedRegion.activeInvestments.length : 0;
  const permCapReached = permCount >= 2;

  return (
    <div
      className={`fixed inset-0 map-paper-texture select-none overflow-hidden ${
        game.speed === 0 ? 'ring-2 ring-inset ring-[#BA0035]/30' : ''
      }`}
    >
      {/* VRAIE CARTE IGN PLEIN ÉCRAN (100% viewport) */}
      <div
        className="w-full h-full flex items-center justify-center pt-14 pb-28 px-4"
        onClick={() => selectRegion(null)}
      >
        <svg
          viewBox={MAP_VIEWBOX}
          className={`w-full h-full max-w-[920px] max-h-full transition-transform duration-300 ${svgShiftClass}`}
        >
          <defs>
            <filter id="ign-shadow" x="-5%" y="-5%" width="110%" height="110%">
              <feDropShadow dx="0" dy="6" stdDeviation="7" floodColor="#0B1C30" floodOpacity="0.16" />
            </filter>
            <filter id="tooltip-shadow" x="-15%" y="-20%" width="130%" height="150%">
              <feDropShadow dx="0" dy="8" stdDeviation="8" floodColor="#0B1C30" floodOpacity="0.14" />
            </filter>
            <clipPath id="drom-clip">
              <rect x="16" y="546" width="224" height="196" rx="14" />
            </clipPath>
            <pattern id="strike-hatch" width="8" height="8" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
              <line x1="0" y1="0" x2="0" y2="8" stroke="#BA0035" strokeWidth="2.2" strokeOpacity="0.48" />
            </pattern>
            <pattern id="boom-hatch" width="8" height="8" patternUnits="userSpaceOnUse" patternTransform="rotate(-45)">
              <line x1="0" y1="0" x2="0" y2="8" stroke="#0E7A53" strokeWidth="2" strokeOpacity="0.42" />
            </pattern>
          </defs>

          {/* Repères cartographiques & noms des mers */}
          <g className="pointer-events-none select-none">
            <line x1="0" y1="185" x2="800" y2="185" stroke="rgba(11, 28, 48, 0.08)" strokeWidth="0.9" strokeDasharray="4 7" />
            <line x1="0" y1="440" x2="800" y2="440" stroke="rgba(11, 28, 48, 0.08)" strokeWidth="0.9" strokeDasharray="4 7" />
            <line x1="360" y1="0" x2="360" y2="760" stroke="rgba(11, 28, 48, 0.08)" strokeWidth="0.9" strokeDasharray="4 7" />
            <text
              x="160"
              y="105"
              fill="#435A7B"
              opacity="0.62"
              fontSize="11"
              fontStyle="italic"
              letterSpacing="5"
              fontFamily="Newsreader, Georgia, serif"
            >
              LA MANCHE
            </text>
            <text
              x="80"
              y="385"
              fill="#435A7B"
              opacity="0.62"
              fontSize="11"
              fontStyle="italic"
              letterSpacing="4"
              fontFamily="Newsreader, Georgia, serif"
            >
              OCÉAN ATLANTIQUE
            </text>
            <text
              x="485"
              y="695"
              fill="#435A7B"
              opacity="0.62"
              fontSize="11"
              fontStyle="italic"
              letterSpacing="4"
              fontFamily="Newsreader, Georgia, serif"
            >
              MER MÉDITERRANÉE
            </text>
          </g>

          {/* Rose des vents contemporaine */}
          <g transform="translate(744, 72)" opacity="0.72" className="pointer-events-none">
            <circle r="20" fill="none" stroke="#C4C5D7" strokeWidth="1" />
            <path d="M 0 -24 L 3.8 -4 L 0 -8 L -3.8 -4 Z" fill="#0037B0" />
            <line x1="-15" y1="0" x2="15" y2="0" stroke="#747686" strokeWidth="0.9" />
            <line x1="0" y1="-15" x2="0" y2="15" stroke="#747686" strokeWidth="0.9" />
            <text y="-28" textAnchor="middle" fill="#0037B0" fontSize="9.5" fontWeight="700" fontFamily="Red Hat Mono, monospace">
              N
            </text>
          </g>

          {/* Encart cartographique Outre-Mer (5 DROM IGN) */}
          <g filter="url(#ign-shadow)">
            <rect
              x="16"
              y="546"
              width="224"
              height="196"
              rx="14"
              fill="rgba(255,255,255,0.92)"
              stroke="#C4C5D7"
              strokeWidth="1.2"
            />
            <g clipPath="url(#drom-clip)">
              <rect x="16" y="546" width="224" height="25" fill="#ECF1FA" />
              <line x1="16" y1="571" x2="240" y2="571" stroke="#DCE4F2" strokeWidth="1" />
            </g>
            <text
              x="28"
              y="562"
              fill="#0037B0"
              fontSize="9.5"
              fontWeight="700"
              letterSpacing="1.6"
              fontFamily="Red Hat Mono, monospace"
            >
              OUTRE-MER · 5 DROM
            </text>
          </g>

          {/* Halo côtier lumineux */}
          <g className="pointer-events-none">
            {REGIONS_BASELINE.map((rb) => (
              <path
                key={`halo-${rb.id}`}
                d={REGION_GEOMETRIES[rb.id].path}
                fill="none"
                stroke="#C7D6EE"
                strokeWidth="5"
                strokeLinejoin="round"
                opacity="0.85"
              />
            ))}
          </g>

          {/* 18 régions officielles IGN */}
          <g filter="url(#ign-shadow)">
            {REGIONS_BASELINE.map((rb) => {
              const geom = REGION_GEOMETRIES[rb.id];
              const state = game.regions[rb.id];
              const isSelected = selectedRegionId === rb.id;
              const isHovered = hoveredRegionId === rb.id;
              const fill = getRegionFill(state, selectedLayer);
              const labelInk = rb.isDrom ? '#0B1C30' : getContrastInk(fill);

              return (
                <g
                  key={rb.id}
                  onClick={(e) => {
                    e.stopPropagation();
                    selectRegion(rb.id);
                  }}
                  onMouseEnter={() => setHoveredRegionId(rb.id)}
                  onMouseLeave={() => setHoveredRegionId((curr) => (curr === rb.id ? null : curr))}
                  className="cursor-pointer"
                >
                  {rb.isDrom && (
                    <rect
                      x={geom.cx - 21}
                      y={geom.cy - 22}
                      width="42"
                      height="68"
                      fill="transparent"
                    />
                  )}
                  <path
                    d={geom.path}
                    fill={fill}
                    stroke={isSelected ? '#0037B0' : isHovered ? '#0037B0' : '#FFFFFF'}
                    strokeWidth={isSelected ? 3 : isHovered ? 2.1 : 1.15}
                    strokeLinejoin="round"
                    className="transition-colors duration-200"
                  />

                  {state.strikeIntensity > 35 && (
                    <path
                      d={geom.path}
                      fill="url(#strike-hatch)"
                      opacity={Math.min(0.95, 0.38 + state.strikeIntensity / 130)}
                      className="pointer-events-none"
                    />
                  )}
                  {state.boomIntensity > 35 && state.strikeIntensity <= 35 && (
                    <path
                      d={geom.path}
                      fill="url(#boom-hatch)"
                      opacity={Math.min(0.88, 0.32 + state.boomIntensity / 140)}
                      className="pointer-events-none"
                    />
                  )}

                  <text
                    x={geom.cx}
                    y={rb.isDrom ? geom.cy + 27 : geom.cy - 2}
                    textAnchor="middle"
                    fill={labelInk}
                    fontSize={rb.isDrom ? '8.5' : '10.5'}
                    fontWeight="700"
                    className="pointer-events-none"
                  >
                    {rb.shortName}
                  </text>
                  <text
                    x={geom.cx}
                    y={rb.isDrom ? geom.cy + 39 : geom.cy + 11}
                    textAnchor="middle"
                    fill={labelInk}
                    opacity={rb.isDrom ? 0.8 : 0.92}
                    fontSize={rb.isDrom ? '7.5' : '9.5'}
                    fontWeight="600"
                    fontFamily="Red Hat Mono, monospace"
                    className="pointer-events-none"
                  >
                    {getLayerReadout(state, selectedLayer)}
                  </text>

                  {state.activeInvestments.length > 0 && (
                    <g
                      transform={`translate(${geom.cx - (state.activeInvestments.length - 1) * 5.5}, ${
                        rb.isDrom ? geom.cy - 18 : geom.cy + 21
                      })`}
                      className="pointer-events-none"
                    >
                      {state.activeInvestments.map((inv, idx) => (
                        <circle
                          key={inv}
                          cx={idx * 11}
                          cy={0}
                          r="3.6"
                          fill={
                            inv === 'local_industry'
                              ? '#C48300'
                              : inv === 'local_services'
                                ? '#0E7A53'
                                : '#0037B0'
                          }
                          stroke="#FFFFFF"
                          strokeWidth="1.2"
                        />
                      ))}
                    </g>
                  )}
                </g>
              );
            })}
          </g>

          {/* Liens de contagion & corridors économiques */}
          {game.contagionLinks.map((link, idx) => {
            const from = REGION_GEOMETRIES[link.from];
            const to = REGION_GEOMETRIES[link.to];
            if (!from || !to) return null;
            if (REGION_MAP[link.from].isDrom !== REGION_MAP[link.to].isDrom) return null;
            if (link.kind === 'corridor') {
              const mx = (from.cx + to.cx) / 2;
              const my = (from.cy + to.cy) / 2;
              const dx = to.cx - from.cx;
              const dy = to.cy - from.cy;
              const len = Math.max(1, Math.hypot(dx, dy));
              const offset = Math.min(24, len * 0.16);
              const qx = mx - (dy / len) * offset;
              const qy = my + (dx / len) * offset;
              return (
                <path
                  key={`cor-${link.from}-${link.to}-${idx}`}
                  d={`M ${from.cx.toFixed(1)} ${from.cy.toFixed(1)} Q ${qx.toFixed(1)} ${qy.toFixed(1)} ${to.cx.toFixed(1)} ${to.cy.toFixed(1)}`}
                  fill="none"
                  stroke="#C48300"
                  strokeWidth="2.4"
                  strokeOpacity="0.82"
                  strokeLinecap="round"
                  className="pointer-events-none"
                />
              );
            }
            const stroke = link.kind === 'strike' ? '#BA0035' : '#0E7A53';
            return (
              <line
                key={`${link.from}-${link.to}-${idx}`}
                x1={from.cx}
                y1={from.cy}
                x2={to.cx}
                y2={to.cy}
                stroke={stroke}
                strokeWidth="2.3"
                strokeDasharray="6 5"
                strokeOpacity="0.9"
                className="animate-dash-flow pointer-events-none"
              />
            );
          })}

          {/* Bulles cliquables décalées pour ne jamais masquer les codes régionaux */}
          {game.bubbles.map((b) => {
            const geom = REGION_GEOMETRIES[b.regionId];
            if (!geom) return null;
            const isDrom = REGION_MAP[b.regionId].isDrom;
            const dx = b.regionId === 'idf' ? 24 : isDrom ? 18 : 18;
            const dy = b.regionId === 'idf' ? -14 : isDrom ? -10 : -16;
            const r = isDrom ? 10 : 12.5;
            const fill = b.type === 'crisis' ? '#BA0035' : b.type === 'boom' ? '#0E7A53' : '#0037B0';
            const symbol = b.type === 'crisis' ? '!' : b.type === 'boom' ? '€' : '+';
            return (
              <g key={b.id}>
                {b.regionId === 'idf' && (
                  <line
                    x1={geom.cx}
                    y1={geom.cy}
                    x2={geom.cx + dx}
                    y2={geom.cy + dy}
                    stroke="#0B1C30"
                    strokeWidth="1"
                    strokeOpacity="0.45"
                    className="pointer-events-none"
                  />
                )}
                <g
                  transform={`translate(${geom.cx + dx}, ${geom.cy + dy})`}
                  onClick={(e) => {
                    e.stopPropagation();
                    doPopBubble(b.id);
                    pushPopup(
                      b.regionId,
                      b.type === 'crisis'
                        ? `Crise contenue +${b.cpReward} CP`
                        : b.type === 'boom'
                          ? `+${b.cpReward} CP · +2 Md€`
                          : `+${b.cpReward} CP`,
                      b.type === 'crisis' ? '#BA0035' : b.type === 'boom' ? '#0E7A53' : '#0037B0'
                    );
                  }}
                  className="cursor-pointer group"
                >
                  <circle
                    r={r + 2}
                    fill="none"
                    stroke={fill}
                    strokeWidth="2.2"
                    className="animate-pulse-ring"
                    style={{ transformOrigin: '0px 0px' }}
                  />
                  <circle
                    r={r}
                    fill={fill}
                    stroke="#FFFFFF"
                    strokeWidth="2"
                    className="transition-transform group-hover:scale-110"
                  />
                  <text
                    y={isDrom ? 3.5 : 4.5}
                    textAnchor="middle"
                    fill="#FFFFFF"
                    fontSize={isDrom ? '11' : '13'}
                    fontWeight="800"
                    className="pointer-events-none"
                  >
                    {symbol}
                  </text>
                </g>
              </g>
            );
          })}

          {/* Retours visuels flottants */}
          {popups.map((p) => {
            const geom = REGION_GEOMETRIES[p.regionId];
            if (!geom) return null;
            return (
              <g key={p.id} transform={`translate(${geom.cx}, ${geom.cy - 22})`} className="pointer-events-none">
                <text
                  textAnchor="middle"
                  fill={p.color}
                  stroke="#FFFFFF"
                  strokeWidth="3.5"
                  strokeLinejoin="round"
                  fontSize="11.5"
                  fontWeight="800"
                  fontFamily="Red Hat Mono, monospace"
                  className="animate-float-up"
                  style={{ paintOrder: 'stroke' }}
                >
                  {p.text}
                </text>
              </g>
            );
          })}

          {/* Infobulle compacte au survol */}
          {hoveredRegion && hoveredBaseline && hoveredGeom && !selectedRegionId && (() => {
            const tipW = Math.max(206, Math.round(hoveredBaseline.name.length * 6.9 + 20));
            const tipX = Math.min(800 - tipW - 10, Math.max(12, hoveredGeom.cx + 22));
            const tipY = Math.max(24, hoveredGeom.cy - 48);
            return (
              <g transform={`translate(${tipX}, ${tipY})`} className="pointer-events-none" filter="url(#tooltip-shadow)">
                <rect
                  x="0"
                  y="0"
                  width={tipW}
                  height="46"
                  rx="10"
                  fill="rgba(255,255,255,0.97)"
                  stroke="#C4C5D7"
                  strokeWidth="1"
                />
                <text x="10" y="18" fill="#0B1C30" fontSize="11" fontWeight="700">
                  {hoveredBaseline.name}
                </text>
                <text x="10" y="35" fill="#434655" fontSize="9.4" fontFamily="Red Hat Mono, monospace">
                  Chôm. {fmtDec(hoveredRegion.unemployment, 1)}% · Tens. {Math.round(hoveredRegion.tension)} · {hoveredRegion.localGrowth >= 0 ? '+' : ''}
                  {fmtDec(hoveredRegion.localGrowth, 1)}%
                </text>
              </g>
            );
          })()}
        </svg>
      </div>

      {/* Sélecteur de calques + légende graduée */}
      <div className="fixed bottom-16 left-4 z-20 flex flex-wrap items-center gap-2">
        <div className="flex items-center gap-1 rounded-full surface-panel p-1">
          {LAYERS.map((layer) => {
            const active = selectedLayer === layer.id;
            return (
              <button
                key={layer.id}
                onClick={() => setLayer(layer.id)}
                className={`flex items-center gap-1.5 px-3 py-1.5 rounded-full text-[11px] font-semibold transition cursor-pointer ${
                  active
                    ? 'tab-pill-active'
                    : 'text-[#434655] hover:text-[#0B1C30] hover:bg-[#ECF1FA]'
                }`}
              >
                {layer.icon}
                <span className="hidden sm:inline">{layer.label}</span>
              </button>
            );
          })}
        </div>

        <div className="hidden md:flex items-center gap-2 rounded-full surface-panel px-3 py-1.5 text-[10px] font-data text-[#434655]">
          <span>{legend.min}</span>
          <div className="w-20 h-2 rounded-full border border-[#C4C5D7]/60" style={{ background: legend.gradient }} />
          <span>{legend.mid}</span>
          <span>{legend.max}</span>
          {hasCorridor && (
            <span className="ml-1 pl-2 border-l border-[#DCE4F2] flex items-center gap-1 font-semibold text-[#9A6300]">
              <span className="w-3 h-0.5 rounded-full bg-[#C48300] inline-block" /> Corridor
            </span>
          )}
        </div>
      </div>

      {/* DOSSIER RÉGIONAL FLOTTANT */}
      {selectedRegion && selectedBaseline && (
        <div
          className="fixed top-20 left-4 bottom-28 z-30 w-76 rounded-2xl surface-panel flex flex-col overflow-hidden"
          onClick={(e) => e.stopPropagation()}
        >
          <div className="px-4 py-3 border-b border-[#DCE4F2] bg-[#F4F6FB] flex items-start justify-between gap-2">
            <div>
              <div className="text-[10px] font-data font-semibold uppercase tracking-[0.14em] text-[#0037B0]">
                Préfecture · {selectedBaseline.capital} · {fmtDec(selectedBaseline.gdpShare * 100, 1)}% PIB
              </div>
              <h2 className="font-display text-lg font-bold text-[#0B1C30] leading-tight mt-0.5">
                {selectedBaseline.name}
              </h2>
              <div className="text-[11px] text-[#434655]">{PROFILE_LABEL[selectedBaseline.profile]}</div>
            </div>
            <button
              onClick={() => selectRegion(null)}
              aria-label="Fermer le dossier régional"
              className="p-1.5 rounded-full text-[#434655] hover:text-[#0B1C30] hover:bg-[#ECF1FA] transition cursor-pointer"
              title="Fermer le dossier régional"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          <div className="p-3 border-b border-[#DCE4F2] grid grid-cols-2 gap-2 text-xs">
            <div className="bg-[#ECF1FA] rounded-xl px-2.5 py-2">
              <div className="text-[9px] font-data font-semibold uppercase text-[#667085]">Croissance</div>
              <div
                className={`font-data font-bold text-sm mt-0.5 ${
                  selectedRegion.localGrowth >= 1
                    ? 'text-[#0E7A53]'
                    : selectedRegion.localGrowth < 0
                      ? 'text-[#BA0035]'
                      : 'text-[#0B1C30]'
                }`}
              >
                {selectedRegion.localGrowth >= 0 ? '+' : ''}
                {fmtDec(selectedRegion.localGrowth, 2)}%
              </div>
            </div>
            <div className="bg-[#ECF1FA] rounded-xl px-2.5 py-2">
              <div className="text-[9px] font-data font-semibold uppercase text-[#667085]">Chômage BIT</div>
              <div className="font-data font-bold text-sm text-[#0B1C30] mt-0.5">
                {fmtDec(selectedRegion.unemployment, 1)}%
              </div>
            </div>
            <div className="bg-[#ECF1FA] rounded-xl px-2.5 py-2">
              <div className="text-[9px] font-data font-semibold uppercase text-[#667085]">Tension</div>
              <div
                className={`font-data font-bold text-sm mt-0.5 ${
                  selectedRegion.tension > 65
                    ? 'text-[#BA0035]'
                    : selectedRegion.tension > 45
                      ? 'text-[#9A6300]'
                      : 'text-[#0037B0]'
                }`}
              >
                {Math.round(selectedRegion.tension)} / 100
              </div>
            </div>
            <div className="bg-[#ECF1FA] rounded-xl px-2.5 py-2">
              <div className="text-[9px] font-data font-semibold uppercase text-[#667085]">Serv. / Tech</div>
              <div className="font-data font-bold text-sm text-[#0B1C30] mt-0.5">
                {Math.round(selectedRegion.services)} / {Math.round(selectedRegion.tech)}
              </div>
            </div>
            {(selectedRegion.strikeIntensity > 15 || selectedRegion.boomIntensity > 15) && (
              <div className="col-span-2 flex items-center gap-1.5 pt-0.5">
                {selectedRegion.strikeIntensity > 15 && (
                  <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-data font-bold bg-[#FFDADA] text-[#BA0035]">
                    <Flame className="w-3 h-3" /> GRÈVE {Math.round(selectedRegion.strikeIntensity)}%
                  </span>
                )}
                {selectedRegion.boomIntensity > 15 && (
                  <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-data font-bold bg-[#D6F3E7] text-[#0E7A53]">
                    <Zap className="w-3 h-3" /> ESSOR {Math.round(selectedRegion.boomIntensity)}%
                  </span>
                )}
              </div>
            )}
          </div>

          <div className="p-3 flex-1 overflow-y-auto">
            <div className="flex items-center justify-between mb-2">
              <span className="text-[10px] font-data font-semibold uppercase tracking-[0.12em] text-[#434655]">
                Projets · {permCount} / 2 perm.
              </span>
              {cooldownLeft > 0 && (
                <span className="text-[10px] font-data font-semibold text-[#9A6300]">Délai : {cooldownLeft}j</span>
              )}
            </div>

            <div className="space-y-2">
              {REGIONAL_ACTIONS.map((act) => {
                const alreadyBuilt = act.permanent && selectedRegion.activeInvestments.includes(act.id);
                const blockedByCap = act.permanent && !alreadyBuilt && permCapReached;
                const disabled =
                  alreadyBuilt || blockedByCap || cooldownLeft > 0 || game.politicalCapital < act.costCP;
                return (
                  <button
                    key={act.id}
                    disabled={disabled}
                    onClick={() => {
                      doRegionalAction(selectedRegion.id, act.id);
                      pushPopup(selectedRegion.id, act.shortTag, act.permanent ? '#0E7A53' : '#0037B0');
                    }}
                    className={`w-full text-left p-2.5 rounded-xl border transition ${
                      alreadyBuilt
                        ? 'bg-[#D6F3E7] border-[#0E7A53]/25 text-[#0E7A53] cursor-default'
                        : disabled
                          ? 'bg-[#ECF1FA]/60 border-transparent opacity-50 cursor-not-allowed'
                          : 'bg-[#F4F6FB] hover:bg-[#DCE1FF]/40 border-transparent hover:border-[#0037B0]/30 cursor-pointer'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-1.5">
                      <span
                        className={`flex items-center gap-1.5 text-xs font-bold ${
                          alreadyBuilt ? 'text-[#0E7A53]' : 'text-[#0B1C30]'
                        }`}
                      >
                        {alreadyBuilt ? <Check className="w-3.5 h-3.5 text-[#0E7A53]" /> : ACTION_ICONS[act.id]}
                        {act.label}
                      </span>
                      <span
                        className={`text-[10px] font-data font-bold shrink-0 ${
                          alreadyBuilt ? 'text-[#0E7A53]' : blockedByCap ? 'text-[#667085]' : 'text-[#0037B0]'
                        }`}
                      >
                        {alreadyBuilt ? 'ACTIF' : blockedByCap ? 'MAX 2' : `${act.costCP} CP`}
                      </span>
                    </div>
                    <p className={`text-[10px] mt-1 leading-snug ${alreadyBuilt ? 'text-[#0E7A53]/85' : 'text-[#434655]'}`}>
                      {act.description}{' '}
                      {!alreadyBuilt && act.costDebtBn > 0
                        ? `(-${fmtDec(act.costDebtBn, 1)} Md€)`
                        : ''}
                    </p>
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
