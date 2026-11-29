import React, { memo, useEffect, useMemo, useRef, useState } from 'react';
import {
  ZoomIn,
  ZoomOut,
  Maximize2,
  Crosshair,
  Swords,
  Shield,
  Factory,
  Globe,
  Mountain,
  Package,
  Ship,
  X,
  Trophy,
  Warehouse,
  AlertTriangle,
} from 'lucide-react';
import { Battle, BattlePreview, Division, GameState, MapMode, Province, TerrainType } from '../types/game';
import { INITIAL_PROVINCES, isCoastalProvince, TERRAIN_INFO } from '../data/gameData';
import { calculateBattlePreview, getRelation } from '../engine/gameLogic';
import {
  getProvinceName,
  Language,
  NATION_TEXT_RU,
  TERRAIN_TEXT_RU,
  UI_TEXT,
} from '../i18n/translations';
import { soundFx } from '../utils/soundFx';

interface StrategicMapProps {
  lang: Language;
  learningEnabled: boolean;
  gameState: GameState;
  mapMode: MapMode;
  onChangeMapMode: (mode: MapMode) => void;
  selectedProvinceId: string | null;
  selectedDivisionIds: string[];
  navalPickSourceId?: string | null;
  focusProvinceRequest?: { provinceId: string; nonce: number } | null;
  zoomCommandRequest?: { action: 'in' | 'out' | 'reset'; nonce: number } | null;
  onSelectProvince: (provinceId: string) => void;
  onOrderMove: (fromProvinceId: string, toProvinceId: string) => void;
  onPickNavalTarget?: (toProvinceId: string) => void;
  onCancelNavalPick?: () => void;
}

const TERRAIN_MAP_COLORS: Record<
  TerrainType,
  { fill: string; fillEnd: string; stroke: string; contour: string }
> = {
  plains: { fill: '#4A7542', fillEnd: '#68975A', stroke: '#86B87A', contour: '#3A5E34' },
  forest: { fill: '#1C4B33', fillEnd: '#2B6B49', stroke: '#4FA072', contour: '#133624' },
  mountains: { fill: '#4F5A6B', fillEnd: '#78859A', stroke: '#B6C3D4', contour: '#37404E' },
  urban: { fill: '#886839', fillEnd: '#AF894F', stroke: '#E0B979', contour: '#634A26' },
  coastal: { fill: '#1F5F6A', fillEnd: '#358491', stroke: '#6CC4D0', contour: '#14444D' },
};

interface SupplyRating {
  score: number;
  tier: 'surplus' | 'adequate' | 'strained' | 'critical';
  fill: string;
  isolated: boolean;
}

function evaluateProvinceSupply(
  state: GameState,
  prov: Province,
  battleProvSet?: Set<string>,
  stationaryCountByProv?: Map<string, number>
): SupplyRating {
  const base =
    prov.factories * 2 +
    (prov.supplyHubLevel || 0) * 3 +
    (prov.isCapital ? 4 : 0) +
    (isCoastalProvince(prov.id) ? 1 : 0);

  const friendlyNeighbors = prov.neighbors.filter((nid) => {
    const adj = state.provinces[nid];
    if (!adj) return false;
    return adj.ownerId === prov.ownerId || getRelation(state, adj.ownerId, prov.ownerId).status === 'alliance';
  });

  const hasAdjacentHub = friendlyNeighbors.some((nid) => {
    const adj = state.provinces[nid];
    return adj && (adj.isCapital || adj.factories >= 2 || (adj.supplyHubLevel || 0) >= 1);
  });

  const underAttack = battleProvSet
    ? battleProvSet.has(prov.id)
    : state.battles.some((b) => b.provinceId === prov.id);
  const isolated = friendlyNeighbors.length === 0 && !prov.isCapital;
  const divCount = stationaryCountByProv
    ? stationaryCountByProv.get(prov.id) || 0
    : state.divisions.filter((d) => d.provinceId === prov.id && !d.embarkedMissionId).length;
  const divisionLoad = Math.max(0, divCount - 3);

  const raw =
    base +
    (hasAdjacentHub ? 2 : 0) -
    (underAttack ? 2 : 0) -
    (isolated ? 3 : 0) -
    divisionLoad;
  const score = Math.max(0, Math.min(10, raw));

  if (score >= 7) {
    return { score, tier: 'surplus', fill: '#0F766E', isolated };
  }
  if (score >= 4) {
    return { score, tier: 'adequate', fill: '#15803D', isolated };
  }
  if (score >= 2) {
    return { score, tier: 'strained', fill: '#B45309', isolated };
  }
  return { score, tier: 'critical', fill: '#991B1B', isolated };
}

interface StaticEdge {
  segment: string;
  provAId: string;
  provBId: string | null;
}

const STATIC_MAP_GEOMETRY = (() => {
  const edgeMap = new Map<string, StaticEdge>();
  for (const prov of INITIAL_PROVINCES) {
    const tokens = prov.polygon.trim().split(/\s+/);
    if (tokens.length < 2) continue;
    for (let i = 0; i < tokens.length; i++) {
      const a = tokens[i];
      const b = tokens[(i + 1) % tokens.length];
      const key = a < b ? `${a}|${b}` : `${b}|${a}`;
      const existing = edgeMap.get(key);
      if (!existing) {
        const [x1, y1] = a.split(',');
        const [x2, y2] = b.split(',');
        edgeMap.set(key, {
          segment: `M${x1} ${y1}L${x2} ${y2}`,
          provAId: prov.id,
          provBId: null,
        });
      } else if (!existing.provBId && existing.provAId !== prov.id) {
        existing.provBId = prov.id;
      }
    }
  }

  let coastPath = '';
  const sharedEdges: StaticEdge[] = [];
  for (const edge of edgeMap.values()) {
    if (!edge.provBId) {
      coastPath += edge.segment;
    } else {
      sharedEdges.push(edge);
    }
  }

  const provById = new Map(INITIAL_PROVINCES.map((p) => [p.id, p]));
  const seaCrossings: Array<{ key: string; d: string; x1: number; y1: number; x2: number; y2: number }> = [];
  const seenSea = new Set<string>();
  for (const prov of INITIAL_PROVINCES) {
    for (const targetId of prov.seaCrossings) {
      const key = prov.id < targetId ? `${prov.id}|${targetId}` : `${targetId}|${prov.id}`;
      const target = provById.get(targetId);
      if (!seenSea.has(key) && target) {
        seenSea.add(key);
        const x1 = prov.center[0];
        const y1 = prov.center[1];
        const x2 = target.center[0];
        const y2 = target.center[1];
        const mx = (x1 + x2) / 2;
        const my = (y1 + y2) / 2;
        const dx = x2 - x1;
        const dy = y2 - y1;
        const len = Math.max(1, Math.hypot(dx, dy));
        const bow = Math.min(34, len * 0.14);
        const sign = key === 'marseille|sicily' || key === 'athens|naples' ? -1 : 1;
        const cx = Math.round(mx - (dy / len) * bow * sign);
        const cy = Math.round(my + (dx / len) * bow * sign);
        seaCrossings.push({
          key,
          d: `M${x1} ${y1} Q${cx} ${cy} ${x2} ${y2}`,
          x1,
          y1,
          x2,
          y2,
        });
      }
    }
  }

  return { coastPath, sharedEdges, seaCrossings };
})();

interface StaticMapUnderlayProps {
  atlantic: string;
  norwegianSea: string;
  northSea: string;
  baltic: string;
  mediterranean: string;
  blackSea: string;
}

const StaticMapUnderlay = memo<StaticMapUnderlayProps>(
  ({ atlantic, norwegianSea, northSea, baltic, mediterranean, blackSea }) => (
    <g pointerEvents="none">
      {/* Subtle Latitude & Longitude Cartographic Graticule */}
      <g
        fill="none"
        stroke="#1E3A5F"
        strokeOpacity="0.28"
        strokeWidth="1"
        strokeDasharray="4 6"
      >
        <path d="M -57 811 L 26 858 L 111 900 L 198 938 L 287 970 L 378 998 L 470 1021 L 563 1039 L 657 1051 L 752 1058 L 847 1060 L 942 1057 L 1036 1048 L 1130 1035 L 1223 1016 L 1315 992 L 1406 963 L 1494 929 L 1581 890 L 1665 846 L 1747 798" />
        <path d="M 63 613 L 135 654 L 208 690 L 284 723 L 361 751 L 439 775 L 519 795 L 600 810 L 681 821 L 763 827 L 845 829 L 927 826 L 1009 819 L 1091 807 L 1171 790 L 1251 770 L 1329 745 L 1405 715 L 1480 681 L 1553 644 L 1624 602" />
        <path d="M 181 419 L 242 453 L 304 484 L 368 512 L 433 536 L 500 557 L 567 573 L 636 586 L 705 595 L 774 601 L 844 602 L 913 600 L 983 593 L 1051 583 L 1120 569 L 1187 552 L 1253 530 L 1318 506 L 1382 477 L 1444 445 L 1504 410" />
        <path d="M 299 225 L 349 253 L 400 279 L 452 301 L 506 321 L 560 338 L 616 352 L 672 362 L 728 370 L 785 374 L 842 375 L 899 373 L 956 368 L 1012 360 L 1068 348 L 1124 334 L 1178 317 L 1231 296 L 1283 273 L 1334 247 L 1383 218" />
        <path d="M 419 27 L 458 49 L 497 69 L 538 86 L 579 102 L 622 115 L 665 125 L 708 133 L 752 139 L 796 142 L 841 143 L 885 142 L 929 138 L 973 131 L 1016 123 L 1059 111 L 1101 98 L 1142 82 L 1183 64 L 1222 44 L 1260 21" />
        <path d="M 59 1139 L 95 1056 L 130 974 L 165 893 L 200 813 L 234 733 L 268 655 L 302 577 L 336 499 L 369 421 L 403 343 L 437 264 L 471 185 L 506 105 L 541 23 L 577 -60" />
        <path d="M 314 1229 L 338 1141 L 362 1055 L 385 970 L 409 886 L 432 803 L 454 720 L 477 638 L 500 557 L 522 475 L 545 393 L 568 310 L 591 227 L 614 143 L 638 57 L 662 -31" />
        <path d="M 579 1283 L 591 1193 L 602 1104 L 614 1016 L 625 930 L 637 845 L 648 760 L 659 675 L 670 591 L 681 507 L 692 423 L 704 338 L 715 252 L 726 166 L 738 78 L 750 -13" />
        <path d="M 849 1300 L 848 1209 L 847 1119 L 847 1031 L 846 944 L 845 858 L 845 772 L 844 687 L 844 602 L 843 517 L 843 432 L 842 347 L 841 260 L 841 173 L 840 84 L 839 -7" />
        <path d="M 1118 1279 L 1105 1189 L 1092 1101 L 1079 1013 L 1067 927 L 1054 842 L 1042 757 L 1029 673 L 1017 589 L 1005 505 L 993 421 L 980 336 L 968 251 L 955 164 L 942 76 L 929 -14" />
        <path d="M 1382 1222 L 1357 1134 L 1332 1048 L 1307 964 L 1283 880 L 1259 797 L 1235 715 L 1211 633 L 1187 552 L 1163 470 L 1140 389 L 1116 307 L 1092 224 L 1067 140 L 1042 54 L 1017 -33" />
        <path d="M 1636 1128 L 1599 1045 L 1562 964 L 1526 883 L 1490 804 L 1455 725 L 1420 647 L 1385 569 L 1350 492 L 1316 414 L 1281 337 L 1246 259 L 1210 180 L 1175 100 L 1138 19 L 1101 -64" />
      </g>

      {/* Ambient Neighboring World Geography */}
      <g fill="#101D2E" stroke="#1E324C" strokeWidth="1.5" strokeLinejoin="round">
        {/* Baltic Islands: Gotland, Oland, Bornholm, Saaremaa, Hiiumaa, Aland */}
        <polygon points="830,434 826,448 814,463 814,451 819,437" />
        <polygon points="798,450 786,482 789,481 799,450" />
        <polygon points="759,507 765,512 763,515 757,512" />
        <polygon points="879,414 890,420 873,434 870,422" />
        <polygon points="880,400 887,407 879,411 872,405" />
        <polygon points="841,364 849,370 844,377 836,370" />
        {/* Balearic Islands (Mallorca, Menorca, Ibiza) */}
        <polygon points="475,904 482,913 469,924 456,913" />
        <polygon points="495,905 501,912 495,913 491,907" />
        <polygon points="435,920 431,926 427,924 430,920" />
        {/* Corsica & Sardinia */}
        <polygon points="624,843 624,866 613,888 605,876 608,854" />
        <polygon points="616,892 623,917 612,953 593,958 590,932 590,898" />
        {/* Malta & Rhodes */}
        <polygon points="712,1056 718,1060 716,1062 711,1059" />
        <polygon points="1040,1035 1035,1048 1031,1053 1029,1043" />
        {/* North Africa Ambient Backdrop (Morocco West & Sahara South) */}
        <polygon points="-53,899 183,989 168,1016 176,1046 158,1076 152,1112 196,1132 242,1136 274,1128 298,1135 342,1141 390,1146 434,1144 492,1152 542,1154 578,1146 598,1154 622,1156 614,1198 676,1224 740,1234 812,1238 882,1236 946,1228 1016,1234 1090,1236 1148,1234 1201,1380 -181,1123" />
        {/* Arabian Desert & Mesopotamia Ambient Backdrop */}
        <polygon points="1408,746 1442,768 1492,789 1480,810 1485,855 1589,863 1781,1056 1304,1320 1148,1234 1168,1222 1186,1216 1242,1220 1316,1218 1374,1196 1402,1158 1412,1108 1394,1062 1404,1018 1410,964 1406,918 1387,887 1406,868 1412,838 1418,790" />
        {/* Eastern Steppe / Urals & North-East Caspian Coast */}
        <polygon
          fill="#0D1928"
          stroke="#1B2E46"
          points="1084,145 1110,121 1091,81 1150,116 1192,46 1254,-28 1387,39 1624,396 1677,772 1590,804 1550,772 1520,739 1472,698 1458,654 1465,600 1440,603 1396,640 1371,643 1333,588 1316,531 1299,477 1275,426 1257,362 1236,300 1200,241 1154,197 1119,192 1101,165 1081,186 1092,204 1088,217 1063,215 1028,217 1018,190 985,164 1001,164 1051,172 1084,145"
        />
      </g>

      {/* Cartographic Latitude / Longitude Coordinate Edge Labels */}
      <g fill="#2A4A6F" fontSize="9.5" fontWeight="700" fontFamily="monospace" opacity="0.72">
        <text x="196" y="405">60°N</text>
        <text x="80" y="608">50°N</text>
        <text x="20" y="806">40°N</text>
        <text x="372" y="1215">0°</text>
        <text x="844" y="1248">20°E</text>
        <text x="1352" y="1195">40°E</text>
      </g>

      {/* Subtle Ocean & Sea Labels */}
      <text x="122" y="544" textAnchor="middle" fill="#32537B" fontSize="14" fontWeight="700" letterSpacing="4">
        {atlantic}
      </text>
      <text x="595" y="170" textAnchor="middle" fill="#32537B" fontSize="12" fontWeight="700" letterSpacing="3.2">
        {norwegianSea}
      </text>
      <text x="568" y="446" textAnchor="middle" fill="#32537B" fontSize="12" fontWeight="700" letterSpacing="2.8">
        {northSea}
      </text>
      <text x="786" y="444" textAnchor="middle" fill="#32537B" fontSize="11.5" fontWeight="700" letterSpacing="2.6">
        {baltic}
      </text>
      <text x="525" y="998" textAnchor="middle" fill="#32537B" fontSize="13.5" fontWeight="700" letterSpacing="4">
        {mediterranean}
      </text>
      <text x="1170" y="818" textAnchor="middle" fill="#32537B" fontSize="11.5" fontWeight="700" letterSpacing="2.8">
        {blackSea}
      </text>

      {/* Subtle Atlantic Compass Rose */}
      <g transform="translate(122, 622)" opacity="0.48">
        <circle cx="0" cy="0" r="24" fill="none" stroke="#38BDF8" strokeWidth="1.1" />
        <circle cx="0" cy="0" r="18" fill="none" stroke="#38BDF8" strokeWidth="0.6" strokeDasharray="2 3" />
        <polygon points="0,-22 4.5,-4.5 0,-9 -4.5,-4.5" fill="#38BDF8" />
        <polygon points="0,22 4.5,4.5 0,9 -4.5,4.5" fill="#64748B" />
        <polygon points="22,0 4.5,4.5 9,0 4.5,-4.5" fill="#64748B" />
        <polygon points="-22,0 -4.5,4.5 -9,0 -4.5,-4.5" fill="#64748B" />
        <text x="0" y="-27" textAnchor="middle" fill="#38BDF8" fontSize="10" fontWeight="700">
          N
        </text>
      </g>

      {/* Multi-Band Bathymetric Continental Shelf & Coastal Shoal Relief */}
      <path
        d={STATIC_MAP_GEOMETRY.coastPath}
        fill="none"
        stroke="#081E38"
        strokeWidth="30"
        strokeLinejoin="round"
        strokeLinecap="round"
        strokeOpacity="0.44"
      />
      <path
        d={STATIC_MAP_GEOMETRY.coastPath}
        fill="none"
        stroke="#0C2A4D"
        strokeWidth="16"
        strokeLinejoin="round"
        strokeLinecap="round"
        strokeOpacity="0.52"
      />
      <path
        d={STATIC_MAP_GEOMETRY.coastPath}
        fill="none"
        stroke="#184978"
        strokeWidth="7"
        strokeLinejoin="round"
        strokeLinecap="round"
        strokeOpacity="0.58"
      />

      {/* Curved Sea Strait Crossing Lanes */}
      <g fill="none" pointerEvents="none">
        {STATIC_MAP_GEOMETRY.seaCrossings.map((se) => (
          <g key={se.key}>
            <path
              d={se.d}
              stroke="#082038"
              strokeWidth="4"
              strokeOpacity="0.55"
            />
            <path
              d={se.d}
              stroke="#38BDF8"
              strokeWidth="2"
              strokeDasharray="5 5"
              strokeOpacity="0.62"
            />
            <circle cx={se.x1} cy={se.y1} r="2.6" fill="#7DD3FC" fillOpacity="0.7" />
            <circle cx={se.x2} cy={se.y2} r="2.6" fill="#7DD3FC" fillOpacity="0.7" />
          </g>
        ))}
      </g>
    </g>
  )
);

interface RiverCurve {
  id: string;
  d: string;
  width: number;
}

const STATIC_RIVER_PATHS: RiverCurve[] = [
  // Thames
  {
    id: 'thames',
    width: 1.5,
    d: 'M 445 548 C 448.2 549, 457.5 552.3, 464 554 C 470.5 555.7, 478.3 557.8, 484 558 C 489.7 558.2, 495.7 555.5, 498 555',
  },
  // Seine
  {
    id: 'seine',
    width: 1.8,
    d: 'M 542 724 C 537.7 723, 524.3 720, 516 718 C 507.7 716, 499 717.3, 492 712 C 485 706.7, 479.7 695.7, 474 686 C 468.3 676.3, 462.3 664, 458 654 C 453.7 644, 449.7 630.7, 448 626',
  },
  // Loire
  {
    id: 'loire',
    width: 1.7,
    d: 'M 516 754 C 511.3 751.3, 498 743.3, 488 738 C 478 732.7, 465.7 727, 456 722 C 446.3 717, 437 712, 430 708 C 425 705, 423 704.5, 422 704',
  },
  // Rhône
  {
    id: 'rhone',
    width: 1.8,
    d: 'M 598 734 C 594.3 735.3, 582 737.3, 576 742 C 570 746.7, 565.7 754.3, 562 762 C 558.3 769.7, 556.3 780, 554 788 C 551.7 796, 549 806.3, 548 810',
  },
  // Rhine + Delta Branch
  {
    id: 'rhine',
    width: 2.2,
    d: 'M 614 724 C 612.3 719.7, 606.3 706.7, 604 698 C 601.7 689.3, 597.7 681, 600 672 C 602.3 663, 612.7 653.3, 618 644 C 623.3 634.7, 631.7 625.7, 632 616 C 632.3 606.3, 625.3 594, 620 586 C 614.7 578, 606 572.7, 600 568 C 594 563.3, 586.7 559.7, 584 558',
  },
  {
    id: 'rhine-delta',
    width: 1.2,
    d: 'M 600 568 C 596 562, 591 555, 588 551',
  },
  // Elbe
  {
    id: 'elbe',
    width: 1.9,
    d: 'M 744 656 C 740.7 652, 730.3 640.3, 724 632 C 717.7 623.7, 712.3 614.7, 706 606 C 699.7 597.3, 692.3 588, 686 580 C 679.7 572, 673.3 564, 668 558 C 662.7 552, 656.3 546.3, 654 544',
  },
  // Po
  {
    id: 'po',
    width: 1.7,
    d: 'M 598 778 C 603 777.7, 618.3 776, 628 776 C 637.7 776, 647 777, 656 778 C 665 779, 674.7 780.5, 682 781.5 C 687 782, 692 782, 694 782',
  },
  // Danube + Delta Fork
  {
    id: 'danube',
    width: 2.5,
    d: 'M 632 692 C 638 691.7, 655.7 688.3, 668 690 C 680.3 691.7, 693 697.7, 706 702 C 719 706.3, 732 713.3, 746 716 C 760 718.7, 775.7 716.3, 790 718 C 804.3 719.7, 822.3 718, 832 726 C 841.7 734, 842.3 751.3, 848 766 C 853.7 780.7, 857.7 803.3, 866 814 C 874.3 824.7, 885 831, 898 830 C 911 829, 929.3 815.7, 944 808 C 958.7 800.3, 973 790, 986 784 C 999 778, 1016 774, 1022 772',
  },
  {
    id: 'danube-delta',
    width: 1.3,
    d: 'M 998 780 C 1006 781, 1014 783, 1020 785',
  },
  // Vistula
  {
    id: 'vistula',
    width: 1.9,
    d: 'M 786 664 C 791.3 661.7, 807 656.3, 818 650 C 829 643.7, 844.3 635.3, 852 626 C 859.7 616.7, 864.7 604, 864 594 C 863.3 584, 856.7 574.7, 848 566 C 839.3 557.3, 818 546, 812 542',
  },
  // Tagus
  {
    id: 'tagus',
    width: 1.6,
    d: 'M 352 876 C 346 876, 329 876.7, 316 876 C 303 875.3, 287.3 874.3, 274 872 C 260.7 869.7, 247.7 865, 236 862 C 224.3 859, 209.3 855.3, 204 854',
  },
  // Ebro
  {
    id: 'ebro',
    width: 1.6,
    d: 'M 322 806 C 327 809, 342 817.7, 352 824 C 362 830.3, 373 837.3, 382 844 C 391 850.7, 400 859, 406 864 C 412 869, 416 872.3, 418 874',
  },
  // Dnieper
  {
    id: 'dnieper',
    width: 2.3,
    d: 'M 1084 486 C 1080.3 494, 1067.3 517, 1062 534 C 1056.7 551, 1051 569.7, 1052 588 C 1053 606.3, 1061.3 628, 1068 644 C 1074.7 660, 1085.3 672.7, 1092 684 C 1098.7 695.3, 1108 703.7, 1108 712 C 1108 720.3, 1094.7 730.3, 1092 734',
  },
  // Don
  {
    id: 'don',
    width: 2.0,
    d: 'M 1198 536 C 1204 543, 1223.3 563.3, 1234 578 C 1244.7 592.7, 1258.7 608.3, 1262 624 C 1265.3 639.7, 1259.7 658, 1254 672 C 1248.3 686, 1235.3 699.7, 1228 708 C 1220.7 716.3, 1213 719.7, 1210 722',
  },
  // Volga
  {
    id: 'volga',
    width: 2.6,
    d: 'M 1104 352 C 1112.7 352.7, 1137.3 352.3, 1156 356 C 1174.7 359.7, 1198.3 362.7, 1216 374 C 1233.7 385.3, 1252.7 404.3, 1262 424 C 1271.3 443.7, 1272.7 469.7, 1272 492 C 1271.3 514.3, 1262.7 538.3, 1258 558 C 1253.3 577.7, 1242.7 595.3, 1244 610 C 1245.3 624.7, 1257 636.3, 1266 646 C 1275 655.7, 1292.7 664.3, 1298 668',
  },
  // Kizilirmak
  {
    id: 'kizilirmak',
    width: 1.7,
    d: 'M 1232 914 C 1226 917.7, 1207.3 934.7, 1196 936 C 1184.7 937.3, 1169.7 930.3, 1164 922 C 1158.3 913.7, 1160 896.3, 1162 886 C 1164 875.7, 1173.7 864.3, 1176 860',
  },
  // Nile + Delta Branches
  {
    id: 'nile',
    width: 2.4,
    d: 'M 1064 1228 C 1063 1224.3, 1059.7 1213.3, 1058 1206 C 1056.3 1198.7, 1055 1190.3, 1054 1184 C 1053.5 1179, 1053.8 1175, 1054 1172',
  },
  {
    id: 'nile-delta-east',
    width: 1.3,
    d: 'M 1055 1188 C 1058.5 1182, 1063 1176, 1066 1172',
  },
];

const StaticMountainReliefOverlay = memo(() => (
  <g fill="none" strokeLinecap="round" strokeLinejoin="round" pointerEvents="none">
    {/* Major Cartographic Mountain Ranges: Kjolen, Pyrenees, Alps, Apennines, Carpathians, Balkans, Caucasus, Taurus, Atlas */}
    <path
      d="
        M 728 242 L 736 226 L 744 242 M 706 286 L 714 270 L 722 286 M 684 334 L 692 318 L 700 334
        M 358 806 L 366 792 L 374 806 M 382 812 L 390 798 L 398 812 M 404 820 L 412 806 L 420 820
        M 594 748 L 604 732 L 614 748 M 622 742 L 632 726 L 642 742 M 652 738 L 662 722 L 672 738 M 682 744 L 692 728 L 702 744
        M 664 818 L 673 803 L 682 818 M 688 852 L 697 837 L 706 852 M 710 886 L 719 871 L 728 886
        M 828 696 L 837 681 L 846 696 M 856 710 L 865 695 L 874 710 M 882 736 L 891 721 L 900 736
        M 886 854 L 895 839 L 904 854 M 904 892 L 913 877 L 922 892 M 914 934 L 923 919 L 932 934
        M 1244 776 L 1255 758 L 1266 776 M 1278 796 L 1289 778 L 1300 796 M 1316 814 L 1327 796 L 1338 814
        M 1188 948 L 1198 932 L 1208 948 M 1234 942 L 1244 926 L 1254 942 M 1284 936 L 1294 920 L 1304 936
        M 272 1034 L 281 1019 L 290 1034 M 320 1038 L 329 1023 L 338 1038 M 372 1044 L 381 1029 L 390 1044
      "
      stroke="#08111E"
      strokeOpacity="0.42"
      strokeWidth="3.2"
    />
    <path
      d="
        M 728 242 L 736 226 L 744 242 M 706 286 L 714 270 L 722 286 M 684 334 L 692 318 L 700 334
        M 358 806 L 366 792 L 374 806 M 382 812 L 390 798 L 398 812 M 404 820 L 412 806 L 420 820
        M 594 748 L 604 732 L 614 748 M 622 742 L 632 726 L 642 742 M 652 738 L 662 722 L 672 738 M 682 744 L 692 728 L 702 744
        M 664 818 L 673 803 L 682 818 M 688 852 L 697 837 L 706 852 M 710 886 L 719 871 L 728 886
        M 828 696 L 837 681 L 846 696 M 856 710 L 865 695 L 874 710 M 882 736 L 891 721 L 900 736
        M 886 854 L 895 839 L 904 854 M 904 892 L 913 877 L 922 892 M 914 934 L 923 919 L 932 934
        M 1244 776 L 1255 758 L 1266 776 M 1278 796 L 1289 778 L 1300 796 M 1316 814 L 1327 796 L 1338 814
        M 1188 948 L 1198 932 L 1208 948 M 1234 942 L 1244 926 L 1254 942 M 1284 936 L 1294 920 L 1304 936
        M 272 1034 L 281 1019 L 290 1034 M 320 1038 L 329 1023 L 338 1038 M 372 1044 L 381 1029 L 390 1044
      "
      stroke="#E2E8F0"
      strokeOpacity="0.34"
      strokeWidth="1.35"
    />
  </g>
));

const StaticRiversOverlay = memo(({ simplified = false }: { simplified?: boolean }) => (
  <g fill="none" strokeLinecap="round" strokeLinejoin="round" pointerEvents="none">
    {!simplified &&
      STATIC_RIVER_PATHS.map((river) => (
        <path
          key={`r_sh_${river.id}`}
          d={river.d}
          stroke="#061424"
          strokeOpacity="0.52"
          strokeWidth={river.width + 2.5}
        />
      ))}
    {/* Riverbank Casing */}
    {STATIC_RIVER_PATHS.map((river) => (
      <path
        key={`r_bk_${river.id}`}
        d={river.d}
        stroke="#0B3354"
        strokeOpacity="0.82"
        strokeWidth={river.width + 1.15}
      />
    ))}
    {/* Clear River Water Channel */}
    {STATIC_RIVER_PATHS.map((river) => (
      <path
        key={`r_wt_${river.id}`}
        d={river.d}
        stroke="#38BDF8"
        strokeOpacity="0.86"
        strokeWidth={river.width}
      />
    ))}
    {!simplified &&
      STATIC_RIVER_PATHS.map((river) => (
        <path
          key={`r_fl_${river.id}`}
          d={river.d}
          stroke="#E0F2FE"
          strokeOpacity="0.38"
          strokeWidth={Math.max(0.65, river.width * 0.42)}
          strokeDasharray="6 15"
          className="river-flow-line"
        />
      ))}
  </g>
));

export const StrategicMap: React.FC<StrategicMapProps> = memo(({
  lang,
  learningEnabled,
  gameState,
  mapMode,
  onChangeMapMode,
  selectedProvinceId,
  selectedDivisionIds,
  navalPickSourceId,
  focusProvinceRequest,
  zoomCommandRequest,
  onSelectProvince,
  onOrderMove,
  onPickNavalTarget,
  onCancelNavalPick,
}) => {
  const t = UI_TEXT[lang];
  const containerRef = useRef<HTMLDivElement>(null);
  const viewportRef = useRef<HTMLDivElement>(null);
  const [zoom, setZoom] = useState(1.04);
  const [pan, setPan] = useState({ x: 0, y: 0 });
  const zoomRef = useRef(1.04);
  const panRef = useRef({ x: 0, y: 0 });
  const [isCompactViewport, setIsCompactViewport] = useState<boolean>(() => {
    if (typeof window === 'undefined') return false;
    return window.innerWidth < 768 || window.matchMedia?.('(pointer: coarse)').matches;
  });

  const isLowHardware = useMemo(() => {
    if (typeof navigator === 'undefined') return false;
    const cores = navigator.hardwareConcurrency || 8;
    const mem = (navigator as Navigator & { deviceMemory?: number }).deviceMemory || 8;
    return cores <= 4 || mem <= 4;
  }, []);

  const isLowPowerDevice = isCompactViewport || isLowHardware;

  useEffect(() => {
    const checkViewport = () => {
      const compact =
        window.innerWidth < 768 || Boolean(window.matchMedia?.('(pointer: coarse)').matches);
      setIsCompactViewport(compact);
    };
    window.addEventListener('resize', checkViewport, { passive: true });
    return () => window.removeEventListener('resize', checkViewport);
  }, []);

  const activePointersRef = useRef<Map<number, { x: number; y: number }>>(new Map());
  const suppressClickUntilRef = useRef(0);
  const gestureRef = useRef<{
    mode: 'none' | 'pan' | 'pinch';
    startX: number;
    startY: number;
    origPanX: number;
    origPanY: number;
    origDist: number;
    origZoom: number;
    startMidX: number;
    startMidY: number;
    moved: boolean;
  }>({
    mode: 'none',
    startX: 0,
    startY: 0,
    origPanX: 0,
    origPanY: 0,
    origDist: 1,
    origZoom: 1.04,
    startMidX: 0,
    startMidY: 0,
    moved: false,
  });
  const [hoveredProvinceId, setHoveredProvinceId] = useState<string | null>(null);
  const [capturePulses, setCapturePulses] = useState<
    Array<{ id: string; x: number; y: number; color: string }>
  >([]);
  const prevOwnersRef = useRef<Record<string, string>>({});

  useEffect(() => {
    const prev = prevOwnersRef.current;
    const prevKeys = Object.keys(prev);
    const newlyCaptured: Array<{ id: string; x: number; y: number; color: string }> = [];

    if (prevKeys.length > 0) {
      for (const pid of Object.keys(gameState.provinces)) {
        const prov = gameState.provinces[pid];
        if (prev[pid] && prev[pid] !== prov.ownerId) {
          newlyCaptured.push({
            id: `${pid}_${gameState.day}_${Math.random().toString(36).slice(2, 6)}`,
            x: prov.center[0],
            y: prov.center[1],
            color: gameState.nations[prov.ownerId].borderColor,
          });
        }
      }
    }

    const snapshot: Record<string, string> = {};
    for (const pid of Object.keys(gameState.provinces)) {
      snapshot[pid] = gameState.provinces[pid].ownerId;
    }
    prevOwnersRef.current = snapshot;

    if (newlyCaptured.length > 0) {
      setCapturePulses((cur) => [...cur, ...newlyCaptured].slice(-8));
      const ids = new Set(newlyCaptured.map((c) => c.id));
      const timer = window.setTimeout(() => {
        setCapturePulses((cur) => cur.filter((c) => !ids.has(c.id)));
      }, 720);
      return () => window.clearTimeout(timer);
    }
  }, [gameState.provinces, gameState.nations, gameState.day]);

  const clampPan = (x: number, y: number) => ({
    x: Math.max(-1400, Math.min(1400, x)),
    y: Math.max(-1000, Math.min(1000, y)),
  });

  const clampZoom = (z: number) => Math.min(3.5, Math.max(0.55, Number(z.toFixed(3))));

  const applyViewportTransformDirect = (nextPan: { x: number; y: number }, nextZoom: number) => {
    panRef.current = nextPan;
    zoomRef.current = nextZoom;
    if (viewportRef.current) {
      viewportRef.current.style.transition = 'none';
      viewportRef.current.style.transform = `translate3d(${nextPan.x}px, ${nextPan.y}px, 0) scale(${nextZoom})`;
    }
  };

  const commitViewport = (nextPan: { x: number; y: number }, nextZoom: number) => {
    const p = clampPan(nextPan.x, nextPan.y);
    const z = clampZoom(nextZoom);
    panRef.current = p;
    zoomRef.current = z;
    if (viewportRef.current) {
      viewportRef.current.style.transition = 'transform 260ms cubic-bezier(0.16, 1, 0.3, 1)';
    }
    setPan(p);
    setZoom(z);
  };

  useEffect(() => {
    const handlePointerMove = (e: PointerEvent) => {
      if (!activePointersRef.current.has(e.pointerId)) return;
      activePointersRef.current.set(e.pointerId, { x: e.clientX, y: e.clientY });

      const pointers = Array.from(activePointersRef.current.values());
      const g = gestureRef.current;

      if (pointers.length >= 2 && g.mode === 'pinch') {
        const [p1, p2] = pointers;
        const distNow = Math.max(12, Math.hypot(p2.x - p1.x, p2.y - p1.y));
        const midX = (p1.x + p2.x) / 2;
        const midY = (p1.y + p2.y) / 2;
        const nextZoom = clampZoom(g.origZoom * (distNow / g.origDist));
        const scaleRatio = nextZoom / g.origZoom;

        const rect = containerRef.current?.getBoundingClientRect();
        if (rect) {
          const cx = rect.left + rect.width / 2;
          const cy = rect.top + rect.height / 2;
          const vStartX = g.startMidX - cx;
          const vStartY = g.startMidY - cy;
          const vNowX = midX - cx;
          const vNowY = midY - cy;
          const nextPanX = vNowX - scaleRatio * (vStartX - g.origPanX);
          const nextPanY = vNowY - scaleRatio * (vStartY - g.origPanY);
          applyViewportTransformDirect(clampPan(nextPanX, nextPanY), nextZoom);
        } else {
          applyViewportTransformDirect(panRef.current, nextZoom);
        }
        g.moved = true;
        return;
      }

      if (pointers.length === 1 && g.mode === 'pan') {
        const dx = e.clientX - g.startX;
        const dy = e.clientY - g.startY;
        if (Math.hypot(dx, dy) > 6) {
          g.moved = true;
        }
        applyViewportTransformDirect(clampPan(g.origPanX + dx, g.origPanY + dy), zoomRef.current);
      }
    };

    const handlePointerUp = (e: PointerEvent) => {
      if (!activePointersRef.current.has(e.pointerId)) return;
      activePointersRef.current.delete(e.pointerId);

      const g = gestureRef.current;
      if (g.moved) {
        suppressClickUntilRef.current = Date.now() + 90;
      }

      const remaining = Array.from(activePointersRef.current.values());
      if (remaining.length >= 2) {
        const [p1, p2] = remaining;
        g.mode = 'pinch';
        g.origDist = Math.max(12, Math.hypot(p2.x - p1.x, p2.y - p1.y));
        g.origZoom = zoomRef.current;
        g.origPanX = panRef.current.x;
        g.origPanY = panRef.current.y;
        g.startMidX = (p1.x + p2.x) / 2;
        g.startMidY = (p1.y + p2.y) / 2;
        g.moved = true;
      } else if (remaining.length === 1) {
        const rem = remaining[0];
        g.mode = 'pan';
        g.startX = rem.x;
        g.startY = rem.y;
        g.origPanX = panRef.current.x;
        g.origPanY = panRef.current.y;
        g.moved = true;
      } else {
        const didMove = g.moved;
        g.mode = 'none';
        g.moved = false;
        if (viewportRef.current) {
          viewportRef.current.style.transition = 'transform 260ms cubic-bezier(0.16, 1, 0.3, 1)';
        }
        if (didMove) {
          setPan(panRef.current);
          setZoom(zoomRef.current);
        }
      }
    };

    const handleWindowBlur = () => {
      activePointersRef.current.clear();
      const didMove = gestureRef.current.moved;
      gestureRef.current.mode = 'none';
      gestureRef.current.moved = false;
      if (viewportRef.current) {
        viewportRef.current.style.transition = 'transform 260ms cubic-bezier(0.16, 1, 0.3, 1)';
      }
      if (didMove) {
        setPan(panRef.current);
        setZoom(zoomRef.current);
      }
    };

    window.addEventListener('pointermove', handlePointerMove);
    window.addEventListener('pointerup', handlePointerUp);
    window.addEventListener('pointercancel', handlePointerUp);
    window.addEventListener('blur', handleWindowBlur);
    return () => {
      window.removeEventListener('pointermove', handlePointerMove);
      window.removeEventListener('pointerup', handlePointerUp);
      window.removeEventListener('pointercancel', handlePointerUp);
      window.removeEventListener('blur', handleWindowBlur);
    };
  }, []);

  useEffect(() => {
    if (!focusProvinceRequest) return;
    const targetProv = gameState.provinces[focusProvinceRequest.provinceId];
    const rect = containerRef.current?.getBoundingClientRect();
    if (!targetProv || !rect) return;
    const nextZoom = Math.max(zoomRef.current, 1.35);
    const baseFit = Math.min(rect.width / 1720, rect.height / 1220);
    const nextPanX = (860 - targetProv.center[0]) * baseFit * nextZoom;
    const nextPanY = (610 - targetProv.center[1]) * baseFit * nextZoom;
    commitViewport({ x: nextPanX, y: nextPanY }, nextZoom);
  }, [focusProvinceRequest]);

  useEffect(() => {
    if (!zoomCommandRequest) return;
    if (zoomCommandRequest.action === 'in') {
      commitViewport(panRef.current, zoomRef.current + 0.25);
    } else if (zoomCommandRequest.action === 'out') {
      commitViewport(panRef.current, zoomRef.current - 0.25);
    } else {
      commitViewport({ x: 0, y: 0 }, 1.04);
    }
  }, [zoomCommandRequest]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.ctrlKey || e.metaKey || e.altKey) return;
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement || e.target instanceof HTMLSelectElement) return;
      const step = 48;
      if (e.code === 'ArrowLeft' || e.code === 'KeyA') {
        const next = clampPan(panRef.current.x + step, panRef.current.y);
        panRef.current = next;
        setPan(next);
      } else if (e.code === 'ArrowRight' || e.code === 'KeyD') {
        const next = clampPan(panRef.current.x - step, panRef.current.y);
        panRef.current = next;
        setPan(next);
      } else if (e.code === 'ArrowUp' || e.code === 'KeyW') {
        const next = clampPan(panRef.current.x, panRef.current.y + step);
        panRef.current = next;
        setPan(next);
      } else if (e.code === 'ArrowDown' || e.code === 'KeyS') {
        const next = clampPan(panRef.current.x, panRef.current.y - step);
        panRef.current = next;
        setPan(next);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  const provinceList = useMemo(() => Object.values(gameState.provinces), [gameState.provinces]);

  const supplyMap = useMemo(() => {
    if (mapMode !== 'supply') return null;
    const battleProvSet = new Set(gameState.battles.map((b) => b.provinceId));
    const stationaryCountByProv = new Map<string, number>();
    for (const d of gameState.divisions) {
      if (d.embarkedMissionId) continue;
      stationaryCountByProv.set(d.provinceId, (stationaryCountByProv.get(d.provinceId) || 0) + 1);
    }
    const out: Record<string, SupplyRating> = {};
    for (const prov of provinceList) {
      out[prov.id] = evaluateProvinceSupply(gameState, prov, battleProvSet, stationaryCountByProv);
    }
    return out;
  }, [mapMode, provinceList, gameState.battles, gameState.divisions, gameState.diplomacy]);

  const supplyLinks = useMemo(() => {
    if (mapMode !== 'supply') return [];
    const links: Array<[Province, Province]> = [];
    const seen = new Set<string>();
    for (const prov of provinceList) {
      if (!prov.isCapital && prov.factories < 2 && (prov.supplyHubLevel || 0) === 0) continue;
      for (const nid of prov.neighbors) {
        const adj = gameState.provinces[nid];
        if (!adj) continue;
        const connected =
          adj.ownerId === prov.ownerId ||
          getRelation(gameState, adj.ownerId, prov.ownerId).status === 'alliance';
        if (!connected) continue;
        const key = prov.id < adj.id ? `${prov.id}|${adj.id}` : `${adj.id}|${prov.id}`;
        if (!seen.has(key)) {
          seen.add(key);
          links.push([prov, adj]);
        }
      }
    }
    return links;
  }, [mapMode, provinceList, gameState.provinces, gameState.diplomacy]);

  const supplyBottlenecksCount = useMemo(() => {
    if (!supplyMap) return 0;
    let count = 0;
    for (const info of Object.values(supplyMap)) {
      if (info.isolated || info.tier === 'critical' || info.tier === 'strained') {
        count += 1;
      }
    }
    return count;
  }, [supplyMap]);

  const topPowers = useMemo(() => {
    const vpMap = new Map<string, number>();
    for (const p of provinceList) {
      vpMap.set(p.ownerId, (vpMap.get(p.ownerId) || 0) + p.victoryPoints);
    }
    return Object.values(gameState.nations)
      .filter((n) => !n.eliminated && (vpMap.get(n.id) || 0) > 0)
      .map((n) => ({
        nation: n,
        vp: vpMap.get(n.id) || 0,
      }))
      .sort((a, b) => b.vp - a.vp)
      .slice(0, 3);
  }, [provinceList, gameState.nations]);

  const borderSignature = useMemo(() => {
    let ownerSig = '';
    for (const p of INITIAL_PROVINCES) {
      ownerSig += `${gameState.provinces[p.id]?.ownerId || ''};`;
    }
    let relSig = '';
    for (const key of Object.keys(gameState.diplomacy)) {
      const st = gameState.diplomacy[key]?.status;
      if (st && st !== 'peace') {
        relSig += `${key}:${st};`;
      }
    }
    return `${ownerSig}|${relSig}`;
  }, [gameState.provinces, gameState.diplomacy]);

  const borderLayers = useMemo(() => {
    let internalPath = '';
    let peaceFrontierPath = '';
    let allianceFrontierPath = '';
    let napFrontierPath = '';
    let warFrontierPath = '';

    for (const edge of STATIC_MAP_GEOMETRY.sharedEdges) {
      const ownerA = gameState.provinces[edge.provAId]?.ownerId;
      const ownerB = edge.provBId ? gameState.provinces[edge.provBId]?.ownerId : undefined;
      if (!ownerA || !ownerB || ownerA === ownerB) {
        internalPath += edge.segment;
        continue;
      }
      const rel = getRelation(gameState, ownerA, ownerB).status;
      if (rel === 'war') {
        warFrontierPath += edge.segment;
      } else if (rel === 'alliance') {
        allianceFrontierPath += edge.segment;
      } else if (rel === 'nap') {
        napFrontierPath += edge.segment;
      } else {
        peaceFrontierPath += edge.segment;
      }
    }

    return {
      coastPath: STATIC_MAP_GEOMETRY.coastPath,
      internalPath,
      peaceFrontierPath,
      allianceFrontierPath,
      napFrontierPath,
      warFrontierPath,
    };
  }, [borderSignature]);

  const { stationaryByProv, anyDivProvSet, movingLines, movingGroups } = useMemo(() => {
    const statMap = new Map<string, Division[]>();
    const anySet = new Set<string>();
    const lines: Array<{
      id: string;
      x1: number;
      y1: number;
      x2: number;
      y2: number;
      isAttack: boolean;
    }> = [];
    const grouped = new Map<
      string,
      {
        key: string;
        ownerId: string;
        from: Province;
        to: Province;
        ratio: number;
        count: number;
        unitKind: 'armor' | 'artillery' | 'infantry';
        minOrg: number;
        minHp: number;
        isAttack: boolean;
      }
    >();

    for (const div of gameState.divisions) {
      if (div.embarkedMissionId) continue;
      anySet.add(div.provinceId);
      if (!div.moveOrder) {
        const list = statMap.get(div.provinceId);
        if (list) list.push(div);
        else statMap.set(div.provinceId, [div]);
        continue;
      }

      const from = gameState.provinces[div.moveOrder.originProvinceId];
      const to = gameState.provinces[div.moveOrder.targetProvinceId];
      if (!from || !to) continue;

      const isAttack =
        to.ownerId !== div.ownerId &&
        getRelation(gameState, div.ownerId, to.ownerId).status === 'war';

      lines.push({
        id: div.id,
        x1: from.center[0],
        y1: from.center[1],
        x2: to.center[0],
        y2: to.center[1],
        isAttack,
      });

      const key = `${div.ownerId}|${from.id}|${to.id}`;
      const ratio = Math.min(
        0.92,
        Math.max(0.14, div.moveOrder.progress / Math.max(1, div.moveOrder.totalDays))
      );
      const existing = grouped.get(key);
      if (existing) {
        existing.count += 1;
        if (div.type === 'armor') existing.unitKind = 'armor';
        else if (div.type === 'artillery' && existing.unitKind !== 'armor') existing.unitKind = 'artillery';
        existing.minOrg = Math.min(existing.minOrg, div.org);
        existing.minHp = Math.min(existing.minHp, div.hp);
        existing.ratio = Math.max(existing.ratio, ratio);
      } else {
        grouped.set(key, {
          key,
          ownerId: div.ownerId,
          from,
          to,
          ratio,
          count: 1,
          unitKind: div.type,
          minOrg: div.org,
          minHp: div.hp,
          isAttack,
        });
      }
    }

    return {
      stationaryByProv: statMap,
      anyDivProvSet: anySet,
      movingLines: lines,
      movingGroups: Array.from(grouped.values()),
    };
  }, [gameState.divisions, gameState.provinces, gameState.diplomacy]);

  const battleByProv = useMemo(() => {
    const map = new Map<string, Battle>();
    for (const b of gameState.battles) {
      map.set(b.provinceId, b);
    }
    return map;
  }, [gameState.battles]);

  const shipsByProv = useMemo(() => {
    const map = new Map<string, number>();
    for (const ship of gameState.ships || []) {
      map.set(ship.provinceId, (map.get(ship.provinceId) || 0) + 1);
    }
    return map;
  }, [gameState.ships]);

  const selectedProv = selectedProvinceId ? gameState.provinces[selectedProvinceId] : null;
  const canOperateFromSelected = Boolean(
    selectedProv &&
      (selectedProv.ownerId === gameState.playerNationId ||
        getRelation(gameState, gameState.playerNationId, selectedProv.ownerId).status === 'alliance')
  );
  const playerCanCommandSelected = Boolean(
    canOperateFromSelected &&
      selectedProv &&
      gameState.divisions.some(
        (d) =>
          d.provinceId === selectedProv.id &&
          d.ownerId === gameState.playerNationId &&
          (selectedDivisionIds.length === 0 || selectedDivisionIds.includes(d.id))
      )
  );

  const hoverPreview: BattlePreview | null = useMemo(() => {
    if (
      !playerCanCommandSelected ||
      !selectedProv ||
      !hoveredProvinceId ||
      hoveredProvinceId === selectedProv.id ||
      !selectedProv.neighbors.includes(hoveredProvinceId)
    ) {
      return null;
    }
    return calculateBattlePreview(
      gameState,
      selectedProv.id,
      hoveredProvinceId,
      selectedDivisionIds,
      gameState.playerNationId
    );
  }, [playerCanCommandSelected, selectedProv, hoveredProvinceId, selectedDivisionIds, gameState]);

  const handleProvinceClick = (prov: Province) => {
    if (gestureRef.current.moved || Date.now() < suppressClickUntilRef.current) return;

    if (navalPickSourceId && onPickNavalTarget) {
      const isEligibleCoast =
        prov.id !== navalPickSourceId &&
        isCoastalProvince(prov.id) &&
        (prov.ownerId === gameState.playerNationId ||
          getRelation(gameState, gameState.playerNationId, prov.ownerId).status === 'alliance' ||
          getRelation(gameState, gameState.playerNationId, prov.ownerId).status === 'war');
      if (isEligibleCoast) {
        soundFx.navalOrder();
        onPickNavalTarget(prov.id);
        return;
      }
      if (onCancelNavalPick) {
        onCancelNavalPick();
      }
    }

    if (
      playerCanCommandSelected &&
      selectedProv &&
      prov.id !== selectedProv.id &&
      selectedProv.neighbors.includes(prov.id)
    ) {
      const preview = calculateBattlePreview(
        gameState,
        selectedProv.id,
        prov.id,
        selectedDivisionIds,
        gameState.playerNationId
      );
      if (preview.canAttack) {
        soundFx.order();
        onOrderMove(selectedProv.id, prov.id);
        return;
      }
    }

    soundFx.click();
    onSelectProvince(prov.id);
  };

  const handleWheel = (e: React.WheelEvent) => {
    const oldZoom = zoomRef.current;
    const factor = e.deltaY < 0 ? 1.14 : 1 / 1.14;
    const nextZoom = clampZoom(oldZoom * factor);
    if (nextZoom === oldZoom) return;

    const rect = containerRef.current?.getBoundingClientRect();
    if (rect) {
      const cx = rect.left + rect.width / 2;
      const cy = rect.top + rect.height / 2;
      const vx = e.clientX - cx;
      const vy = e.clientY - cy;
      const ratio = nextZoom / oldZoom;
      const nextPan = clampPan(
        vx - ratio * (vx - panRef.current.x),
        vy - ratio * (vy - panRef.current.y)
      );
      panRef.current = nextPan;
      zoomRef.current = nextZoom;
      setPan(nextPan);
      setZoom(nextZoom);
    } else {
      zoomRef.current = nextZoom;
      setZoom(nextZoom);
    }
  };

  const handleFocusCapital = () => {
    const player = gameState.nations[gameState.playerNationId];
    const capProv =
      (player.capitalProvinceId && gameState.provinces[player.capitalProvinceId]) ||
      Object.values(gameState.provinces).find((p) => p.ownerId === gameState.playerNationId);
    const rect = containerRef.current?.getBoundingClientRect();
    if (!capProv || !rect) return;
    soundFx.click();
    const nextZoom = Math.max(zoomRef.current, 1.25);
    const baseFit = Math.min(rect.width / 1720, rect.height / 1220);
    const nextPanX = (860 - capProv.center[0]) * baseFit * nextZoom;
    const nextPanY = (610 - capProv.center[1]) * baseFit * nextZoom;
    commitViewport({ x: nextPanX, y: nextPanY }, nextZoom);
  };

  const handlePointerDown = (e: React.PointerEvent) => {
    if (e.pointerType === 'mouse' && e.button !== 0) return;

    activePointersRef.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
    const pointers = Array.from(activePointersRef.current.values());

    if (pointers.length >= 2) {
      const [p1, p2] = pointers;
      gestureRef.current = {
        mode: 'pinch',
        startX: 0,
        startY: 0,
        origPanX: panRef.current.x,
        origPanY: panRef.current.y,
        origDist: Math.max(12, Math.hypot(p2.x - p1.x, p2.y - p1.y)),
        origZoom: zoomRef.current,
        startMidX: (p1.x + p2.x) / 2,
        startMidY: (p1.y + p2.y) / 2,
        moved: true,
      };
      if (viewportRef.current) {
        viewportRef.current.style.transition = 'none';
      }
      return;
    }

    gestureRef.current = {
      mode: 'pan',
      startX: e.clientX,
      startY: e.clientY,
      origPanX: panRef.current.x,
      origPanY: panRef.current.y,
      origDist: 1,
      origZoom: zoomRef.current,
      startMidX: e.clientX,
      startMidY: e.clientY,
      moved: false,
    };
  };

  const hoveredProv = hoveredProvinceId ? gameState.provinces[hoveredProvinceId] : null;
  const hoveredOwnerName = hoveredProv
    ? lang === 'ru'
      ? NATION_TEXT_RU[hoveredProv.ownerId]?.name || gameState.nations[hoveredProv.ownerId]?.name || hoveredProv.ownerId
      : gameState.nations[hoveredProv.ownerId]?.name || hoveredProv.ownerId
    : '';
  const hoveredSupply = hoveredProv
    ? supplyMap
      ? supplyMap[hoveredProv.id]
      : mapMode === 'supply'
        ? evaluateProvinceSupply(gameState, hoveredProv)
        : null
    : null;
  const hoveredBattle = hoveredProv ? battleByProv.get(hoveredProv.id) || null : null;

  const translateBlockedReason = (reason?: string) => {
    if (!reason) return '';
    if (lang === 'en') return reason;
    if (reason === 'Not adjacent') return t.reasonNotAdjacent;
    if (reason === 'No divisions available') return t.reasonNoDivisions;
    if (reason === 'Allied territory (can move through)') return t.reasonAlliedMove;
    if (reason === 'Non-Aggression Pact active') return t.reasonNap;
    if (reason === 'Declare war in Diplomacy first') return t.reasonNeedWar;
    return reason;
  };

  return (
    <div
      ref={containerRef}
      onWheel={handleWheel}
      onPointerDown={handlePointerDown}
      className="relative h-full w-full overflow-hidden bg-[#071322] select-none touch-none cursor-grab active:cursor-grabbing"
    >
      {/* Bathymetric Cartographic Backdrop */}
      <div
        className="pointer-events-none absolute inset-0 opacity-45"
        style={{
          backgroundImage:
            'radial-gradient(circle at 46% 42%, rgba(30, 96, 145, 0.34), rgba(6, 17, 32, 0.92) 74%)',
        }}
      />

      {/* Interactive Pan/Zoom Map Viewport */}
      <div
        ref={viewportRef}
        className="flex h-full w-full items-center justify-center will-change-transform"
        style={{
          transform:
            gestureRef.current.mode !== 'none'
              ? `translate3d(${panRef.current.x}px, ${panRef.current.y}px, 0) scale(${zoomRef.current})`
              : `translate3d(${pan.x}px, ${pan.y}px, 0) scale(${zoom})`,
          transition:
            gestureRef.current.mode !== 'none'
              ? 'none'
              : 'transform 260ms cubic-bezier(0.16, 1, 0.3, 1)',
        }}
      >
        <svg
          viewBox="0 0 1720 1265"
          shapeRendering={isLowPowerDevice ? 'optimizeSpeed' : 'geometricPrecision'}
          className="h-full w-full overflow-visible"
        >
          <defs>
            <marker
              id="arrow-friendly"
              markerWidth="7"
              markerHeight="7"
              refX="5"
              refY="3.5"
              orient="auto"
            >
              <polygon points="0 0, 7 3.5, 0 7" fill="#34D399" />
            </marker>
            <marker
              id="arrow-attack"
              markerWidth="7"
              markerHeight="7"
              refX="5"
              refY="3.5"
              orient="auto"
            >
              <polygon points="0 0, 7 3.5, 0 7" fill="#F87171" />
            </marker>
            <marker
              id="arrow-preview"
              markerWidth="8"
              markerHeight="8"
              refX="6"
              refY="4"
              orient="auto"
            >
              <polygon points="0 0, 8 4, 0 8" fill="#FBBF24" />
            </marker>

            {/* Terrain Relief Gradients */}
            <linearGradient id="grad-terrain-plains" x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stopColor="#68975A" />
              <stop offset="100%" stopColor="#3F6838" />
            </linearGradient>
            <linearGradient id="grad-terrain-forest" x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stopColor="#2D6F4B" />
              <stop offset="100%" stopColor="#163F2A" />
            </linearGradient>
            <linearGradient id="grad-terrain-mountains" x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stopColor="#7C899E" />
              <stop offset="55%" stopColor="#586375" />
              <stop offset="100%" stopColor="#3E4756" />
            </linearGradient>
            <linearGradient id="grad-terrain-urban" x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stopColor="#B38D52" />
              <stop offset="100%" stopColor="#74572D" />
            </linearGradient>
            <linearGradient id="grad-terrain-coastal" x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stopColor="#388996" />
              <stop offset="100%" stopColor="#1B5560" />
            </linearGradient>

            {/* Cartographic Terrain Patterns */}
            <pattern id="pat-terrain-plains" width="24" height="16" patternUnits="userSpaceOnUse">
              <path
                d="M0 10 Q6 6 12 10 T24 10"
                fill="none"
                stroke="#9ED28E"
                strokeOpacity="0.16"
                strokeWidth="0.9"
              />
            </pattern>
            <pattern id="pat-terrain-forest" width="18" height="18" patternUnits="userSpaceOnUse">
              <circle cx="5" cy="6" r="2.2" fill="#0B2919" fillOpacity="0.34" />
              <circle cx="14" cy="14" r="2.6" fill="#5FC08A" fillOpacity="0.15" />
              <circle cx="13" cy="5" r="1.5" fill="#0B2919" fillOpacity="0.25" />
            </pattern>
            <pattern id="pat-terrain-mountains" width="22" height="16" patternUnits="userSpaceOnUse">
              <path
                d="M2 14 L8 4 L14 14 M11 14 L16 6 L21 14"
                fill="none"
                stroke="#E2E8F0"
                strokeOpacity="0.24"
                strokeWidth="1.1"
                strokeLinejoin="round"
              />
            </pattern>
            <pattern id="pat-terrain-urban" width="16" height="16" patternUnits="userSpaceOnUse">
              <rect x="2" y="2" width="4" height="4" fill="#FDE68A" fillOpacity="0.16" />
              <rect x="9" y="3" width="5" height="3" fill="#1E1B18" fillOpacity="0.24" />
              <rect x="4" y="9" width="5" height="4" fill="#FDE68A" fillOpacity="0.13" />
            </pattern>
            <pattern id="pat-terrain-coastal" width="22" height="14" patternUnits="userSpaceOnUse">
              <path
                d="M0 7 Q5.5 3.5 11 7 T22 7"
                fill="none"
                stroke="#A5F3FC"
                strokeOpacity="0.2"
                strokeWidth="1"
              />
            </pattern>

            {/* Logistics Supply Gradients */}
            <linearGradient id="grad-supply-surplus" x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stopColor="#14B8A6" />
              <stop offset="100%" stopColor="#0E7490" />
            </linearGradient>
            <linearGradient id="grad-supply-adequate" x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stopColor="#22C55E" />
              <stop offset="100%" stopColor="#166534" />
            </linearGradient>
            <linearGradient id="grad-supply-strained" x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stopColor="#D97706" />
              <stop offset="100%" stopColor="#92400E" />
            </linearGradient>
            <linearGradient id="grad-supply-critical" x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stopColor="#DC2626" />
              <stop offset="100%" stopColor="#7F1D1D" />
            </linearGradient>
            <radialGradient id="supply-hub-aura" cx="50%" cy="50%" r="50%">
              <stop offset="0%" stopColor="#38BDF8" stopOpacity="0.48" />
              <stop offset="60%" stopColor="#0EA5E9" stopOpacity="0.16" />
              <stop offset="100%" stopColor="#0EA5E9" stopOpacity="0" />
            </radialGradient>
          </defs>

          <StaticMapUnderlay
            atlantic={t.atlantic}
            norwegianSea={t.norwegianSea}
            northSea={t.northSea}
            baltic={t.baltic}
            mediterranean={t.mediterranean}
            blackSea={t.blackSea}
          />

          {/* Province Fills */}
          {provinceList.map((prov) => {
            const owner = gameState.nations[prov.ownerId];
            const isSelected = selectedProvinceId === prov.id;
            const isHovered = hoveredProvinceId === prov.id;
            const supplyInfo = supplyMap?.[prov.id];
            const terrainColors = TERRAIN_MAP_COLORS[prov.terrain];

            const baseFill =
              mapMode === 'terrain'
                ? `url(#grad-terrain-${prov.terrain})`
                : mapMode === 'supply' && supplyInfo
                  ? `url(#grad-supply-${supplyInfo.tier})`
                  : owner.color;

            const baseStroke =
              mapMode === 'terrain'
                ? terrainColors.contour
                : mapMode === 'supply' && supplyInfo
                  ? supplyInfo.fill
                  : owner.color;

            return (
              <g
                key={prov.id}
                onPointerEnter={(e) => {
                  if (e.pointerType !== 'touch') setHoveredProvinceId(prov.id);
                }}
                onPointerLeave={() => setHoveredProvinceId((cur) => (cur === prov.id ? null : cur))}
                onClick={() => handleProvinceClick(prov)}
                className="cursor-pointer"
              >
                <polygon
                  points={prov.polygon}
                  fill={baseFill}
                  fillOpacity={isSelected ? 0.98 : isHovered ? 0.94 : 0.9}
                  stroke={baseStroke}
                  strokeWidth="0.7"
                  strokeLinejoin="round"
                />

                {mapMode === 'political' && (
                  <polygon
                    points={prov.polygon}
                    fill={TERRAIN_INFO[prov.terrain].fillTint}
                    pointerEvents="none"
                  />
                )}

                {mapMode === 'terrain' && !isLowPowerDevice && (
                  <>
                    <polygon
                      points={prov.polygon}
                      fill={`url(#pat-terrain-${prov.terrain})`}
                      pointerEvents="none"
                    />
                    <polygon
                      points={prov.polygon}
                      fill="none"
                      stroke="#060E1A"
                      strokeOpacity="0.28"
                      strokeWidth="3"
                      strokeLinejoin="round"
                      pointerEvents="none"
                    />
                    <polygon
                      points={prov.polygon}
                      fill="none"
                      stroke={terrainColors.stroke}
                      strokeOpacity="0.45"
                      strokeWidth="1.25"
                      strokeLinejoin="round"
                      pointerEvents="none"
                    />
                  </>
                )}

                {mapMode === 'supply' && supplyInfo?.isolated && (
                  <polygon
                    points={prov.polygon}
                    fill="none"
                    stroke="#FCA5A5"
                    strokeOpacity="0.75"
                    strokeWidth="2"
                    strokeDasharray="3 3"
                    pointerEvents="none"
                  />
                )}

                {battleByProv.has(prov.id) && (
                  <polygon
                    points={prov.polygon}
                    fill="#EF4444"
                    fillOpacity="0.16"
                    stroke="#FBBF24"
                    strokeWidth="1.6"
                    strokeOpacity="0.75"
                    strokeDasharray="4 3"
                    pointerEvents="none"
                  />
                )}
              </g>
            );
          })}

          {mapMode === 'terrain' && <StaticRiversOverlay simplified={isLowPowerDevice} />}
          {mapMode === 'terrain' && <StaticMountainReliefOverlay />}

          {/* Brushed Cartographic Borders (merged paths for instant rendering) */}
          <g fill="none" strokeLinecap="round" strokeLinejoin="round" pointerEvents="none">
            <path
              d={borderLayers.internalPath}
              stroke="#0A1422"
              strokeWidth="1.05"
              strokeDasharray="3 3"
              strokeOpacity="0.56"
            />
            <path d={borderLayers.coastPath} stroke="#081321" strokeWidth="2.7" />
            <path d={borderLayers.coastPath} stroke="#7DD3FC" strokeOpacity="0.22" strokeWidth="0.95" />
            <path d={borderLayers.peaceFrontierPath} stroke="#040811" strokeWidth="3.6" />
            <path
              d={borderLayers.peaceFrontierPath}
              stroke="#CBD5E1"
              strokeOpacity="0.48"
              strokeWidth="1.05"
            />
            {borderLayers.allianceFrontierPath && (
              <>
                <path d={borderLayers.allianceFrontierPath} stroke="#040811" strokeWidth="3.8" />
                <path
                  d={borderLayers.allianceFrontierPath}
                  stroke="#34D399"
                  strokeOpacity="0.72"
                  strokeWidth="1.4"
                />
              </>
            )}
            {borderLayers.napFrontierPath && (
              <>
                <path d={borderLayers.napFrontierPath} stroke="#040811" strokeWidth="3.6" />
                <path
                  d={borderLayers.napFrontierPath}
                  stroke="#38BDF8"
                  strokeOpacity="0.65"
                  strokeWidth="1.35"
                  strokeDasharray="4 4"
                />
              </>
            )}
            {borderLayers.warFrontierPath && (
              <>
                <path d={borderLayers.warFrontierPath} stroke="#040811" strokeWidth="4.4" />
                {!isLowPowerDevice && (
                  <path
                    d={borderLayers.warFrontierPath}
                    stroke="#EF4444"
                    strokeOpacity="0.35"
                    strokeWidth="5.2"
                  />
                )}
                <path
                  d={borderLayers.warFrontierPath}
                  stroke="#F87171"
                  strokeWidth="2.1"
                  strokeDasharray="5 3"
                />
              </>
            )}
          </g>

          {/* Active Selection, Move/Attack Target & Naval Pick Highlights */}
          <g fill="none" strokeLinejoin="round" pointerEvents="none">
            {(() => {
              const candidateIds = new Set<string>();
              if (selectedProv) {
                candidateIds.add(selectedProv.id);
                if (playerCanCommandSelected) {
                  for (const nid of selectedProv.neighbors) candidateIds.add(nid);
                }
              }
              if (navalPickSourceId) {
                candidateIds.add(navalPickSourceId);
                for (const p of provinceList) {
                  if (p.id !== navalPickSourceId && isCoastalProvince(p.id)) {
                    const rel =
                      p.ownerId === gameState.playerNationId
                        ? 'self'
                        : getRelation(gameState, gameState.playerNationId, p.ownerId).status;
                    if (rel === 'self' || rel === 'alliance' || rel === 'war') {
                      candidateIds.add(p.id);
                    }
                  }
                }
              }
              if (hoveredProvinceId) candidateIds.add(hoveredProvinceId);

              const items: React.ReactNode[] = [];
              for (const pid of candidateIds) {
                const prov = gameState.provinces[pid];
                if (!prov) continue;
                const isSelected = selectedProvinceId === prov.id;
                const isNavalSource = navalPickSourceId === prov.id;
                const isHovered = hoveredProvinceId === prov.id;
                const isNeighborOfSelected =
                  Boolean(selectedProv) &&
                  selectedProv?.id !== prov.id &&
                  selectedProv?.neighbors.includes(prov.id);

                const relToPlayer =
                  prov.ownerId !== gameState.playerNationId
                    ? getRelation(gameState, gameState.playerNationId, prov.ownerId).status
                    : 'self';

                const isNavalTargetCandidate =
                  Boolean(navalPickSourceId) &&
                  prov.id !== navalPickSourceId &&
                  isCoastalProvince(prov.id) &&
                  (relToPlayer === 'self' || relToPlayer === 'alliance' || relToPlayer === 'war');

                const canOrderHere =
                  Boolean(playerCanCommandSelected) &&
                  !navalPickSourceId &&
                  isNeighborOfSelected &&
                  (prov.ownerId === gameState.playerNationId ||
                    relToPlayer === 'war' ||
                    relToPlayer === 'alliance');

                if (!isSelected && !isNavalSource && !isHovered && !canOrderHere && !isNavalTargetCandidate) {
                  continue;
                }

                let strokeColor = '#E2E8F0';
                let strokeWidth = 2.4;

                if (isNavalSource || isSelected) {
                  strokeColor = '#FBBF24';
                  strokeWidth = 3.4;
                } else if (isNavalTargetCandidate) {
                  strokeColor = relToPlayer === 'war' ? '#F87171' : '#22D3EE';
                  strokeWidth = isHovered ? 3.4 : 2.5;
                } else if (canOrderHere && isHovered) {
                  strokeColor = relToPlayer === 'war' ? '#F87171' : '#34D399';
                  strokeWidth = 3.0;
                } else if (isHovered) {
                  strokeColor = '#E2E8F0';
                  strokeWidth = 2.4;
                } else if (canOrderHere) {
                  strokeColor = relToPlayer === 'war' ? '#EF4444' : '#10B981';
                  strokeWidth = 2.3;
                }

                items.push(
                  <polygon
                    key={`hl_${prov.id}`}
                    points={prov.polygon}
                    stroke={strokeColor}
                    strokeWidth={strokeWidth}
                  />
                );
              }
              return items;
            })()}
          </g>

          {/* Province Labels, Capital Stars, Division Counters with ORG Bars & Battle Clash Dials */}
          <g pointerEvents="none">
            {provinceList.map((prov) => {
              const owner = gameState.nations[prov.ownerId];
              const supplyInfo = supplyMap?.[prov.id];
              const stationaryDivs = stationaryByProv.get(prov.id);
              const hasAnyDivs = anyDivProvSet.has(prov.id);
              const activeBattle = battleByProv.get(prov.id);
              const provDisplayName = getProvinceName(prov.id, prov.name, lang);

              let minOrg = 100;
              let minHp = 100;
              let maxPlanning = 0;
              let primaryUnitType: 'armor' | 'artillery' | 'infantry' = 'infantry';
              if (stationaryDivs && stationaryDivs.length > 0) {
                for (const d of stationaryDivs) {
                  if (d.org < minOrg) minOrg = d.org;
                  if (d.hp < minHp) minHp = d.hp;
                  if ((d.planningBonus || 0) > maxPlanning) maxPlanning = d.planningBonus || 0;
                  if (d.type === 'armor') primaryUnitType = 'armor';
                  else if (d.type === 'artillery' && primaryUnitType !== 'armor') {
                    primaryUnitType = 'artillery';
                  }
                }
              }
              const hpColor = minHp >= 70 ? '#22C55E' : minHp >= 40 ? '#F59E0B' : '#EF4444';
              const orgColor = minOrg >= 70 ? '#38BDF8' : minOrg >= 40 ? '#FBBF24' : '#FB7185';

              let subLabel = '';
              if (mapMode === 'terrain') {
                const defPct = Math.round(TERRAIN_INFO[prov.terrain].defenseMod * 100);
                const days = TERRAIN_INFO[prov.terrain].moveDays;
                subLabel = `${defPct > 0 ? `+${defPct}% ` : ''}${t.defShort} · ${days}${lang === 'ru' ? 'д' : 'd'}`;
              } else if (mapMode === 'supply' && supplyInfo) {
                subLabel = `${t.supplyScoreLabel} ${supplyInfo.score}${supplyInfo.isolated ? ` · ${t.isolatedTag}` : prov.factories > 0 ? ` · ${prov.factories} FAC` : ''}`;
              } else {
                subLabel = [
                  prov.factories > 0 ? `${prov.factories} FAC` : '',
                  prov.fortLevel > 0 ? `FORT ${prov.fortLevel}` : '',
                  (prov.supplyHubLevel || 0) > 0 ? `HUB ${prov.supplyHubLevel}` : '',
                  (prov.radarLevel || 0) > 0 ? `RAD ${prov.radarLevel}` : '',
                ]
                  .filter(Boolean)
                  .join(' · ');
              }

              return (
                <g key={`lbl_${prov.id}`}>
                  {prov.isCapital && (
                    <g transform={`translate(${prov.center[0]}, ${prov.center[1] - 28})`}>
                      <circle cx="0" cy="0" r="8" fill="#0F172A" stroke="#FBBF24" strokeWidth="1.2" />
                      <polygon
                        points="0,-5 1.4,-1.5 5.2,-1.5 2.1,0.9 3.3,4.6 0,2.4 -3.3,4.6 -2.1,0.9 -5.2,-1.5 -1.4,-1.5"
                        fill="#FBBF24"
                      />
                    </g>
                  )}

                  <text
                    x={prov.center[0]}
                    y={prov.center[1] - 12}
                    textAnchor="middle"
                    fill="#F8FAFC"
                    stroke="#060B14"
                    strokeWidth="4"
                    paintOrder="stroke"
                    fontSize="12"
                    fontWeight="700"
                  >
                    {provDisplayName}
                  </text>

                  {subLabel && (!isCompactViewport || zoom >= 1.08 || selectedProvinceId === prov.id) && (
                    <text
                      x={prov.center[0]}
                      y={prov.center[1] + 29}
                      textAnchor="middle"
                      fill={mapMode === 'supply' ? '#E0F2FE' : '#CBD5E1'}
                      stroke="#060B14"
                      strokeWidth="2.8"
                      paintOrder="stroke"
                      fontSize="9.5"
                      fontWeight="600"
                    >
                      {subLabel}
                    </text>
                  )}

                  {stationaryDivs && stationaryDivs.length > 0 && (
                    <g transform={`translate(${prov.center[0] - 31}, ${prov.center[1] - 6})`}>
                      <rect
                        x="0"
                        y="0"
                        width="62"
                        height="25"
                        rx="4"
                        fill="#0A1220"
                        fillOpacity="0.96"
                        stroke={owner.borderColor}
                        strokeWidth="1.7"
                      />
                      {/* NATO-Inspired Unit Type Steel Emblem */}
                      <rect
                        x="2"
                        y="2"
                        width="16"
                        height="15"
                        rx="2"
                        fill={owner.color}
                        fillOpacity="0.48"
                        stroke={owner.borderColor}
                        strokeWidth="0.9"
                      />
                      {primaryUnitType === 'armor' ? (
                        <rect
                          x="5.5"
                          y="6"
                          width="9"
                          height="7"
                          rx="3.2"
                          fill="none"
                          stroke="#F8FAFC"
                          strokeWidth="1.3"
                        />
                      ) : primaryUnitType === 'artillery' ? (
                        <circle cx="10" cy="9.5" r="2.7" fill="#F8FAFC" />
                      ) : (
                        <path
                          d="M 5.5 5.5 L 14.5 13.5 M 14.5 5.5 L 5.5 13.5"
                          stroke="#F8FAFC"
                          strokeWidth="1.3"
                          strokeLinecap="round"
                        />
                      )}
                      {maxPlanning >= 12 && (
                        <circle
                          cx="57.5"
                          cy="4.5"
                          r="2.3"
                          fill="#FBBF24"
                          stroke="#0A1220"
                          strokeWidth="0.8"
                        />
                      )}
                      <text
                        x="39"
                        y="13.5"
                        textAnchor="middle"
                        fill="#F8FAFC"
                        fontSize="11"
                        fontWeight="700"
                        fontFamily="JetBrains Mono, monospace"
                      >
                        {stationaryDivs.length}{' '}
                        {primaryUnitType === 'armor'
                          ? 'TNK'
                          : primaryUnitType === 'artillery'
                            ? 'ART'
                            : 'DIV'}
                      </text>
                      {/* Dual HOI4-style HP (Top) & ORG (Bottom) Micro-Bars */}
                      <rect x="2" y="18.2" width="58" height="2" rx="0.8" fill="#1E293B" />
                      <rect
                        x="2"
                        y="18.2"
                        width={Math.max(4, Math.round((minHp / 100) * 58))}
                        height="2"
                        rx="0.8"
                        fill={hpColor}
                      />
                      <rect x="2" y="21.2" width="58" height="2" rx="0.8" fill="#1E293B" />
                      <rect
                        x="2"
                        y="21.2"
                        width={Math.max(4, Math.round((minOrg / 100) * 58))}
                        height="2"
                        rx="0.8"
                        fill={orgColor}
                      />
                    </g>
                  )}

                  {(!stationaryDivs || stationaryDivs.length === 0) && hasAnyDivs && (
                    <g
                      transform={`translate(${prov.center[0] - 20}, ${prov.center[1] - 4})`}
                      opacity="0.55"
                    >
                      <rect
                        x="0"
                        y="0"
                        width="40"
                        height="18"
                        rx="3.5"
                        fill="#0F172A"
                        stroke={owner.borderColor}
                        strokeWidth="1"
                        strokeDasharray="2 2"
                      />
                      <text
                        x="20"
                        y="12.5"
                        textAnchor="middle"
                        fill="#CBD5E1"
                        fontSize="9.5"
                        fontFamily="JetBrains Mono, monospace"
                      >
                        MOV
                      </text>
                    </g>
                  )}

                  {(shipsByProv.get(prov.id) || 0) > 0 && (
                    <g
                      transform={`translate(${prov.center[0] + (prov.isCapital ? 14 : -17)}, ${
                        prov.center[1] - 34
                      })`}
                    >
                      <rect
                        x="0"
                        y="0"
                        width="34"
                        height="15"
                        rx="3.5"
                        fill="#082F49"
                        fillOpacity="0.94"
                        stroke="#38BDF8"
                        strokeWidth="1.1"
                      />
                      <text
                        x="17"
                        y="10.8"
                        textAnchor="middle"
                        fill="#E0F2FE"
                        fontSize="9"
                        fontWeight="700"
                        fontFamily="JetBrains Mono, monospace"
                      >
                        ⚓{shipsByProv.get(prov.id)}
                      </text>
                    </g>
                  )}

                  {activeBattle && (() => {
                    const atkNation = gameState.nations[activeBattle.attackerNationId];
                    const defNation = gameState.nations[activeBattle.defenderNationId];
                    const pct = Math.max(0, Math.min(100, Math.round(activeBattle.progress)));
                    const barW = 76;
                    const atkW = Math.max(3, Math.min(barW - 3, Math.round((pct / 100) * barW)));
                    const clashX = prov.center[0];
                    const clashY = prov.center[1] - (prov.isCapital ? 48 : 34);
                    const flankCount = activeBattle.originProvinceIds.length;
                    const momentum = Math.round(activeBattle.momentum || 0);
                    return (
                      <g>
                        {/* Pulsing shockwave ring + spark epicenter at province battle center */}
                        {!isLowPowerDevice && (
                          <circle
                            cx={prov.center[0]}
                            cy={prov.center[1]}
                            r="22"
                            fill="none"
                            stroke="#F59E0B"
                            strokeWidth="2.2"
                            className="battle-pulse-ring"
                          />
                        )}
                        <circle
                          cx={prov.center[0]}
                          cy={prov.center[1]}
                          r="13"
                          fill="none"
                          stroke="#EF4444"
                          strokeWidth="1.5"
                          strokeOpacity="0.7"
                        />
                        <circle
                          cx={prov.center[0]}
                          cy={prov.center[1]}
                          r="4.5"
                          fill="#FBBF24"
                          className={isLowPowerDevice ? undefined : 'clash-spark-dot'}
                        />

                        {/* Dual-Faction Tug-of-War Tactical Clash HUD */}
                        <g transform={`translate(${clashX - 42}, ${clashY - 22})`}>
                          <rect
                            x="0"
                            y="0"
                            width="84"
                            height="32"
                            rx="6"
                            fill="#090D16"
                            fillOpacity="0.95"
                            stroke={flankCount > 1 ? '#38BDF8' : '#F59E0B'}
                            strokeWidth="1.4"
                          />
                          {/* Faction clash header: ATK vs DEF + % */}
                          <text
                            x="7"
                            y="11"
                            fill={atkNation.borderColor}
                            fontSize="8.5"
                            fontWeight="800"
                            fontFamily="JetBrains Mono, monospace"
                          >
                            {atkNation.flagCode}
                          </text>
                          <text
                            x="42"
                            y="11"
                            textAnchor="middle"
                            fill="#F8FAFC"
                            fontSize="8.5"
                            fontWeight="700"
                            fontFamily="JetBrains Mono, monospace"
                          >
                            {pct}%{momentum >= 5 ? '▲' : momentum <= -5 ? '▼' : ''}
                          </text>
                          <text
                            x="77"
                            y="11"
                            textAnchor="end"
                            fill={defNation.borderColor}
                            fontSize="8.5"
                            fontWeight="800"
                            fontFamily="JetBrains Mono, monospace"
                          >
                            {defNation.flagCode}
                          </text>

                          {/* Split Tug-of-War Progress Bar */}
                          <rect x="4" y="14.5" width={barW} height="5" rx="2" fill={defNation.color} />
                          <rect
                            x="4"
                            y="14.5"
                            width={atkW}
                            height="5"
                            rx="2"
                            fill={atkNation.color}
                            style={{ transition: 'width 260ms ease' }}
                          />
                          <rect
                            x={4 + atkW - 1}
                            y="13.5"
                            width="2"
                            height="7"
                            rx="1"
                            fill="#FBBF24"
                          />

                          {/* Combat Power Readout */}
                          <text
                            x="42"
                            y="28"
                            textAnchor="middle"
                            fill="#CBD5E1"
                            fontSize="8"
                            fontWeight="600"
                            fontFamily="JetBrains Mono, monospace"
                          >
                            {activeBattle.attackerPower}⚔{activeBattle.defenderPower}
                            {flankCount > 1 ? ` · ×${flankCount}` : ` · ${activeBattle.daysActive}${lang === 'ru' ? 'д' : 'd'}`}
                          </text>
                        </g>
                      </g>
                    );
                  })()}
                </g>
              );
            })}
          </g>

          {/* Supply Hub Logistics Links & Hub Capacity Rings (only in Supply View) */}
          {mapMode === 'supply' && (
            <g pointerEvents="none">
              {provinceList
                .filter(
                  (p) => p.isCapital || (p.supplyHubLevel || 0) > 0 || p.factories >= 3
                )
                .map((hub) => (
                  <g key={`hubaura_${hub.id}`} transform={`translate(${hub.center[0]}, ${hub.center[1]})`}>
                    <circle cx="0" cy="0" r={hub.isCapital ? 38 : 28} fill="url(#supply-hub-aura)" />
                    <circle
                      cx="0"
                      cy="0"
                      r={hub.isCapital ? 17 : 14}
                      fill="none"
                      stroke="#38BDF8"
                      strokeOpacity="0.55"
                      strokeWidth="1.2"
                      strokeDasharray={hub.isCapital ? undefined : '3 2'}
                    />
                  </g>
                ))}

              {supplyLinks.map(([a, b]) => {
                const x1 = a.center[0];
                const y1 = a.center[1];
                const x2 = b.center[0];
                const y2 = b.center[1];
                const mx = (x1 + x2) / 2;
                const my = (y1 + y2) / 2;
                const dx = x2 - x1;
                const dy = y2 - y1;
                const len = Math.max(1, Math.hypot(dx, dy));
                const bow = Math.min(18, len * 0.14);
                const cx = Math.round(mx - (dy / len) * bow);
                const cy = Math.round(my + (dx / len) * bow);
                const pathD = `M${x1} ${y1} Q${cx} ${cy} ${x2} ${y2}`;
                return (
                  <g key={`sup_${a.id}_${b.id}`}>
                    <path
                      d={pathD}
                      fill="none"
                      stroke="#0EA5E9"
                      strokeWidth="5.5"
                      strokeOpacity="0.18"
                      strokeLinecap="round"
                    />
                    <path
                      d={pathD}
                      fill="none"
                      stroke="#7DD3FC"
                      strokeWidth="2.1"
                      strokeDasharray="6 4"
                      strokeOpacity="0.82"
                      className="march-flow-line"
                    />
                    <circle cx={x1} cy={y1} r="2.6" fill="#38BDF8" fillOpacity="0.85" />
                    <circle cx={x2} cy={y2} r="2.6" fill="#38BDF8" fillOpacity="0.85" />
                  </g>
                );
              })}
            </g>
          )}

          {/* Active Division March Arrows (layered glow + crisp dash) */}
          <g pointerEvents="none">
            {movingLines.map((line) => (
              <g key={`move_${line.id}`}>
                {!isLowPowerDevice && (
                  <line
                    x1={line.x1}
                    y1={line.y1}
                    x2={line.x2}
                    y2={line.y2}
                    stroke={line.isAttack ? '#EF4444' : '#10B981'}
                    strokeOpacity={line.isAttack ? '0.38' : '0.24'}
                    strokeWidth={line.isAttack ? '8.5' : '6.5'}
                    strokeLinecap="round"
                  />
                )}
                <line
                  x1={line.x1}
                  y1={line.y1}
                  x2={line.x2}
                  y2={line.y2}
                  stroke={line.isAttack ? '#FCA5A5' : '#6EE7B7'}
                  strokeWidth={line.isAttack ? '3.1' : '2.6'}
                  strokeDasharray="6 4"
                  className={isLowPowerDevice ? undefined : 'march-flow-line'}
                  markerEnd={line.isAttack ? 'url(#arrow-attack)' : 'url(#arrow-friendly)'}
                />
              </g>
            ))}
          </g>

          {/* Animated Marching Division Icons */}
          {movingGroups.map((grp) => {
            const x = grp.from.center[0] + (grp.to.center[0] - grp.from.center[0]) * grp.ratio;
            const y = grp.from.center[1] + (grp.to.center[1] - grp.from.center[1]) * grp.ratio;
            const owner = gameState.nations[grp.ownerId as keyof typeof gameState.nations];
            const hpColor =
              grp.minHp >= 70 ? '#22C55E' : grp.minHp >= 40 ? '#F59E0B' : '#EF4444';
            const orgColor =
              grp.minOrg >= 70 ? '#38BDF8' : grp.minOrg >= 40 ? '#FBBF24' : '#FB7185';
            return (
              <g
                key={grp.key}
                pointerEvents="none"
                style={{
                  transform: `translate3d(${x - 27}px, ${y - 12}px, 0)`,
                  transition: 'transform 450ms cubic-bezier(0.22, 1, 0.36, 1)',
                }}
              >
                <rect
                  x="0"
                  y="0"
                  width="54"
                  height="25"
                  rx="4"
                  fill={grp.isAttack ? '#7F1D1D' : '#064E3B'}
                  stroke={owner.borderColor}
                  strokeWidth="1.8"
                />
                <text
                  x="27"
                  y="13.5"
                  textAnchor="middle"
                  fill="#FFFFFF"
                  fontSize="11"
                  fontWeight="700"
                  fontFamily="JetBrains Mono, monospace"
                >
                  {grp.count}{' '}
                  {grp.unitKind === 'armor'
                    ? 'TNK'
                    : grp.unitKind === 'artillery'
                      ? 'ART'
                      : 'DIV'}
                </text>
                <rect x="3" y="18" width="48" height="2" rx="0.8" fill="#0F172A" />
                <rect
                  x="3"
                  y="18"
                  width={Math.max(4, Math.round((grp.minHp / 100) * 48))}
                  height="2"
                  rx="0.8"
                  fill={hpColor}
                />
                <rect x="3" y="21" width="48" height="2" rx="0.8" fill="#0F172A" />
                <rect
                  x="3"
                  y="21"
                  width={Math.max(4, Math.round((grp.minOrg / 100) * 48))}
                  height="2"
                  rx="0.8"
                  fill={orgColor}
                />
              </g>
            );
          })}

          {/* Active Naval Expeditions (Sea Transport & Amphibious Assaults) */}
          {(gameState.navalMissions || []).length > 0 && (
            <g pointerEvents="none">
              {(gameState.navalMissions || []).map((mission) => {
                const fromP = gameState.provinces[mission.fromProvinceId];
                const toP = gameState.provinces[mission.toProvinceId];
                if (!fromP || !toP) return null;
                const x1 = fromP.center[0];
                const y1 = fromP.center[1];
                const x2 = toP.center[0];
                const y2 = toP.center[1];
                const mx = (x1 + x2) / 2;
                const my = (y1 + y2) / 2;
                const dx = x2 - x1;
                const dy = y2 - y1;
                const len = Math.max(1, Math.hypot(dx, dy));
                const bow = Math.min(48, len * 0.16);
                const cx = mx - (dy / len) * bow;
                const cy = my + (dx / len) * bow;
                const tPos = Math.min(
                  0.92,
                  Math.max(0.12, mission.progress / Math.max(1, mission.totalDays))
                );
                const omt = 1 - tPos;
                const px = omt * omt * x1 + 2 * omt * tPos * cx + tPos * tPos * x2;
                const py = omt * omt * y1 + 2 * omt * tPos * cy + tPos * tPos * y2;
                const owner = gameState.nations[mission.ownerId];
                const isAmphibious =
                  toP.ownerId !== mission.ownerId &&
                  getRelation(gameState, mission.ownerId, toP.ownerId).status === 'war';
                const strokeCol = isAmphibious ? '#FB7185' : '#22D3EE';
                return (
                  <g key={`navm_${mission.id}`}>
                    <path
                      d={`M${x1} ${y1} Q${cx} ${cy} ${x2} ${y2}`}
                      fill="none"
                      stroke={strokeCol}
                      strokeWidth="6.5"
                      strokeOpacity="0.18"
                      strokeLinecap="round"
                    />
                    <path
                      d={`M${x1} ${y1} Q${cx} ${cy} ${x2} ${y2}`}
                      fill="none"
                      stroke={strokeCol}
                      strokeWidth="3.2"
                      strokeDasharray="6 4"
                      strokeOpacity="0.9"
                      className="naval-flow-line"
                    />
                    <g
                      style={{
                        transform: `translate3d(${px - 26}px, ${py - 11}px, 0)`,
                        transition: 'transform 450ms cubic-bezier(0.22, 1, 0.36, 1)',
                      }}
                    >
                      <rect
                        x="0"
                        y="0"
                        width="52"
                        height="22"
                        rx="5"
                        fill={isAmphibious ? '#881337' : '#083344'}
                        stroke={owner.borderColor}
                        strokeWidth="1.6"
                      />
                      <text
                        x="26"
                        y="14"
                        textAnchor="middle"
                        fill="#F8FAFC"
                        fontSize="10"
                        fontWeight="700"
                        fontFamily="JetBrains Mono, monospace"
                      >
                        ⚓ {mission.divisionIds.length}D
                      </text>
                    </g>
                  </g>
                );
              })}
            </g>
          )}

          {/* Capture Ring Burst Feedback */}
          {capturePulses.length > 0 && (
            <g pointerEvents="none">
              {capturePulses.map((cp) => (
                <circle
                  key={cp.id}
                  cx={cp.x}
                  cy={cp.y}
                  r="24"
                  fill="none"
                  stroke={cp.color}
                  strokeWidth="3.5"
                  className="capture-ring-burst"
                />
              ))}
            </g>
          )}

          {/* Order Preview Arrow */}
          {hoverPreview && hoverPreview.canAttack && selectedProv && hoveredProv && (
            <line
              x1={selectedProv.center[0]}
              y1={selectedProv.center[1]}
              x2={hoveredProv.center[0]}
              y2={hoveredProv.center[1]}
              stroke="#FBBF24"
              strokeWidth="3.5"
              strokeDasharray="5 4"
              markerEnd="url(#arrow-preview)"
              pointerEvents="none"
            />
          )}
        </svg>
      </div>

      {/* Top-Right Hover Card OR Active Mode Legend (Desktop only) */}
      {hoveredProv ? (
        <div className="pointer-events-none hidden md:block absolute top-2.5 right-3 z-20 w-60 rounded-lg border border-slate-700/80 bg-[#0B121D]/90 p-2.5 shadow-xl backdrop-blur-sm">
          <div className="flex items-center justify-between gap-2">
            <span className="font-display text-base font-bold text-white truncate">
              {getProvinceName(hoveredProv.id, hoveredProv.name, lang)}
            </span>
            <span
              className="text-xs font-semibold"
              style={{ color: gameState.nations[hoveredProv.ownerId].borderColor }}
            >
              {hoveredOwnerName}
            </span>
          </div>

          <p className="mt-1 text-xs text-slate-400">
            {lang === 'ru'
              ? TERRAIN_TEXT_RU[hoveredProv.terrain].label
              : TERRAIN_INFO[hoveredProv.terrain].label}{' '}
            · {hoveredProv.victoryPoints} {t.vpShort} · {hoveredProv.factories} {t.factoriesLabel}
            {hoveredProv.fortLevel > 0 ? ` · ${t.fortShort} ${hoveredProv.fortLevel}` : ''}
            {(hoveredProv.supplyHubLevel || 0) > 0 ? ` · ${t.hubShort} ${hoveredProv.supplyHubLevel}` : ''}
            {(hoveredProv.radarLevel || 0) > 0 ? ` · ${t.radarShort} ${hoveredProv.radarLevel}` : ''}
          </p>

          {mapMode === 'supply' && hoveredSupply && (
            <p className="mt-1.5 font-mono-num text-xs font-semibold text-sky-300">
              {t.supplyScoreLabel}: {hoveredSupply.score}/10
              {hoveredSupply.isolated ? ` · ${t.isolatedTag}` : ''}
            </p>
          )}

          {mapMode === 'terrain' && (
            <p className="mt-1.5 text-xs text-emerald-300">
              +{Math.round(TERRAIN_INFO[hoveredProv.terrain].defenseMod * 100)}% {t.defShort} ·{' '}
              {TERRAIN_INFO[hoveredProv.terrain].moveDays} {t.days}
            </p>
          )}

          {hoveredBattle && (
            <div className="mt-2.5 border-t border-slate-800 pt-2">
              <div className="flex items-center justify-between text-xs font-semibold">
                <span className="flex items-center gap-1 text-amber-300">
                  <Swords className="h-3.5 w-3.5 shrink-0" />
                  {t.activeBattle}
                </span>
                <span className="font-mono-num text-white">
                  {Math.round(hoveredBattle.progress)}% · {hoveredBattle.daysActive}
                  {lang === 'ru' ? 'д' : 'd'}
                </span>
              </div>
              <div className="mt-1.5 flex h-2 w-full overflow-hidden rounded-full bg-slate-800">
                <div
                  style={{
                    width: `${Math.max(5, Math.min(95, Math.round(hoveredBattle.progress)))}%`,
                    backgroundColor: gameState.nations[hoveredBattle.attackerNationId].color,
                  }}
                />
                <div
                  className="flex-1"
                  style={{
                    backgroundColor: gameState.nations[hoveredBattle.defenderNationId].color,
                  }}
                />
              </div>
              <p className="mt-1.5 font-mono-num text-[11px] text-slate-300">
                {(lang === 'ru'
                  ? NATION_TEXT_RU[hoveredBattle.attackerNationId]?.name || gameState.nations[hoveredBattle.attackerNationId]?.shortName
                  : gameState.nations[hoveredBattle.attackerNationId]?.shortName)}{' '}
                {hoveredBattle.attackerPower} vs {hoveredBattle.defenderPower}{' '}
                {(lang === 'ru'
                  ? NATION_TEXT_RU[hoveredBattle.defenderNationId]?.name || gameState.nations[hoveredBattle.defenderNationId]?.shortName
                  : gameState.nations[hoveredBattle.defenderNationId]?.shortName)}
              </p>
              {hoveredBattle.modifiersSummary.length > 0 && (
                <p className="mt-1 truncate text-[10px] text-slate-400">
                  {hoveredBattle.modifiersSummary.slice(0, 3).join(' · ')}
                </p>
              )}
            </div>
          )}

          {hoverPreview && (
            <div className="mt-2.5 border-t border-slate-800 pt-2.5">
              {hoverPreview.canAttack ? (
                hoverPreview.attackerPower > 0 ? (
                  <>
                    <div className="flex items-center justify-between text-xs font-semibold">
                      <span className="flex items-center gap-1 text-rose-300">
                        <Swords className="h-3.5 w-3.5" />
                        {t.clickToAttack}
                      </span>
                      <span
                        className={`font-mono-num ${
                          hoverPreview.winChance >= 60
                            ? 'text-emerald-400'
                            : hoverPreview.winChance >= 45
                              ? 'text-amber-400'
                              : 'text-rose-400'
                        }`}
                      >
                        {hoverPreview.winChance}% {t.winOdds}
                      </span>
                    </div>
                    <p className="mt-1 font-mono-num text-[11px] text-slate-300">
                      {t.force} {hoverPreview.attackerPower} vs {t.defender}{' '}
                      {hoverPreview.defenderPower}
                    </p>
                  </>
                ) : (
                  <p className="flex items-center gap-1.5 text-xs font-semibold text-emerald-300">
                    <Shield className="h-3.5 w-3.5" />
                    {t.clickToMove}
                  </p>
                )
              ) : (
                <p className="text-xs font-medium text-amber-300">
                  {translateBlockedReason(hoverPreview.reasonIfBlocked)}
                </p>
              )}
            </div>
          )}
        </div>
      ) : mapMode !== 'political' ? (
        <div className="pointer-events-none hidden md:block absolute top-2.5 right-3 z-20 w-60 rounded-lg border border-slate-700/80 bg-[#0B121D]/92 p-3 shadow-xl backdrop-blur-sm">
          <p className="font-display text-xs font-bold tracking-wide text-white">
            {mapMode === 'terrain' ? t.legendTerrainTitle : t.legendSupplyTitle}
          </p>
          {mapMode === 'terrain' ? (
            <div className="mt-2 space-y-1.5 text-[11px] text-slate-300">
              {(['plains', 'forest', 'mountains', 'urban', 'coastal'] as TerrainType[]).map(
                (terr) => {
                  const modPct = Math.round(TERRAIN_INFO[terr].defenseMod * 100);
                  return (
                    <div key={terr} className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-1.5 min-w-0">
                        <span
                          className="h-3 w-3 shrink-0 rounded-sm border border-white/25"
                          style={{
                            background: `linear-gradient(135deg, ${TERRAIN_MAP_COLORS[terr].fillEnd}, ${TERRAIN_MAP_COLORS[terr].fill})`,
                          }}
                        />
                        <span className="truncate">
                          {lang === 'ru' ? TERRAIN_TEXT_RU[terr].label : TERRAIN_INFO[terr].label}
                        </span>
                      </div>
                      <span className="font-mono-num text-[10px] text-slate-400 shrink-0">
                        {modPct > 0 ? `+${modPct}%` : '0%'} · {TERRAIN_INFO[terr].moveDays}
                        {lang === 'ru' ? 'д' : 'd'}
                      </span>
                    </div>
                  );
                }
              )}
              <div className="border-t border-slate-800 pt-1.5 text-[10px] text-slate-400">
                {t.reliefContourLabel}
              </div>
            </div>
          ) : (
            <div className="mt-2 space-y-1.5 text-[11px] text-slate-300">
              <div className="flex items-center gap-2">
                <span className="h-3 w-3 shrink-0 rounded-sm bg-gradient-to-br from-[#14B8A6] to-[#0E7490]" />
                <span>{t.supplySurplus}</span>
              </div>
              <div className="flex items-center gap-2">
                <span className="h-3 w-3 shrink-0 rounded-sm bg-gradient-to-br from-[#22C55E] to-[#166534]" />
                <span>{t.supplyAdequate}</span>
              </div>
              <div className="flex items-center gap-2">
                <span className="h-3 w-3 shrink-0 rounded-sm bg-gradient-to-br from-[#D97706] to-[#92400E]" />
                <span>{t.supplyStrained}</span>
              </div>
              <div className="flex items-center gap-2">
                <span className="h-3 w-3 shrink-0 rounded-sm bg-gradient-to-br from-[#DC2626] to-[#7F1D1D]" />
                <span>{t.supplyCritical}</span>
              </div>
              <div className="mt-2 space-y-1 border-t border-slate-800 pt-1.5 text-[10.5px] text-slate-300">
                <div className="flex items-center gap-1.5">
                  <span className="h-0.5 w-3.5 shrink-0 border-t-2 border-dashed border-sky-300" />
                  <span>{t.supplyCorridorsLabel}</span>
                </div>
                <div className="flex items-center gap-1.5">
                  <Warehouse className="h-3 w-3 text-sky-400 shrink-0" />
                  <span>{t.supplyHubCapLabel}</span>
                </div>
                {supplyBottlenecksCount > 0 && (
                  <div className="flex items-center justify-between gap-1.5 text-amber-300">
                    <span className="flex items-center gap-1">
                      <AlertTriangle className="h-3 w-3 shrink-0" />
                      {t.supplyBottlenecksLabel}
                    </span>
                    <span className="font-mono-num font-bold">{supplyBottlenecksCount}</span>
                  </div>
                )}
              </div>
            </div>
          )}
        </div>
      ) : (
        <div
          onPointerDown={(e) => e.stopPropagation()}
          className="hidden md:block absolute top-2.5 right-3 z-20 w-60 rounded-lg border border-slate-700/80 bg-[#0B121D]/90 p-2.5 shadow-xl backdrop-blur-sm"
        >
          <div className="flex items-center justify-between gap-2 border-b border-slate-800 pb-1.5">
            <span className="font-display text-xs font-bold tracking-wide text-amber-300">
              {t.theaterPulseTitle}
            </span>
            {(gameState.navalMissions || []).length > 0 && (
              <span className="font-mono-num text-[10px] font-semibold text-cyan-300">
                ⚓ {(gameState.navalMissions || []).length} {t.navalVoyagesShort}
              </span>
            )}
          </div>

          <div className="mt-2 space-y-1">
            <p className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">
              {t.topPowersLabel}
            </p>
            {topPowers.map(({ nation, vp }) => {
              const name =
                lang === 'ru' ? NATION_TEXT_RU[nation.id]?.name || nation.shortName : nation.shortName;
              const isPlayer = nation.id === gameState.playerNationId;
              return (
                <div
                  key={`tp_${nation.id}`}
                  className="flex items-center justify-between gap-2 text-[11px]"
                >
                  <div className="flex items-center gap-1.5 min-w-0">
                    <span
                      className="h-2.5 w-2.5 shrink-0 rounded-sm border"
                      style={{ backgroundColor: nation.color, borderColor: nation.borderColor }}
                    />
                    <span
                      className={`truncate ${
                        isPlayer ? 'font-bold text-amber-300' : 'text-slate-200'
                      }`}
                    >
                      {name}
                    </span>
                  </div>
                  <span className="flex items-center gap-1 font-mono-num text-[11px] font-semibold text-slate-300 shrink-0">
                    <Trophy className="h-2.5 w-2.5 text-amber-400" />
                    {vp}
                  </span>
                </div>
              );
            })}
          </div>

          <div className="mt-2 border-t border-slate-800 pt-2">
            <div className="flex items-center justify-between text-[10px] font-semibold uppercase tracking-wider text-slate-400">
              <span>{t.activeClashesLabel}</span>
              <span className="font-mono-num text-rose-300">{gameState.battles.length}</span>
            </div>

            {gameState.battles.length === 0 ? (
              <p className="mt-1 text-[11px] text-slate-400">{t.noActiveClashesShort}</p>
            ) : (
              <div className="mt-1.5 space-y-1">
                {gameState.battles.slice(0, 2).map((b) => {
                  const bp = gameState.provinces[b.provinceId];
                  if (!bp) return null;
                  return (
                    <button
                      key={`tpb_${b.id}`}
                      type="button"
                      onClick={() => {
                        soundFx.click();
                        onSelectProvince(b.provinceId);
                      }}
                      className="flex w-full items-center justify-between gap-2 rounded border border-rose-500/35 bg-rose-950/30 px-2 py-1 text-left text-[11px] text-slate-100 transition-colors hover:border-amber-400/70 hover:bg-rose-950/50 cursor-pointer"
                    >
                      <span className="flex items-center gap-1.5 min-w-0 truncate">
                        <Swords className="h-3 w-3 text-rose-400 shrink-0" />
                        <span className="truncate">{getProvinceName(bp.id, bp.name, lang)}</span>
                      </span>
                      <span className="font-mono-num text-[10px] font-bold text-amber-300 shrink-0">
                        {Math.round(b.progress)}%
                      </span>
                    </button>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      )}

      {/* Map Mode Switcher + Zoom Controls (Hidden on mobile while ProvinceInspector is open to prevent overlap) */}
      <div
        onPointerDown={(e) => e.stopPropagation()}
        className={`absolute bottom-16 left-1/2 -translate-x-1/2 max-w-[calc(100%-1rem)] z-20 items-center gap-1.5 md:bottom-3 md:right-3 md:left-auto md:translate-x-0 md:gap-1.5 rounded-lg border border-slate-700/85 bg-[#0F172A]/95 p-1 shadow-xl ${
          selectedProvinceId ? 'hidden md:flex' : 'flex'
        }`}
      >
        <div
          role="group"
          aria-label="Map view mode"
          className="flex items-center gap-0.5 md:gap-1 rounded-lg bg-slate-950/70 p-0.5"
        >
          <button
            type="button"
            title={`${t.mapModePolitical} [M]`}
            onClick={() => {
              soundFx.click();
              onChangeMapMode('political');
            }}
            className={`flex items-center gap-1 md:gap-1.5 rounded-md px-2 py-2 md:px-2.5 md:py-1.5 text-[11px] md:text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              mapMode === 'political'
                ? 'bg-amber-500 text-slate-950'
                : 'text-slate-300 hover:bg-slate-800 hover:text-white'
            }`}
          >
            <Globe className="h-3.5 w-3.5 shrink-0" />
            <span>{t.mapModePolitical}</span>
          </button>

          <button
            type="button"
            title={`${t.mapModeTerrain} [M]`}
            onClick={() => {
              soundFx.click();
              onChangeMapMode('terrain');
            }}
            className={`flex items-center gap-1 md:gap-1.5 rounded-md px-2 py-2 md:px-2.5 md:py-1.5 text-[11px] md:text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              mapMode === 'terrain'
                ? 'bg-emerald-500 text-slate-950'
                : 'text-slate-300 hover:bg-slate-800 hover:text-white'
            }`}
          >
            <Mountain className="h-3.5 w-3.5 shrink-0" />
            <span>{t.mapModeTerrain}</span>
          </button>

          <button
            type="button"
            title={`${t.mapModeSupply} [M]`}
            onClick={() => {
              soundFx.click();
              onChangeMapMode('supply');
            }}
            className={`flex items-center gap-1 md:gap-1.5 rounded-md px-2 py-2 md:px-2.5 md:py-1.5 text-[11px] md:text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              mapMode === 'supply'
                ? 'bg-sky-400 text-slate-950'
                : 'text-slate-300 hover:bg-slate-800 hover:text-white'
            }`}
          >
            <Package className="h-3.5 w-3.5 shrink-0" />
            <span>{t.mapModeSupply}</span>
          </button>
        </div>

        <span className="h-5 w-px bg-slate-700/80 shrink-0" />

        <div className="flex items-center gap-0.5 shrink-0">
          <button
            type="button"
            onClick={handleFocusCapital}
            aria-label={t.centerCapital}
            title={`${t.centerCapital} [C]`}
            className="flex h-9 w-8 md:h-8 md:w-8 items-center justify-center rounded-md text-amber-300 hover:bg-slate-800 hover:text-amber-200 cursor-pointer"
          >
            <Crosshair className="h-4 w-4" />
          </button>
          <button
            type="button"
            onClick={() => commitViewport(panRef.current, zoomRef.current + 0.25)}
            aria-label="Zoom in"
            title="Zoom in [+]"
            className="flex h-9 w-8 md:h-8 md:w-8 items-center justify-center rounded-md text-slate-300 hover:bg-slate-800 hover:text-white cursor-pointer"
          >
            <ZoomIn className="h-4 w-4" />
          </button>
          <button
            type="button"
            onClick={() => commitViewport(panRef.current, zoomRef.current - 0.25)}
            aria-label="Zoom out"
            title="Zoom out [-]"
            className="flex h-9 w-8 md:h-8 md:w-8 items-center justify-center rounded-md text-slate-300 hover:bg-slate-800 hover:text-white cursor-pointer"
          >
            <ZoomOut className="h-4 w-4" />
          </button>
          <button
            type="button"
            onClick={() => commitViewport({ x: 0, y: 0 }, 1.04)}
            aria-label="Reset map view"
            title="Reset map view [0]"
            className="flex h-9 w-8 md:h-8 md:w-8 items-center justify-center rounded-md text-slate-300 hover:bg-slate-800 hover:text-white cursor-pointer"
          >
            <Maximize2 className="h-4 w-4" />
          </button>
        </div>
      </div>

      {/* Naval Target Coast Pick Banner */}
      {navalPickSourceId && (
        <div
          onPointerDown={(e) => e.stopPropagation()}
          className="absolute top-13 left-2 right-2 md:top-14 md:left-1/2 md:right-auto md:-translate-x-1/2 z-20 flex items-center justify-between gap-3 rounded-lg border border-cyan-400/75 bg-slate-950/95 px-3.5 py-2 text-xs font-medium text-cyan-100 shadow-xl"
        >
          <div className="flex items-center gap-2 min-w-0">
            <Ship className="h-4 w-4 text-cyan-400 shrink-0" />
            <span className="truncate">{t.pickCoastHint}</span>
          </div>
          {onCancelNavalPick && (
            <button
              type="button"
              onClick={() => {
                soundFx.click();
                onCancelNavalPick();
              }}
              className="flex items-center gap-1 rounded bg-slate-800 px-2 py-1 text-[11px] font-semibold text-slate-200 hover:bg-slate-700 whitespace-nowrap shrink-0 cursor-pointer"
            >
              <X className="h-3 w-3" />
              <span>{t.cancelBtn}</span>
            </button>
          )}
        </div>
      )}

      {/* Selected Province Banner (Beginner Hint) */}
      {learningEnabled && !navalPickSourceId && playerCanCommandSelected && selectedProv && (
        <div className="pointer-events-none absolute top-13 left-2 max-w-[calc(100%-7.5rem)] truncate md:top-14 md:left-1/2 md:-translate-x-1/2 md:max-w-xl z-10 rounded-lg border border-amber-500/50 bg-slate-950/90 px-3 py-1.5 text-[11px] md:px-4 md:text-xs font-medium text-amber-200 shadow-lg">
          <Factory className="mr-1.5 inline h-3.5 w-3.5 text-amber-400 shrink-0" />
          <strong>{getProvinceName(selectedProv.id, selectedProv.name, lang)}</strong> {t.selectedHint}
        </div>
      )}
    </div>
  );
});
