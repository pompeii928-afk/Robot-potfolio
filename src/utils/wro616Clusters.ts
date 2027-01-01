/**
 * Exact rigid-cluster coordinates (integer LDraw offsets relative to hub bb1142c01)
 * and analytical 4-bar linkage / bevel-gear angle lookup curves extracted directly
 * from WRO616_Contact.io (618 parts total: 391 static chassis + 227 moving).
 *
 * Notice: No prebaked animation! Every transform is evaluated live from the
 * physics engine angles (armF.angleDeg, armE.angleDeg, capFAngleDeg, capEAngleDeg).
 */

export type Wro616ClusterId =
  | "arm_f"
  | "arm_e"
  | "lift_crank_f"
  | "lift_crank_e"
  | "lift_link_f"
  | "lift_link_e"
  | "cap_f"
  | "cap_e"
  | "cap_shaft_f"
  | "cap_shaft_e"
  | "cap_vshaft_f"
  | "cap_vshaft_e"
  | "cap_rocker_f"
  | "cap_rocker_e";

export const WRO616_CLUSTER_COORDS: Record<Wro616ClusterId, Array<[number, number, number]>> = {
  "cap_f": [
    [
      -240,
      -150,
      -120
    ],
    [
      -180,
      -150,
      -120
    ],
    [
      -130,
      -150,
      -120
    ],
    [
      -90,
      -150,
      -120
    ],
    [
      -60,
      -150,
      -120
    ],
    [
      -20,
      -150,
      -120
    ],
    [
      -20,
      -150,
      -220
    ],
    [
      -20,
      -150,
      -250
    ],
    [
      -20,
      -150,
      -160
    ],
    [
      -20,
      -150,
      -180
    ],
    [
      -20,
      -150,
      -200
    ],
    [
      -20,
      -150,
      -220
    ],
    [
      -20,
      -150,
      -280
    ],
    [
      -20,
      -130,
      -300
    ],
    [
      -20,
      -90,
      -300
    ],
    [
      -20,
      -40,
      -300
    ],
    [
      -20,
      -10,
      -300
    ],
    [
      -40,
      -10,
      -300
    ],
    [
      -40,
      10,
      -300
    ],
    [
      -120,
      -10,
      -300
    ],
    [
      -120,
      10,
      -300
    ],
    [
      -60,
      -10,
      -300
    ],
    [
      -80,
      -30,
      -300
    ],
    [
      -90,
      10,
      -300
    ],
    [
      -120,
      -10,
      -300
    ],
    [
      -220,
      -10,
      -300
    ],
    [
      -220,
      10,
      -300
    ],
    [
      -220,
      0,
      -300
    ],
    [
      -240,
      -246,
      -168
    ],
    [
      -240,
      -190,
      -120
    ],
    [
      -260,
      -222,
      -136
    ],
    [
      -260,
      -210,
      -120
    ],
    [
      -260,
      -222,
      -136
    ],
    [
      -280,
      -222,
      -136
    ]
  ],
  "cap_e": [
    [
      240,
      -150,
      -120
    ],
    [
      180,
      -150,
      -120
    ],
    [
      130,
      -150,
      -120
    ],
    [
      90,
      -150,
      -120
    ],
    [
      60,
      -150,
      -120
    ],
    [
      20,
      -150,
      -120
    ],
    [
      20,
      -150,
      -220
    ],
    [
      20,
      -150,
      -250
    ],
    [
      20,
      -150,
      -160
    ],
    [
      20,
      -150,
      -180
    ],
    [
      20,
      -150,
      -200
    ],
    [
      20,
      -150,
      -280
    ],
    [
      20,
      -150,
      -220
    ],
    [
      20,
      -130,
      -300
    ],
    [
      20,
      -90,
      -300
    ],
    [
      20,
      -40,
      -300
    ],
    [
      20,
      -10,
      -300
    ],
    [
      40,
      10,
      -300
    ],
    [
      40,
      -10,
      -300
    ],
    [
      120,
      10,
      -300
    ],
    [
      120,
      -10,
      -300
    ],
    [
      60,
      10,
      -300
    ],
    [
      80,
      -10,
      -300
    ],
    [
      90,
      10,
      -300
    ],
    [
      120,
      10,
      -300
    ],
    [
      220,
      -10,
      -300
    ],
    [
      220,
      0,
      -300
    ],
    [
      220,
      10,
      -300
    ],
    [
      240,
      -246,
      -168
    ],
    [
      240,
      -190,
      -120
    ],
    [
      260,
      -222,
      -136
    ],
    [
      260,
      -210,
      -120
    ],
    [
      260,
      -222,
      -136
    ],
    [
      280,
      -222,
      -136
    ]
  ],
  "lift_link_f": [
    [
      -240,
      -139,
      -279
    ],
    [
      -240,
      -146,
      -200
    ]
  ],
  "lift_crank_f": [
    [
      -200,
      -190,
      -120
    ],
    [
      -190,
      -190,
      -60
    ],
    [
      -190,
      -190,
      -20
    ],
    [
      -80,
      -190,
      -120
    ]
  ],
  "arm_f": [
    [
      -90,
      -190,
      -240
    ],
    [
      -190,
      -190,
      -240
    ],
    [
      -180,
      -187,
      -400
    ],
    [
      -100,
      -187,
      -400
    ],
    [
      -170,
      -190,
      -260
    ],
    [
      -170,
      -189,
      -300
    ],
    [
      -110,
      -189,
      -300
    ],
    [
      -140,
      -189,
      -280
    ],
    [
      -110,
      -188,
      -360
    ],
    [
      -170,
      -188,
      -360
    ],
    [
      -140,
      -188,
      -360
    ],
    [
      -90,
      -127,
      -399
    ],
    [
      -190,
      -147,
      -399
    ],
    [
      -220,
      -127,
      -399
    ],
    [
      -200,
      -47,
      -397
    ],
    [
      -200,
      -107,
      -399
    ],
    [
      -220,
      -67,
      -398
    ],
    [
      -210,
      -87,
      -398
    ],
    [
      -210,
      -67,
      -398
    ],
    [
      -80,
      -67,
      -398
    ],
    [
      -100,
      -107,
      -399
    ],
    [
      -190,
      33,
      -396
    ],
    [
      -180,
      53,
      -396
    ],
    [
      -90,
      33,
      -396
    ],
    [
      -100,
      53,
      -396
    ],
    [
      -210,
      53,
      -396
    ],
    [
      -140,
      53,
      -396
    ],
    [
      -260,
      53,
      -396
    ],
    [
      -240,
      33,
      -396
    ],
    [
      -230,
      13,
      -396
    ],
    [
      -90,
      53,
      -396
    ],
    [
      -85,
      53,
      -396
    ],
    [
      -55,
      53,
      -396
    ],
    [
      -220,
      53,
      -416
    ],
    [
      -220,
      53,
      -426
    ],
    [
      -220,
      54,
      -456
    ],
    [
      -220,
      55,
      -516
    ],
    [
      -220,
      55,
      -496
    ],
    [
      -220,
      55,
      -526
    ],
    [
      -220,
      56,
      -576
    ],
    [
      -220,
      46,
      -576
    ],
    [
      -70,
      53,
      -416
    ],
    [
      -70,
      53,
      -426
    ],
    [
      -70,
      54,
      -456
    ],
    [
      -70,
      55,
      -516
    ],
    [
      -70,
      55,
      -496
    ],
    [
      -70,
      55,
      -526
    ],
    [
      -70,
      56,
      -576
    ],
    [
      -70,
      46,
      -576
    ]
  ],
  "cap_rocker_f": [
    [
      -290,
      -234,
      -152
    ],
    [
      -300,
      -217,
      -53
    ],
    [
      -290,
      -200,
      45
    ]
  ],
  "lift_link_e": [
    [
      240,
      -139,
      -279
    ],
    [
      240,
      -146,
      -200
    ],
    [
      250,
      -131,
      -359
    ],
    [
      250,
      -135,
      -319
    ],
    [
      260,
      -133,
      -339
    ],
    [
      240,
      -144,
      -220
    ]
  ],
  "lift_crank_e": [
    [
      80,
      -190,
      -120
    ],
    [
      200,
      -190,
      -120
    ],
    [
      190,
      -190,
      -20
    ],
    [
      190,
      -190,
      -60
    ]
  ],
  "arm_e": [
    [
      90,
      -190,
      -240
    ],
    [
      190,
      -190,
      -240
    ],
    [
      100,
      -187,
      -400
    ],
    [
      180,
      -187,
      -400
    ],
    [
      110,
      -190,
      -260
    ],
    [
      110,
      -189,
      -300
    ],
    [
      170,
      -190,
      -260
    ],
    [
      170,
      -189,
      -300
    ],
    [
      140,
      -189,
      -280
    ],
    [
      170,
      -188,
      -360
    ],
    [
      110,
      -188,
      -360
    ],
    [
      140,
      -188,
      -360
    ],
    [
      210,
      -67,
      -398
    ],
    [
      220,
      -127,
      -399
    ],
    [
      200,
      -47,
      -397
    ],
    [
      190,
      -147,
      -399
    ],
    [
      200,
      -107,
      -399
    ],
    [
      220,
      -47,
      -397
    ],
    [
      80,
      -147,
      -399
    ],
    [
      60,
      -47,
      -397
    ],
    [
      80,
      -47,
      -397
    ],
    [
      80,
      -107,
      -399
    ],
    [
      70,
      -67,
      -398
    ],
    [
      80,
      53,
      -396
    ],
    [
      40,
      53,
      -396
    ],
    [
      140,
      53,
      -396
    ],
    [
      210,
      53,
      -396
    ],
    [
      180,
      53,
      -396
    ],
    [
      235,
      53,
      -396
    ],
    [
      265,
      53,
      -396
    ],
    [
      100,
      53,
      -416
    ],
    [
      100,
      53,
      -426
    ],
    [
      100,
      54,
      -456
    ],
    [
      100,
      55,
      -516
    ],
    [
      100,
      55,
      -496
    ],
    [
      100,
      55,
      -526
    ],
    [
      100,
      56,
      -576
    ],
    [
      100,
      46,
      -576
    ],
    [
      250,
      53,
      -416
    ],
    [
      250,
      53,
      -426
    ],
    [
      250,
      54,
      -456
    ],
    [
      250,
      55,
      -516
    ],
    [
      250,
      55,
      -496
    ],
    [
      250,
      55,
      -526
    ],
    [
      250,
      56,
      -576
    ],
    [
      250,
      46,
      -576
    ]
  ],
  "cap_rocker_e": [
    [
      290,
      -234,
      -152
    ],
    [
      300,
      -217,
      -53
    ],
    [
      290,
      -200,
      45
    ]
  ],
  "cap_shaft_f": [
    [
      -100,
      -150,
      120
    ],
    [
      -130,
      -150,
      120
    ],
    [
      -170,
      -150,
      120
    ],
    [
      -210,
      -150,
      120
    ],
    [
      -78,
      -150,
      120
    ],
    [
      -85,
      -150,
      120
    ],
    [
      -220,
      -150,
      120
    ],
    [
      -240,
      -150,
      120
    ],
    [
      -260,
      -150,
      120
    ],
    [
      -280,
      -200,
      25
    ]
  ],
  "cap_vshaft_f": [
    [
      -60,
      -120,
      120
    ],
    [
      -60,
      -165,
      120
    ],
    [
      -60,
      -132,
      120
    ],
    [
      -60,
      -110,
      120
    ],
    [
      -34,
      -70,
      265
    ],
    [
      -33,
      -70,
      245
    ],
    [
      -34,
      -90,
      265
    ],
    [
      -34,
      -50,
      265
    ],
    [
      -34,
      -30,
      265
    ],
    [
      -34,
      -100,
      265
    ],
    [
      -35,
      -110,
      285
    ]
  ],
  "cap_shaft_e": [
    [
      100,
      -150,
      120
    ],
    [
      130,
      -150,
      120
    ],
    [
      170,
      -150,
      120
    ],
    [
      210,
      -150,
      120
    ],
    [
      78,
      -150,
      120
    ],
    [
      85,
      -150,
      120
    ],
    [
      220,
      -150,
      120
    ],
    [
      240,
      -150,
      120
    ],
    [
      260,
      -150,
      120
    ],
    [
      280,
      -200,
      25
    ]
  ],
  "cap_vshaft_e": [
    [
      60,
      -120,
      120
    ],
    [
      60,
      -165,
      120
    ],
    [
      60,
      -132,
      120
    ],
    [
      60,
      -110,
      120
    ],
    [
      34,
      -70,
      265
    ],
    [
      33,
      -70,
      245
    ],
    [
      33,
      -90,
      245
    ],
    [
      33,
      -50,
      245
    ],
    [
      33,
      -30,
      245
    ],
    [
      34,
      -100,
      265
    ],
    [
      34,
      -110,
      265
    ]
  ]
};

/** Exact lift motor angle (deg) -> 4-bar follower link angle (deg), pivot LDraw (0, -230, -160). */
export const WRO616_LINK_SAMPLES: Array<[number, number]> = [
  [0, 0.0],
  [20, 20.18],
  [40, 38.92],
  [60, 57.07],
  [80, 74.68],
  [87, 80.69],
  [100, 91.60],
  [120, 107.60],
  [145, 125.79],
];

/** Exact lift motor angle (deg) -> 4-bar main coupler angle (deg) about moving crank pin LDraw (0, -270, -240). */
export const WRO616_COUPLER_SAMPLES: Array<[number, number]> = [
  [0, 0.0],
  [10, 3.16],
  [20, 5.47],
  [30, 7.46],
  [40, 9.34],
  [50, 11.21],
  [60, 13.13],
  [70, 15.16],
  [80, 17.35],
  [90, 19.75],
  [100, 22.41],
  [110, 25.39],
  [120, 28.77],
  [130, 32.63],
  [140, 37.02],
  [145, 39.44],
];

/** Exact passive cap angle (deg) -> rear bevel gear shaft angle (deg) (both horizontal & vertical 6589 shafts). */
export const WRO616_CAP_SHAFT_SAMPLES: Array<[number, number]> = [
  [0, 0.0],
  [0.63, 1.35],
  [2.98, 5.72],
  [6.91, 12.03],
  [10.9, 17.67],
  [19.04, 27.85],
  [27.33, 37.09],
  [35.65, 45.6],
  [43.9, 53.39],
  [47.97, 57.0],
];

/** Exact passive cap angle (deg) -> rear coupler rocker angle (deg) about moving pin LDraw (0, -314, -152). */
export const WRO616_CAP_ROCKER_SAMPLES: Array<[number, number]> = [
  [0, 0.0],
  [0.63, 0.43],
  [2.98, 1.65],
  [6.91, 3.27],
  [10.9, 4.59],
  [19.04, 6.76],
  [27.33, 8.61],
  [35.65, 10.3],
  [43.9, 11.93],
  [47.97, 12.74],
];

/** Disambiguates the 2 exact coordinate overlaps where static beam hub 87408 shares (±130,-230,-120) with moving axle 3705. */
const OVERLAP_STATIC_KEY = new Set(["-130,-150,-120", "130,-150,-120"]);

let lookupCache: Map<string, Wro616ClusterId> | null = null;

function getLookup(): Map<string, Wro616ClusterId> {
  if (lookupCache) return lookupCache;
  lookupCache = new Map();
  (Object.keys(WRO616_CLUSTER_COORDS) as Wro616ClusterId[]).forEach((cid) => {
    for (const [x, y, z] of WRO616_CLUSTER_COORDS[cid]) {
      lookupCache!.set(`${x},${y},${z}`, cid);
    }
  });
  return lookupCache;
}

/**
 * Classifies a WRO616_Contact.io part by its rounded LDraw offset relative to hub bb1142c01.
 * Matches all 227 moving parts and keeps all 391 static chassis parts fixed (0 ripped beams!).
 */
export function matchWro616Cluster(
  relLdrawX: number,
  relLdrawY: number,
  relLdrawZ: number,
  partBaseDigits: string
): Wro616ClusterId | null {
  const rx = Math.round(relLdrawX);
  const ry = Math.round(relLdrawY);
  const rz = Math.round(relLdrawZ);
  const map = getLookup();

  // Check exact cell first, then ±1 LDU tolerance for float-exported Studio poses
  let hit = map.get(`${rx},${ry},${rz}`) ?? null;
  if (!hit) {
    outer: for (let dx = -1; dx <= 1; dx++) {
      for (let dy = -1; dy <= 1; dy++) {
        for (let dz = -1; dz <= 1; dz++) {
          if (dx === 0 && dy === 0 && dz === 0) continue;
          const k = `${rx + dx},${ry + dy},${rz + dz}`;
          const found = map.get(k);
          if (found) {
            hit = found;
            break outer;
          }
        }
      }
    }
  }
  if (!hit) return null;
  const key = `${rx},${ry},${rz}`;
  if (OVERLAP_STATIC_KEY.has(key) && partBaseDigits !== "3705") {
    return null; // Keep static 87408 connector on chassis!
  }
  return hit;
}

/** Piecewise-linear interpolation along a monotonic [x, y] lookup curve. */
export function sampleCurve(samples: Array<[number, number]>, x: number): number {
  if (samples.length === 0) return 0;
  if (x <= samples[0][0]) return samples[0][1];
  for (let i = 1; i < samples.length; i++) {
    const [x0, y0] = samples[i - 1];
    const [x1, y1] = samples[i];
    if (x <= x1) {
      const t = (x - x0) / Math.max(1e-6, x1 - x0);
      return y0 + (y1 - y0) * t;
    }
  }
  return samples[samples.length - 1][1];
}
