# A person's walk, for the robots: reads recordings of people walking (BVH, from the CMU motion capture library,
# mocap.cs.cmu.edu, free for all uses), averages their steady strides into one, evens left with right, and writes it as
# a few sines a curve (lib/centre/walk.js).
#   python3 -I scripts/walk.py [-w lib/centre/walk.js] <file.bvh> ...
import sys, re, math, json
import numpy as np
LEG = 0.92  # the robot's hip to ankle, m (Android.jsx)

def load(path):
    head, body = open(path).read().split("MOTION")
    names, parent, offset, chans, stack = [], [], [], [], []
    for line in head.split("\n"):
        w = line.split()
        if not w: continue
        if w[0] in ("ROOT", "JOINT", "End"):
            names.append(w[1] if w[0] != "End" else names[stack[-1]] + "End"); parent.append(stack[-1] if stack else -1); offset.append(None); chans.append([])
        elif w[0] == "{": stack.append(len(names) - 1)
        elif w[0] == "}": stack.pop()
        elif w[0] == "OFFSET": offset[-1] = [float(x) for x in w[1:4]]
        elif w[0] == "CHANNELS": chans[-1] = w[2:]
    rows = body.strip().split("\n"); dt = float(rows[1].split()[-1]); data = np.array([[float(x) for x in r.split()] for r in rows[2:]])[1:]
    n = len(data); R, P, c = {}, {}, 0
    def rot(axis, a):
        a = np.radians(a); s, k, o, z = np.sin(a), np.cos(a), np.ones(n), np.zeros(n)
        return np.array({"X": [[o, z, z], [z, k, -s], [z, s, k]], "Y": [[k, z, s], [z, o, z], [-s, z, k]], "Z": [[k, -s, z], [s, k, z], [z, z, o]]}[axis]).transpose(2, 0, 1)
    for i, name in enumerate(names):
        r, t = np.repeat(np.eye(3)[None], n, 0), np.repeat(np.array(offset[i])[None], n, 0)
        for ch in chans[i]:
            if ch.endswith("position"): t[:, "XYZ".index(ch[0])] = data[:, c]
            else: r = r @ rot(ch[0], data[:, c])
            c += 1
        if parent[i] < 0: R[name], P[name] = r, t
        else: q = names[parent[i]]; R[name] = R[q] @ r; P[name] = P[q] + (R[q] @ t[..., None])[..., 0]
    return P, R, dt

def strides(path, say=True):
    P, R, dt = load(path); n = len(P["Hips"])
    leg = np.mean([np.linalg.norm(P[s + "UpLeg"] - P[s + "Leg"], axis=1).mean() + np.linalg.norm(P[s + "Leg"] - P[s + "Foot"], axis=1).mean() for s in ("Left", "Right")]); k = LEG / leg
    hips = (P["LeftUpLeg"] + P["RightUpLeg"]) / 2 * k
    go = hips[-1] - hips[0]; go[1] = 0; go /= np.linalg.norm(go); right = np.cross(go, [0, 1, 0])
    # everything in the walker's frame: x right, y up, z back
    F = np.array([right, [0, 1, 0], -go]); at = {j: p * k @ F.T for j, p in P.items()}; H = hips @ F.T
    ahead = -(at["LeftFoot"][:, 2] - H[:, 2]); m = int(0.25 / dt)
    hits = [i for i in range(m, n - m) if ahead[i] == ahead[i - m:i + m + 1].max() and ahead[i] > 0.12]
    out = []
    for a, b in zip(hits, hits[1:]):
        T = (b - a) * dt; run = H[b] - H[a]; v = -run[2] / T
        if not 0.8 < T < 1.7 or abs(run[0]) > 0.14: continue
        t = np.linspace(a, b, 128, endpoint=False); u = (t - a) / (b - a)
        def s(x): return np.array([np.interp(t, np.arange(n), x[:, i]) for i in range(x.shape[1])]).T
        base = H[a] + np.outer(u, run); floor = min(at["LeftFoot"][a:b, 1].min(), at["RightFoot"][a:b, 1].min())
        rec = {}
        for j in ("LeftFoot", "RightFoot", "LeftToeBase", "RightToeBase", "LeftHand", "RightHand", "LeftForeArm", "RightForeArm", "LeftArm", "RightArm", "LeftUpLeg", "RightUpLeg", "Neck", "Head"):
            q = s(at[j]) - base; q[:, 1] = s(at[j])[:, 1] - floor; rec[j] = q
        q = s(H) - base; q[:, 1] = s(H)[:, 1] - floor; rec["Hip"] = q
        out.append((T, v, rec))
    if say: print(path.split("/")[-1], "strides", len(out), " ".join(f"{T:.2f}s {v:.2f}m/s" for T, v, _ in out))
    return out
if __name__ == "__main__":
    args = sys.argv[1:]; to = args[args.index("-w") + 1] if "-w" in args else None
    if to: args = [a for a in args if a not in ("-w", to)]
    S = [s for a in args for s in strides(a)]

    # one stride: 0 is the moment the left foot leaves the floor. Left and right are averaged, half a stride apart
    N, FLIP = 128, np.array([-1, 1, 1]); PAIR = ["Foot", "ToeBase", "Hand", "ForeArm", "Arm", "UpLeg"]; total = None
    def off(rec, v, T):  # when the toes start forward
        z = rec["LeftToeBase"][:, 2] - v * T * np.arange(N) / N; sp = -np.gradient(np.r_[z, z[:1] - v * T]) [:N] * N / T
        lo = [i for i in range(N) if sp[i] > 0.35 * v and sp[i - 1] <= 0.35 * v]; return max(lo, key=lambda i: rec["LeftFoot"][i, 1])
    Ts, vs, recs = [], [], []
    for T, v, rec in S:
        if not 1.0 < T < 1.3 or not 1.0 < v < 1.45: continue
        o = off(rec, v, T); r = {j: np.roll(q, -o, 0) for j, q in rec.items()}
        for flip in (0, 1):
            m = {}
            for j in PAIR:
                L, Rr = r["Left" + j], r["Right" + j]
                m["Left" + j], m["Right" + j] = (L, Rr) if not flip else (np.roll(Rr, -N // 2, 0) * FLIP, np.roll(L, -N // 2, 0) * FLIP)
            for j in ("Hip", "Neck", "Head"): m[j] = r[j] if not flip else np.roll(r[j], -N // 2, 0) * FLIP
            recs.append(m)
        Ts.append(T); vs.append(v)
    A = {j: np.mean([r[j] for r in recs], 0) for j in recs[0]}; T, V = float(np.mean(Ts)), float(np.mean(vs)); ph = np.arange(N) / N
    print("used", len(Ts), f"T {T:.3f} V {V:.3f} stride {T * V:.3f}")
    run = -V * T * ph; hip, foot, toe = A["Hip"], A["LeftFoot"], A["LeftToeBase"]
    flat = np.percentile(foot[:, 1], 8)
    # the foot over the floor: how it is pitched (against how it stands), and where its ankle is
    d = toe - foot; pitch = np.arctan2(d[:, 1], -d[:, 2]); mid = (foot[:, 2] + run); speed = np.abs(np.gradient(mid)) * N / T
    w = [i for i in range(N) if 0.5 < ph[i] < 0.75]; pitch = pitch - np.mean(pitch[w])
    land = next(i for i in range(N // 4, N) if speed[i] < 0.35 * V)
    print("lands at", ph[land], "pitch", pitch.min(), pitch.max(), "ankle rise", foot[:, 1].max() - flat, "hip", hip[:, 1].min() - flat, hip[:, 1].max() - flat, "width", (A["RightFoot"] - foot)[:, 0].mean())
    def yaw(l, r): q = A[r] - A[l]; return np.arctan2(-q[:, 2], q[:, 0]), np.arctan2(q[:, 1], np.hypot(q[:, 0], q[:, 2]))
    py, pr = yaw("LeftUpLeg", "RightUpLeg"); ty, tr = yaw("LeftArm", "RightArm")
    sh = (A["LeftArm"] + A["RightArm"]) / 2; lean = np.arctan2(-(sh - hip)[:, 2], (sh - hip)[:, 1]); tilt = np.arctan2((sh - hip)[:, 0], (sh - hip)[:, 1])
    arm = np.linalg.norm(A["LeftArm"] - A["LeftForeArm"], axis=1).mean() + np.linalg.norm(A["LeftForeArm"] - A["LeftHand"], axis=1).mean(); g = 0.486 / arm
    hand, elbow = (A["LeftHand"] - A["LeftArm"]) * g, (A["LeftForeArm"] - A["LeftArm"]) * g
    fore = hand - elbow; w0 = -mid / (V * T)  # how far along its stride the foot is
    curves = {"along": w0 - ph, "pitch": pitch, "rise": foot[:, 1] - flat, "wide": foot[:, 0], "hipX": hip[:, 0], "hipY": hip[:, 1] - flat, "hipZ": hip[:, 2] - hip[:, 2].mean(),
              "pelvisYaw": py, "pelvisRoll": pr, "yaw": ty, "roll": tr, "lean": lean - lean.mean(), "handX": hand[:, 0], "handY": hand[:, 1], "handZ": hand[:, 2], "fore": np.arctan2(fore[:, 1], -fore[:, 2])}
    ahead = -(foot[:, 2] - hip[:, 2])
    print("foot ahead of the hips: leaving", ahead[0], "landing", ahead[land], "mid stance along", w0[int(.6 * N)] - w0[int(.5 * N)])
    if to:
        def sines(c, K=7): f = np.fft.rfft(c) / N; return [round(float(f[0].real), 4)] + [round(float(x), 4) for k in range(1, K + 1) for x in (2 * f[k].real, -2 * f[k].imag)]
        for k, c in curves.items():
            f = sines(c); r = f[0] + sum(f[2 * j - 1] * np.cos(2 * np.pi * j * ph) + f[2 * j] * np.sin(2 * np.pi * j * ph) for j in range(1, 8)); print(f"  {k:10s} {c.min():.3f} to {c.max():.3f}  fit within {np.abs(r - c).max():.4f}")
        open(to, "w").write("""// A person's walk, written by scripts/walk.py: %d strides of one relaxed walker (subject 16 of the CMU motion capture library,
// mocap.cs.cmu.edu), averaged and scaled to the robot's legs. `at(curve, u)`: u is the part of the stride gone by since
// the left foot left the floor; what the right side does is the same, half a stride later and the other way about.
export const T = %.3f, V = %.3f, LAND = %.3f, REACH = %.3f; // seconds a stride, metres a second; when the foot lands, and how far ahead of the hips
const CURVES = {
%s
};
export function at(name, u) {
  const c = CURVES[name];
  let y = c[0];
  for (let k = 1; k < c.length; k += 2) { const a = Math.PI * (k + 1) * u; y += c[k] * Math.cos(a) + c[k + 1] * Math.sin(a); }
  return y;
}
""" % (len(Ts), T, V, ph[land], ahead[land], "\n".join(f"  {k}: {json.dumps(sines(c))}," for k, c in curves.items())))
