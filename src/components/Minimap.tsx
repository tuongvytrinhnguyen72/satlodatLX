import {
  CONSEQUENCE_SITES,
  HAZARD_CLUES,
  SHELTER_POINT,
  SOLUTION_SITES,
  VILLAGE_BOUNDS,
  VILLAGE_BUILDINGS,
  getStreamCenterZ,
} from '../game/villageData';
import type { LiveSceneTelemetry } from '../three/VillageScene';
import type { QuestObjectiveTarget } from '../game/openWorldState';

interface MinimapProps {
  telemetry: LiveSceneTelemetry;
  objective: QuestObjectiveTarget;
  collectedClues: string[];
  inspectedConsequences?: string[];
  appliedSolutions?: string[];
  hasEvacuationMap: boolean;
  isMemory: boolean;
  isFinal: boolean;
  isTrackingWitness?: boolean;
}

const MAP_SIZE = 152;
const WORLD_W = VILLAGE_BOUNDS.maxX - VILLAGE_BOUNDS.minX;
const WORLD_H = VILLAGE_BOUNDS.maxZ - VILLAGE_BOUNDS.minZ;

function toMapX(wx: number): number {
  return ((wx - VILLAGE_BOUNDS.minX) / WORLD_W) * MAP_SIZE;
}

function toMapY(wz: number): number {
  return ((wz - VILLAGE_BOUNDS.minZ) / WORLD_H) * MAP_SIZE;
}

export function Minimap({
  telemetry,
  objective,
  collectedClues,
  inspectedConsequences = [],
  appliedSolutions = [],
  hasEvacuationMap,
  isMemory,
  isFinal,
  isTrackingWitness = false,
}: MinimapProps) {
  // Build SVG path for the winding mountain stream
  const streamPts: string[] = [];
  for (let x = VILLAGE_BOUNDS.minX; x <= VILLAGE_BOUNDS.maxX; x += 4) {
    streamPts.push(`${toMapX(x).toFixed(1)},${toMapY(getStreamCenterZ(x)).toFixed(1)}`);
  }

  const px = toMapX(telemetry.playerX);
  const py = toMapY(telemetry.playerZ);
  // Three.js yaw: 0 faces +Z, PI faces -Z -> rotate arrow in SVG
  const deg = (-telemetry.playerYaw * 180) / Math.PI + 180;

  return (
    <div
      className="relative overflow-hidden rounded-lg border border-slate-600/80 shadow-lg"
      style={{
        width: MAP_SIZE,
        height: MAP_SIZE,
        backgroundColor: isMemory || isFinal ? 'rgba(15, 23, 36, 0.92)' : 'rgba(24, 38, 30, 0.9)',
      }}
      aria-label="Bản đồ nhỏ bản Nà Pèn"
    >
      <svg width={MAP_SIZE} height={MAP_SIZE} viewBox={`0 0 ${MAP_SIZE} ${MAP_SIZE}`}>
        {/* Cracked hillside danger zone (North-East) */}
        <ellipse
          cx={toMapX(16)}
          cy={toMapY(-21)}
          rx={30}
          ry={18}
          fill={isMemory || isFinal ? 'rgba(185, 28, 28, 0.42)' : 'rgba(146, 64, 14, 0.4)'}
        />

        {/* Terraced paddies (South-East) */}
        <rect
          x={toMapX(16)}
          y={toMapY(6)}
          width={toMapX(36) - toMapX(16)}
          height={toMapY(18) - toMapY(6)}
          fill="rgba(74, 222, 128, 0.22)"
          rx={2}
        />

        {/* QL4A mountain pass road (West) */}
        <line
          x1={toMapX(-32)}
          y1={0}
          x2={toMapX(-32)}
          y2={MAP_SIZE}
          stroke="#475569"
          strokeWidth={11}
        />
        <line
          x1={toMapX(-32)}
          y1={0}
          x2={toMapX(-32)}
          y2={MAP_SIZE}
          stroke="#eab308"
          strokeWidth={1}
          strokeDasharray="4 4"
        />

        {/* Winding mountain stream */}
        <polyline
          points={streamPts.join(' ')}
          fill="none"
          stroke={isMemory || isFinal ? '#92400e' : '#0ea5e9'}
          strokeWidth={9}
          strokeLinecap="round"
        />

        {/* Village dirt footpath cross */}
        <line x1={toMapX(-29)} y1={toMapY(0)} x2={toMapX(24)} y2={toMapY(0)} stroke="#9ca3af" strokeWidth={2.5} opacity={0.45} />
        <line x1={toMapX(0)} y1={toMapY(-1)} x2={toMapX(0)} y2={toMapY(26)} stroke="#9ca3af" strokeWidth={2.5} opacity={0.45} />

        {/* Optional evacuation route guide unlocked after Thầy Minh's memory */}
        {hasEvacuationMap && (
          <g stroke="#4ade80" strokeWidth={1.6} strokeDasharray="3 3" opacity={0.75}>
            <line x1={toMapX(10.5)} y1={toMapY(-4.8)} x2={toMapX(SHELTER_POINT.x)} y2={toMapY(SHELTER_POINT.z)} />
            <line x1={toMapX(-4.2)} y1={toMapY(15.8)} x2={toMapX(SHELTER_POINT.x)} y2={toMapY(SHELTER_POINT.z)} />
            <line x1={toMapX(-27.4)} y1={toMapY(-1.8)} x2={toMapX(SHELTER_POINT.x)} y2={toMapY(SHELTER_POINT.z)} />
          </g>
        )}

        {/* Buildings */}
        {VILLAGE_BUILDINGS.map((b) => {
          const bx = toMapX(b.x - b.w / 2);
          const by = toMapY(b.z - b.d / 2);
          const bw = Math.max(4, (b.w / WORLD_W) * MAP_SIZE);
          const bh = Math.max(4, (b.d / WORLD_H) * MAP_SIZE);
          const fill =
            b.kind === 'school'
              ? '#2563eb'
              : b.kind === 'clinic'
              ? '#0f766e'
              : b.kind === 'market'
              ? '#ca8a04'
              : '#cbd5e1';
          return (
            <rect
              key={b.id}
              x={bx}
              y={by}
              width={bw}
              height={bh}
              fill={fill}
              opacity={0.9}
              rx={1}
            />
          );
        })}

        {/* Uncollected hazard clues */}
        {!isMemory &&
          HAZARD_CLUES.filter((c) => !collectedClues.includes(c.id)).map((c) => (
            <circle
              key={c.id}
              cx={toMapX(c.x)}
              cy={toMapY(c.z)}
              r={2.5}
              fill="#f59e0b"
              opacity={0.85}
            />
          ))}

        {/* Embedded Consequence sites (red) & Solution sites (green) */}
        {!isMemory &&
          !isFinal &&
          CONSEQUENCE_SITES.map((s) => {
            const done = inspectedConsequences.includes(s.id);
            return (
              <circle
                key={s.id}
                cx={toMapX(s.x)}
                cy={toMapY(s.z)}
                r={done ? 2.0 : 2.8}
                fill="#ef4444"
                opacity={done ? 0.38 : 0.92}
              />
            );
          })}
        {!isMemory &&
          !isFinal &&
          SOLUTION_SITES.map((s) => {
            const applied = appliedSolutions.includes(s.id);
            const sx = toMapX(s.x);
            const sy = toMapY(s.z);
            return (
              <rect
                key={s.id}
                x={sx - 2.4}
                y={sy - 2.4}
                width={4.8}
                height={4.8}
                fill={applied ? '#4ade80' : '#22c55e'}
                opacity={applied ? 0.42 : 0.92}
                rx={0.8}
              />
            );
          })}

        {/* NPC markers */}
        {!isMemory &&
          telemetry.npcPositions.map((n) => (
            <circle
              key={n.id}
              cx={toMapX(n.x)}
              cy={toMapY(n.z)}
              r={n.isWitness ? 3.5 : 2.5}
              fill={n.completed ? '#4ade80' : n.isWitness ? '#facc15' : '#7dd3fc'}
              stroke="#0f172a"
              strokeWidth={1}
            />
          ))}

        {/* Guiding dashed route line from player to tracked witness / objective */}
        {isTrackingWitness && !isMemory && (
          <line
            x1={px}
            y1={py}
            x2={toMapX(objective.x)}
            y2={toMapY(objective.z)}
            stroke="#facc15"
            strokeWidth={2}
            strokeDasharray="4 3"
            opacity={0.95}
          />
        )}

        {/* Objective target diamond */}
        <g transform={`translate(${toMapX(objective.x)}, ${toMapY(objective.z)})`}>
          {isTrackingWitness && (
            <circle r={7.5} fill="none" stroke="#fde047" strokeWidth={1.6} opacity={0.9} />
          )}
          <polygon points="0,-5 5,0 0,5 -5,0" fill={objective.color} stroke="#0f172a" strokeWidth={1.2} />
        </g>

        {/* Player directional chevron */}
        <g transform={`translate(${px}, ${py}) rotate(${deg})`}>
          <polygon points="0,-6 4.5,5 0,2.5 -4.5,5" fill="#fef08a" stroke="#0f172a" strokeWidth={1.2} />
        </g>
      </svg>

      <div className="pointer-events-none absolute bottom-1 left-1.5 right-1.5 flex items-center justify-between text-[10px] font-medium text-slate-200/90">
        <span>Bản Nà Pèn</span>
        <span>Bắc ↑</span>
      </div>
    </div>
  );
}
