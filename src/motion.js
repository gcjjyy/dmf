import {Euler,Quaternion,Vector3} from 'three'
import {roundhouse} from './striking.js'
import {physique} from './physique.js'
import {ready,styleAction,cycleFrames} from './styles-motion.js'
import {maneuvers,buildManeuvers,crouch,hover} from './maneuvers.js'
export {maneuvers} from './maneuvers.js'

// 60 Hz clip data. Positions in metres, angles in radians, YZX rotation order.
// Wrists and elbow poles are offsets from their own shoulder in world axes.
// Ankles stay in world space so a planted foot never slides with the pelvis.
export const moves = [
  ['idle',  '기본 자세',   96],
  ['jab',   '잽',         22, [ 6,  8], 'leftHand'],
  ['cross', '스트레이트',  30, [10, 13], 'rightHand'],
  ['hook',  '훅',         34, [12, 15], 'leftHand'],
  ['front', '앞차기',      42, [15, 19], 'rightFoot'],
  ['high',  '하이킥',      52, [21, 25], 'rightFoot'],
  ['guard', '가드',        40],
  ['squat', '앉기',        48],
  ['jump',  '점프',        55],
].map(([id, name, frames, active = null, limb = null]) => ({ id, name, frames, active, limb }));

const base = {
  hip: [0, .91, 0], hipYaw: -.43,
  body: [.025, -.71, -.11], head: [0, -.06, -.075],
  leftFoot: [.355, .095, -.185], rightFoot: [-.335, .095, .185],
  leftToe: [0, .12, 0], rightToe: [0, -.83, 0],
  leftHand: [.308, .035, .052], rightHand: [.255, -.041, .004],
  leftElbow: [.12, -.52, -.17], rightElbow: [.11, -.51, .136],
  leftKnee: [.52, -.25, -.32], rightKnee: [.31, -.26, .538],
};

// Monotone Hermite interpolation keeps contact holds flat and prevents overshoot.
function slope(before, after) {
  return before * after <= 0 ? 0 : 2 * before * after / (before + after);
}

function interpolate(a, b, c, d, key, t) {
  const dt = c[0] - b[0];
  const u = (t - b[0]) / dt;
  const mid = (c[key] - b[key]) / dt;
  const v0 = a && slope((b[key] - a[key]) / (b[0] - a[0]), mid);
  const v1 = d && slope(mid, (d[key] - c[key]) / (d[0] - c[0]));
  return b[key] + dt * u * (u * (3 - 2 * u) * mid
    + (1 - u) * ((1 - u) * (v0 || 0) - u * (v1 || 0)));
}

const catalogue = new Map([...moves, ...maneuvers].map(m => [m.id, m]));

// Tracks leave from and return to a neutral pose, normally the open stance.
// Whoever gives a key for the first or the last frame decides that himself.
const single = new Set(['hipYaw', 'spin', 'flip', 'tilt', 'size']);
export function track(end, tracks, stance = base, rest = stance) {
  const channels = Object.entries(tracks).map(([key, values]) => {
    // A stance need not know every channel. Three numbers are missing then, not one.
    const none = key === 'size' ? 1 : single.has(key) ? 0 : [0, 0, 0];
    const from = [stance[key] ?? none].flat(), to = [rest[key] ?? none].flat();
    return [key, [...values[0][0] > 1 ? [[1, ...from]] : [], ...values, ...values.at(-1)[0] < end ? [[end, ...to]] : []]];
  });
  const moving = Object.keys(stance).filter(key => !(key in tracks) && stance !== rest && Array.isArray(stance[key]));
  return t => {
    const p = { ...stance };
    for (const key of moving) p[key] = stance[key].map((x, j) => x + ((rest[key] ?? stance[key])[j] - x) * smooth((t - 1) / (end - 1)));
    for (const [key, keys] of channels) {
      const last = keys.length - 1;
      if (t <= keys[0][0] || t >= keys[last][0]) {
        const row = keys[t <= keys[0][0] ? 0 : last];
        p[key] = single.has(key) ? row[1] : row.slice(1);
        continue;
      }
      const i = keys.findIndex((k, j) => j && t <= k[0]);
      const sample = n => interpolate(keys[i - 2], keys[i - 1], keys[i], keys[i + 1], n, t);
      p[key] = single.has(key) ? sample(1) : [sample(1), sample(2), sample(3)];
    }
    return p;
  };
}
const clip = (id, tracks, stance) => track(catalogue.get(id).frames, tracks, stance);
// The poses a move of a fighter's own may begin and end with. Standing is the way
// that fighter waits, not the open stance of the classic clips.
export const bearing = (character, name = 'stand') => typeof name === 'object' ? { ...base, ...name } :
  name === 'crouch' ? crouch : name === 'air' ? hover : { ...base, ...ready(character, 1) };

function idle(t) {
  const cycle = (t - 1) * Math.PI * 2 / 96;
  const shift = Math.sin(cycle);
  const bounce = Math.sin(2 * cycle);
  const breath = 1 - Math.cos(cycle);
  return {
    ...base,
    hip: [.034 * shift, .91 + .016 * bounce, -.017 * shift],
    hipYaw: -.43 - .042 * shift,
    body: [.025 + .012 * shift, -.71 - .07 * shift, -.11 + .018 * breath],
    head: [.013 * shift, -.06 + .018 * shift, -.075 - .015 * bounce],
    leftHand: [.308 + .024 * bounce, .035 + .016 * shift, .052 + .012 * breath],
    rightHand: [.255 - .016 * shift, -.041 - .017 * bounce, .004 + .008 * shift],
  };
}

const jab = clip('jab', {
  hip: [[3, -.014, .894, .01], [7, .075, .917, -.026], [12, .051, .89, -.02], [18, -.008, .901, 0]],
  hipYaw: [[3, -.38], [6, -.68], [9, -.65], [16, -.4]],
  body: [[3, .02, -.63, -.1], [6, .125, -1.12, -.18], [8, .12, -1.09, -.18], [15, .02, -.66, -.09]],
  head: [[7, -.045, .015, -.126], [15, 0, -.05, -.061]],
  leftHand: [[3, .272, .005, .044], [5, .492, .031, -.011], [6, .602, .044, -.019],
    [8, .606, .04, -.017], [11, .337, .055, .029], [15, .25, -.013, .044]],
  leftElbow: [[3, .14, -.45, -.19], [6, .3, -.16, -.36], [9, .26, -.21, -.35], [14, .14, -.48, -.24]],
  rightHand: [[6, .332, -.003, .021], [10, .32, .012, .02], [16, .266, -.014, .02]],
  rightFoot: [[3, ...base.rightFoot], [7, -.311, .134, .21], [13, ...base.rightFoot]],
  rightToe: [[3, ...base.rightToe], [7, 0, -.71, -.29], [13, ...base.rightToe]],
});

const cross = clip('cross', {
  hip: [[4, -.06, .872, .026], [9, .12, .891, -.064], [12, .153, .904, -.077],
    [16, .122, .883, -.05], [24, -.011, .89, .001]],
  hipYaw: [[4, -.6], [9, .35], [12, .47], [17, .08], [24, -.5]],
  body: [[4, .046, -.84, -.091], [7, -.01, -.18, -.16], [11, -.118, .74, -.223],
    [14, -.089, .668, -.205], [21, .01, -.48, -.125], [26, .03, -.766, -.09]],
  head: [[4, -.02, -.04, -.117], [11, .026, .041, -.135], [22, .01, -.08, -.05]],
  rightHand: [[4, .22, -.049, .051], [7, .264, -.035, -.02], [9, .481, .039, -.052],
    [10, .594, .064, -.057], [12, .61, .063, -.062], [13, .603, .058, -.056],
    [18, .207, -.016, -.058], [23, .188, -.07, .008]],
  rightElbow: [[5, .08, -.43, .25], [10, .29, -.14, .39], [13, .28, -.183, .35], [21, .127, -.46, .16]],
  leftHand: [[4, .346, .028, .045], [9, .252, .037, .031], [12, .31, .048, .009], [19, .206, .019, .003]],
  rightFoot: [[4, ...base.rightFoot], [9, -.268, .157, .262], [13, -.247, .176, .275],
    [19, -.29, .142, .241], [25, ...base.rightFoot]],
  rightToe: [[4, ...base.rightToe], [10, 0, -.13, -.51], [13, 0, .026, -.608], [24, ...base.rightToe]],
  rightKnee: [[4, .33, -.25, .55], [10, .59, -.17, .17], [16, .53, -.21, .19]],
});

const hook = clip('hook', {
  hip: [[6, .045, .838, -.078], [10, .038, .879, -.071], [15, .019, .928, .017],
    [20, -.039, .887, .046], [27, .01, .895, 0]],
  hipYaw: [[6, .08], [14, -.97], [18, -.96], [28, -.37]],
  body: [[6, -.134, .02, -.19], [9, -.065, -.35, -.155], [15, .14, -1.45, -.109],
    [19, .113, -1.461, -.061], [28, .019, -.632, -.13]],
  head: [[6, -.125, .106, -.097], [15, .05, -.18, -.146], [21, .074, -.2, -.086]],
  leftHand: [[6, .226, -.081, -.09], [9, .312, .017, -.348], [11, .424, .037, -.247],
    [13, .447, .026, -.053], [15, .391, .013, .174], [18, .292, -.014, .258],
    [24, .214, -.053, .072], [29, .292, -.012, .021]],
  leftElbow: [[6, .07, -.38, -.3], [10, .175, -.092, -.51], [13, .26, -.01, -.52],
    [16, .405, .034, -.234], [20, .366, -.109, -.239], [27, .16, -.494, -.18]],
  rightHand: [[6, .184, .04, -.05], [14, .316, -.079, .072], [20, .332, -.018, .076], [28, .25, .008, .009]],
  leftFoot: [[7, ...base.leftFoot], [15, .383, .138, -.267], [20, .381, .134, -.263], [29, ...base.leftFoot]],
  leftToe: [[7, ...base.leftToe], [15, 0, -.67, -.303], [20, 0, -.628, -.27], [29, ...base.leftToe]],
  leftKnee: [[6, .55, -.3, -.23], [16, .57, -.219, .077], [20, .554, -.222, .07]],
});

// Lift the knee first, then unfold the lower leg. Re-chamber before planting.
const front = clip('front', {
  hip: [[5, .016, .823, -.027], [9, .176, .904, -.086], [13, .295, .963, -.105],
    [18, .366, .987, -.097], [24, .298, .94, -.097], [31, .137, .849, -.047],
    [35, .011, .853, .018]],
  hipYaw: [[5, -.59], [12, .18], [17, .429], [24, .09], [34, -.599]],
  body: [[5, .06, -.886, -.185], [11, .019, -.348, .018], [16, .051, -.11, .386],
    [19, .045, -.062, .41], [25, -.057, -.199, .102], [33, .062, -.758, -.19]],
  head: [[5, 0, -.105, -.129], [12, -.056, .09, -.044], [18, .035, .068, -.208],
    [25, .012, .09, -.13], [35, 0, -.083, -.074]],
  leftHand: [[6, .317, .095, .062], [12, .224, .047, .071], [17, .237, -.116, .049],
    [23, .198, .028, .045], [34, .331, .05, .04]],
  rightHand: [[5, .206, .043, .021], [10, .274, .019, .079], [17, -.147, -.47, .169],
    [20, -.195, -.429, .162], [28, .212, -.077, .113], [34, .22, .012, .008]],
  rightElbow: [[6, .103, -.491, .149], [17, -.412, -.294, .242], [23, -.29, -.28, .32]],
  rightFoot: [[5, ...base.rightFoot], [8, -.119, .279, .087], [12, .652, .626, .029],
    [14, .932, 1.007, -.004], [16, 1.214, 1.277, -.026], [18, 1.245, 1.296, -.03],
    [19, 1.209, 1.264, -.025], [23, .698, .719, .061], [26, .388, .551, .074],
    [30, -.218, .223, .16], [33, ...base.rightFoot]],
  rightToe: [[5, ...base.rightToe], [8, 0, -.51, -.81], [12, .018, -.051, -.21],
    [16, -.047, .027, 1.023], [19, -.049, .026, .992], [24, 0, -.07, -.407],
    [29, 0, -.55, -.901], [33, ...base.rightToe]],
  rightKnee: [[4, .41, -.224, .388], [9, .572, .198, .18], [13, .391, .49, .065],
    [18, .241, .58, .04], [24, .43, .46, .104], [29, .497, -.081, .244]],
  leftKnee: [[7, .528, -.275, -.236], [18, .551, -.264, -.118], [27, .538, -.267, -.197]],
});

// A roundhouse sweeps in depth as well as height. The support ankle turns
// around the ball of the foot while the shoulders counterbalance the kick.
const highTrack = clip('high', {
  hip: [[6, -.033, .815, -.016], [12, .167, .887, -.116], [17, .321, .951, -.085],
    [22, .406, 1.001, -.071], [26, .42, .996, -.075], [31, .337, .91, -.069],
    [38, .138, .849, -.035], [43, -.024, .85, .023]],
  hipYaw: [[6, -.707], [13, .025], [21, .967], [26, 1.212], [32, .414], [43, -.648]],
  body: [[6, .049, -.873, -.21], [12, -.141, -.139, -.047], [17, -.225, .168, .231],
    [23, -.325, .442, .474], [27, -.263, .511, .352], [35, -.047, -.258, -.045], [43, .069, -.88, -.216]],
  head: [[8, -.066, -.053, -.14], [14, -.136, .128, -.05], [23, -.186, .093, -.118],
    [29, -.11, .169, -.158], [42, .031, -.091, -.046]],
  leftHand: [[7, .377, .036, .02], [13, .196, .067, .061], [23, .252, .011, .098],
    [31, .233, .014, .084], [40, .348, .04, .046]],
  // Let the elbow lead the counter-swing. The glove drops outside the
  // kicking thigh and comes back up in front of the elbow.
  rightHand: [[7, .256, .017, .049], [12, .287, -.063, .097],
    [16, .205, -.258, .208], [20, .095, -.398, .327],
    [24, .026, -.438, .348], [27, .048, -.43, .343],
    [32, .171, -.324, .227], [37, .272, -.091, .111], [43, .268, -.013, .041]],
  rightElbow: [[7, .071, -.499, .165], [12, -.12, -.491, .227],
    [16, -.271, -.402, .319], [21, -.393, -.226, .474],
    [25, -.354, -.198, .486], [30, -.341, -.347, .316],
    [35, -.149, -.466, .226], [42, .073, -.504, .178]],
  rightKnee: [[6, .301, -.204, .572], [43, .41, -.224, .388]],
  leftKnee: [[9, ...base.leftKnee], [14, .347, -.227, -.507], [23, -.172, -.35, -.57],
    [27, -.203, -.29, -.575], [34, .212, -.244, -.578], [43, ...base.leftKnee]],
  leftToe: [[9, ...base.leftToe], [14, 0, .88, 0], [22, 0, 1.852, 0],
    [27, 0, 1.925, 0], [34, 0, 1.034, 0], [43, ...base.leftToe]],
});

// Frame, knee heading, thigh lift, inward roll, knee flexion, ankle extension,
// ankle follow weight, pelvis tilt. Angles are in degrees.
const swing = [
  [ 6, -78.19, 32.917, 36.745, 66.532,  0, 0, 0],
  [10, -68,  40, 55,  84, 10, .67, -3],
  [13, -57,  65, 61,  98, 23, 1, -7],
  [16, -34,  99, 59, 105, 34, 1, -12],
  [19,  -5, 124, 64,  74, 42, 1, -17],
  [21,   7, 138, 69,  34, 49, 1, -21],
  [23,  12, 138, 78,  10, 51, 1, -22],
  [25,  18, 138, 79,  16, 51, 1, -21],
  [28,   2, 123, 67,  74, 44, 1, -17],
  [31,  -13, 103, 46,  99, 34, 1, -12],
  [34, -26,  76, 45, 105, 23, 1, -8],
  [38, -52,  42, 45,  92, 12, .78, -3],
  [41, -65,  25, 42,  72,  6, .27, 0],
  [43, -65.671, 20.501, 40.634, 58.815, 0, 0, 0],
];

function high(t,character) {
  const p = highTrack(t);
  // Pivot around the ball of the supporting foot without translating it.
  const yaw = p.leftToe[1], home = base.leftToe[1], pivot = .16;
  p.leftFoot = [base.leftFoot[0] + pivot * (Math.cos(home) - Math.cos(yaw)),
    base.leftFoot[1], base.leftFoot[2] + pivot * (Math.sin(yaw) - Math.sin(home))];
  if (t <= 6 || t >= 43) return p;

  // Drive the swing from the hip. Folding the shin along the same hinge
  // through extension and recovery keeps the knee on one side of the leg.
  const i = swing.findIndex(row => row[0] >= t);
  const sample = k => interpolate(swing[i-2],swing[i-1],swing[i],swing[i+1],k,t);
  const [heading,lift,roll,flex] = roundhouse(character,t,...[1,2,3,4].map(k=>sample(k)*Math.PI/180))
  const [point,tilt]=[5,7].map(k=>sample(k)*Math.PI/180)
  const {sin,cos} = Math;
  p.hipTilt = tilt;
  p.rightAnkle = { point, follow: sample(6) };
  const socket = [.11*sin(p.hipYaw)*cos(tilt), -.11*sin(tilt), .11*cos(p.hipYaw)*cos(tilt)];
  const thigh = [cos(heading)*sin(lift), -cos(lift), -sin(heading)*sin(lift)];
  const forward = [cos(heading)*cos(lift)*cos(roll) - sin(heading)*sin(roll),
    sin(lift)*cos(roll), -sin(heading)*cos(lift)*cos(roll) - cos(heading)*sin(roll)];
  p.rightKnee = socket.map((x,j) => x + .46*thigh[j]);
  p.rightFoot = p.rightKnee.map((x,j) =>
    p.hip[j] + x + .455*(cos(flex)*thigh[j] - sin(flex)*forward[j]));
  return p;
}

const guard = clip('guard', {
  hip: [[7, -.055, .868, .014], [13, -.041, .881, .019], [29, -.033, .872, .008]],
  hipYaw: [[8, -.325], [31, -.357]],
  body: [[6, .038, -.49, -.203], [13, .046, -.558, -.186], [28, .028, -.602, -.194]],
  head: [[6, -.043, -.119, -.247], [14, -.014, -.101, -.198], [30, .008, -.088, -.218]],
  leftHand: [[6, .181, .126, .112], [12, .179, .119, .124], [29, .19, .111, .115]],
  rightHand: [[6, .372, .126, -.038], [13, .378, .117, -.04], [29, .38, .131, -.043]],
  leftElbow: [[6, .204, -.527, .064], [29, .213, -.53, .044]],
  rightElbow: [[6, .361, -.559, .009], [29, .378, -.549, .017]],
});

const squat = clip('squat', {
  hip: [[6, -.033, .828, -.007], [13, -.077, .525, .004], [19, -.079, .568, .014],
    [31, -.068, .54, .014], [42, -.009, .923, -.005]],
  hipYaw: [[13, -.293], [32, -.306]],
  body: [[8, .013, -.525, -.215], [14, .044, -.548, -.359], [21, .032, -.625, -.277],
    [32, .018, -.609, -.315], [42, .034, -.655, -.09]],
  head: [[14, .025, -.032, .061], [33, .018, .01, .048], [43, -.008, -.063, -.092]],
  leftHand: [[11, .269, .096, .063], [17, .318, .068, .06], [32, .285, .089, .072], [40, .29, -.015, .04]],
  rightHand: [[12, .325, .061, .04], [32, .317, .059, .042], [42, .241, -.06, .016]],
  leftKnee: [[13, .52, -.06, -.271], [33, .522, -.053, -.275]],
  rightKnee: [[13, .375, -.07, .467], [33, .387, -.066, .458]],
  rightToe: [[6, ...base.rightToe], [13, 0, -.83, -.637], [32, 0, -.83, -.599], [42, ...base.rightToe]],
  rightFoot: [[6, ...base.rightFoot], [13, -.272, .173, .252], [32, -.279, .171, .248], [42, ...base.rightFoot]],
});

const jumpTrack = clip('jump', {
  hip: [[6, -.048, .693, .005], [8, -.044, .705, .001], [12, -.012, .976, -.008],
    [29, .003, 1.37, .002], [46, -.012, .976, -.008], [50, -.049, .715, .009], [51, -.045, .733, .011]],
  body: [[7, .034, -.581, -.31], [12, .016, -.57, -.037], [21, .053, -.831, -.099],
    [30, .049, -.96, -.188], [43, .02, -.766, -.095], [50, .031, -.61, -.283]],
  head: [[8, 0, -.035, -.026], [13, -.018, -.015, .082], [28, -.027, .005, -.151],
    [45, .015, -.045, -.11], [51, 0, -.037, -.027]],
  leftFoot: [[10, ...base.leftFoot], [12, .36, .173, -.18], [20, .39, .74, -.241],
    [29, .391, 1.01, -.257], [36, .337, .765, -.237], [46, .36, .173, -.18], [48, ...base.leftFoot]],
  rightFoot: [[8, ...base.rightFoot], [12, -.281, .173, .242], [19, -.357, .68, .244],
    [27, -.266, .899, .326], [36, -.301, .811, .288], [46, -.281, .173, .242], [48, ...base.rightFoot]],
  leftToe: [[10, ...base.leftToe], [13, 0, .171, -.697], [28, 0, .137, -.593],
    [40, 0, .168, -.803], [46, 0, .15, -.55], [48, ...base.leftToe]],
  rightToe: [[8, ...base.rightToe], [12, 0, -.83, -.589], [21, 0, -.518, -1.1],
    [32, 0, -.56, -.996], [46, 0, -.83, -.589], [48, ...base.rightToe]],
  leftKnee: [[12, .471, -.217, -.124], [27, .524, .288, -.064], [43, .577, -.067, -.137]],
  rightKnee: [[10, .396, -.177, .415], [29, .38, -.039, .479], [42, .32, -.157, .475]],
  leftHand: [[7, .188, -.267, .075], [14, .283, .23, .065], [30, .301, .073, .054],
    [46, .387, -.07, .029], [50, .35, -.122, .087]],
  rightHand: [[7, .067, -.345, .105], [14, .293, .136, .015], [30, .315, -.066, .081],
    [46, .258, -.151, .143], [50, .18, -.234, .12]],
  rightElbow: [[8, -.252, -.415, .239], [16, .119, -.456, .156], [31, .062, -.388, .291],
    [47, -.179, -.446, .277]],
});

function jump(t) {
  const p = jumpTrack(t);
  if (t >= 12 && t <= 46) {
    const seconds = (t - 12) / 60;
    p.flight = .5 * 9.81 * seconds * (34 / 60 - seconds);
    p.hip[1] = .976 + p.flight;
  }
  return p;
}

const extras=buildManeuvers(clip)
const clips = { idle, jab, cross, hook, front, high, guard, squat, jump };
const add = (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];

export function movesFor(character){
  return character?[{...moves[0],frames:cycleFrames},...moves.slice(1)]:moves
}

const scale=(v,k)=>v.map(x=>x*k)
const delta=(a,b)=>a.map((x,j)=>x-b[j])
const smooth=x=>{x=Math.max(0,Math.min(1,x));return x*x*(3-2*x)}

// Retarget clips in metres. A change of hip width moves the sockets outward
// but must never drag a planted ankle as the pelvis turns.
function legs(p,q,id,f){
  const {leg,waist,foot}=q
  const {sin,cos}=Math
  const tilt=p.hipTilt??0
  const axis=[sin(p.hipYaw)*cos(tilt),-sin(tilt),cos(p.hipYaw)*cos(tilt)]
  const rest=[sin(base.hipYaw),0,cos(base.hipYaw)]
  const width=.11*(waist-leg)
  const airborne=p.flight??0
  const offset=[0,q.sole*foot-.095*leg+airborne*(1-leg),0]
  const anchored=add(scale(p.hip,leg),offset)
  const kick=id==='high'||id==='front'
  const weight=id==='high'?smooth((f-6)/4)*smooth((43-f)/5):
    id==='front'?smooth((f-5)/5)*smooth((33-f)/5):0
  const yaw=p.leftToe[1], home=base.leftToe[1]
  const pivot=id==='high'?scale([cos(home)-cos(yaw),0,sin(yaw)-sin(home)],.16*(foot-leg)):[0,0,0]
  // Lock the ball of the support foot. Move the pelvis with the pivot so
  // the raised leg retains its exact knee flexion and ankle rotation.
  const correction=add(pivot,scale(delta(axis,rest),width*weight))
  p.hip=add(anchored,correction)
  for(const side of ['left','right']){
    const s=side==='left'?-1:1
    const k=side+'Knee',a=side+'Foot'
    p[k]=add(scale(p[k],leg),scale(axis,s*width))
    const target=add(scale(p[a],leg),offset)
    let shift=scale(rest,s*width)
    if(s<0)shift=add(shift,pivot)
    else if(kick)shift=add(shift,add(correction,scale(delta(axis,rest),width*weight)))
    p[a]=add(target,shift)
    const angle=p[side+'Toe'][2]
    if(angle<0 && !p[side+'Ankle']){
      p[a][1]=Math.max(p[a][1],foot*(q.sole*cos(angle)-q.toe*sin(angle)))
    }
    if(p[side+'Ankle']){
      // Extra room for long boots during the toe-down lift and retraction.
      // Keep the full-extension frames untouched.
      const lift=smooth((f-6)/3)*smooth((14-f)/4)
      const lower=smooth((f-34)/4)*smooth((43-f)/4)
      const length=Math.max(0,q.toe*foot-.233*leg)
      p[a][1]+=length*(lift*.55+lower*.85)
    }
    // The shorter the legs the sooner a wide stance reaches full extension.
    // Give a little at the pelvis rather than pulling either boot off the mat.
    const socket=scale(axis,.11*s*waist)
    const [dx,,dz]=delta(add(p.hip,socket),p[a])
    const vertical=Math.sqrt(Math.max(0,(.915*leg-.00002)**2-dx*dx-dz*dz))
    p.hip[1]=Math.min(p.hip[1],p[a][1]+vertical-socket[1])
  }
}

// Turns the whole body: `spin` about the vertical, `flip` head over heels, falling
// backwards when positive, `tilt` onto its side. The hips are the middle of it.
const turn=new Quaternion(),own=new Quaternion(),angles=new Euler(),arrow=new Vector3()
const places=['leftHand','rightHand','leftElbow','rightElbow','leftFoot','rightFoot','leftKnee','rightKnee']
function whirl(p){
  const {spin=0,flip=0,tilt=0}=p
  if(!spin&&!flip&&!tilt)return
  turn.setFromEuler(angles.set(tilt,spin,flip,'YZX'))
  for(const key of places){
    arrow.fromArray(p[key].map((x,j)=>x-p.hip[j])).applyQuaternion(turn)
    p[key]=[p.hip[0]+arrow.x,p.hip[1]+arrow.y,p.hip[2]+arrow.z]
  }
  const turned=(x,y,z)=>{
    own.setFromEuler(angles.set(x,y,z,'YZX')).premultiply(turn)
    angles.setFromQuaternion(own,'YZX')
    return [angles.x,angles.y,angles.z]
  }
  for(const key of ['body','head','leftToe','rightToe'])p[key]=turned(...p[key])
  ;[p.hipTilt,p.hipYaw,p.hipPitch]=turned(p.hipTilt??0,p.hipYaw,p.hipPitch??0)
}

// A move of a fighter's own brings its clip along, see kits.js.
export function pose(id, frame = 1, character = 0, clip = null) {
  // Battle-only clips carry their own upper body from start to end.
  const special=clip||extras[id]
  const move = clip?{id}:special?catalogue.get(id):moves.find(m => m.id === id) || moves[0];
  const customized=character>=1&&character<=12&&Number.isInteger(character)
  const q=physique(character)
  const stance=customized&&move.id==='idle'
  const f=clip?frame:Math.min(stance?cycleFrames:move.frames,Math.max(1,frame))
  const p=special?special(f):stance?{...base,...ready(character,f)}:clips[move.id](f,character)
  if(customized){
    if(!stance&&!special)styleAction(p,move,f,character)
    if(special){
      for(const key of ['leftHand','rightHand']){
        const len=Math.hypot(...p[key])
        if(len>.619)p[key]=scale(p[key],.619/len)
      }
    }
    legs(p,q,move.id,f)
  }
  const [x, y, z] = p.body;
  const cx = Math.cos(x), cy = Math.cos(y), cz = Math.cos(z);
  const sx = Math.sin(x), sy = Math.sin(y), sz = Math.sin(z);
  for (const side of ['left', 'right']) {
    const offset = (side === 'left' ? -.245 : .245)*q.chest;
    // R_y * R_z * R_x * [0, .56, offset]
    const up = .56 * q.spine * cx - offset * sx;
    const across = .56 * q.spine * sx + offset * cx;
    const shoulder = add(p.hip, [across * sy - up * sz * cy, up * cz, across * cy + up * sz * sy]);
    p[side + 'Hand'] = add(shoulder, scale(p[side + 'Hand'],q.arm));
    p[side + 'Elbow'] = add(shoulder, scale(p[side + 'Elbow'],q.arm));
    p[side + 'Knee'] = add(p.hip, p[side + 'Knee']);
    // When a heel lifts, keep the tip of the toes above the mat.
    const tilt = p[side + 'Toe'][2];
    if (!customized && tilt < 0) {
      const foot = p[side + 'Foot'];
      const y = .094 * Math.cos(tilt) - .238 * Math.sin(tilt);
      p[side + 'Foot'] = [foot[0], Math.max(y, foot[1]), foot[2]];
    }
  }
  whirl(p);
  return p;
}
