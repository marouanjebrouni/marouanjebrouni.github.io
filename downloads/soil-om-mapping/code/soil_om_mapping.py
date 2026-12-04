"""Digital mapping of soil organic matter (SOM) – Meuse dataset.

A complete, reproducible pipeline:
  1. data (153 points) and descriptive statistics;
  2. variograms: initial model (nugget fixed at 0) and final model (nugget estimated),
     directional semivariance along and across the river;
  3. random 10-fold cross-validation repeated 5 times: ordinary kriging (2 variograms),
     Random Forest with covariates, regression kriging (RF + kriging of residuals);
     calibration of the kriging uncertainty, covariate importance;
  4. spatial block cross-validation (10 k-means blocks, 5 partitions);
  5. final map by ordinary kriging (40 m grid) and uncertainty map;
  6. figures, tables and GIS grids (ESRI ASCII, RD New coordinates, EPSG:28992).

Usage:  python soil_om_mapping.py data/meuse.txt  [output_folder]
Requires: numpy, pandas, scipy, matplotlib, scikit-learn, scikit-gstat, pykrige
Author: Marouan Jebrouni
"""
import sys, json, pathlib, warnings
import numpy as np, pandas as pd
import matplotlib
if "KEEP_STYLE" not in globals(): matplotlib.use("Agg")
import matplotlib.pyplot as plt
from scipy import stats
from skgstat import Variogram
from pykrige.ok import OrdinaryKriging
from sklearn.ensemble import RandomForestRegressor
from sklearn.model_selection import RepeatedKFold, GroupKFold
from sklearn.cluster import KMeans
from sklearn.metrics import mean_squared_error, r2_score
warnings.filterwarnings("ignore")

if "DATA" not in globals(): DATA = sys.argv[1] if len(sys.argv) > 1 else "data/meuse.txt"
if "OUT" not in globals(): OUT = pathlib.Path(sys.argv[2] if len(sys.argv) > 2 else ".")
OUT = pathlib.Path(OUT)
for d in ["data", "results", "gis", "figures"]: (OUT / d).mkdir(parents=True, exist_ok=True)
CELL, MASK_M, DPI = 40.0, 250.0, 220          # grid cell (m), max. distance to a sample (m), figure resolution
if not globals().get("KEEP_STYLE"):
    plt.rcParams.update({"font.size": 10, "axes.titlesize": 10, "axes.labelsize": 10, "xtick.labelsize": 8, "ytick.labelsize": 8,
                         "legend.fontsize": 9, "legend.frameon": False, "axes.spines.top": False, "axes.spines.right": False,
                         "axes.titlelocation": "left", "savefig.bbox": "tight"})
FIGS = {}

# ---------------------------------------------------------------- 1. Data
raw = pd.read_csv(DATA)
df = raw.dropna(subset=["om"]).reset_index(drop=True)
X = df[["x", "y"]].values.astype(float); z = df["om"].values.astype(float)
cov_cols = ["dist", "elev", "x", "y"]; cov = df[cov_cols].values.astype(float)
nn = np.sort(np.hypot(X[:, 0, None] - X[:, 0], X[:, 1, None] - X[:, 1]), axis=1)[:, 1]
desc = dict(n=len(z), n_raw=len(raw), mean=z.mean(), median=np.median(z), sd=z.std(ddof=1), min=z.min(), max=z.max(),
            q25=np.percentile(z, 25), q75=np.percentile(z, 75), cv_pct=100 * z.std(ddof=1) / z.mean(), skewness=stats.skew(z),
            spearman_dist=stats.spearmanr(df["dist.m"], z)[0], spearman_elev=stats.spearmanr(df["elev"], z)[0],
            extent_x_m=np.ptp(X[:, 0]), extent_y_m=np.ptp(X[:, 1]), nn_median_m=np.median(nn), nn_max_m=nn.max())
print({k: round(float(v), 3) for k, v in desc.items()})
print("Mean SOM by flooding class:", df.groupby("ffreq").om.agg(["size", "mean"]).round(2).to_dict("index"))
print("Mean SOM by soil type:", df.groupby("soil").om.agg(["size", "mean"]).round(2).to_dict("index"))
df[["x", "y", "om", "dist", "dist.m", "elev", "ffreq", "soil"]].rename(columns={
    "om": "som_pct", "dist": "dist_norm", "dist.m": "dist_m", "elev": "elev_m", "ffreq": "flood_class", "soil": "soil_type"}
).assign(id=lambda t: range(1, len(t) + 1)).set_index("id").to_csv(OUT / "data/meuse_som_153.csv")

# ---------------------------------------------------------------- 2. Variograms
VG = dict(model="spherical", n_lags=12, maxlag=1800, normalize=False)
V0 = Variogram(X, z, use_nugget=False, **VG)        # initial version: nugget fixed at 0 (scikit-gstat default)
VN = Variogram(X, z, use_nugget=True, **VG)         # final version: nugget estimated
def params(V):
    r, s, n = V.parameters; return {"range": r, "sill": s + n, "nugget": n}
P0, PN = params(V0), params(VN)
for name, V, P in [("initial (nugget = 0)", V0, P0), ("final (nugget estimated)", VN, PN)]:
    print(f"Variogram {name}: range {P['range']:.0f} m | sill {P['sill']:.2f} | nugget {P['nugget']:.2f} "
          f"({100 * P['nugget'] / P['sill']:.0f} %) | fit RMSE {V.rmse:.3f}")
# Anisotropy: river axis estimated from the points within 30 m of the river (principal axis of their coordinates),
# then experimental semivariance of the pairs oriented along and across that axis (tolerance ±22.5°).
near = df["dist.m"].values <= 30
_w, _vec = np.linalg.eigh(np.cov((X[near] - X[near].mean(0)).T))
ANG_RIV = float(np.degrees(np.arctan2(_vec[1, -1], _vec[0, -1])) % 180)     # degrees from east, counter-clockwise
def semivar_dir(theta, tol=22.5, edges=np.arange(0, 1201, 150), min_pairs=30):
    iu = np.triu_indices(len(z), 1)
    dx = (X[:, 0, None] - X[:, 0])[iu]; dy = (X[:, 1, None] - X[:, 1])[iu]
    h = np.hypot(dx, dy); ang = np.degrees(np.arctan2(dy, dx)) % 180
    sel = np.abs((ang - theta + 90) % 180 - 90) <= tol; g = 0.5 * ((z[:, None] - z)[iu]) ** 2
    out = [(h[m].mean(), g[m].mean(), int(m.sum())) for lo, hi in zip(edges[:-1], edges[1:]) for m in [sel & (h > lo) & (h <= hi)]]
    out = np.array(out); return out[out[:, 2] >= min_pairs]
DIR = {"along the river": semivar_dir(ANG_RIV), "across the river": semivar_dir((ANG_RIV + 90) % 180)}
print(f"River axis: {ANG_RIV:.0f}° from east ({int(near.sum())} points within 30 m)")
for name, r in DIR.items(): print(f"Directional {name}: gamma {np.round(r[:, 1], 1).tolist()} | pairs {r[:, 2].astype(int).tolist()}")

# ---------------------------------------------------------------- 3-4. Cross-validation
def krige(xy_tr, v_tr, xy_te, p):
    m = OrdinaryKriging(xy_tr[:, 0], xy_tr[:, 1], v_tr, variogram_model="spherical", variogram_parameters=p)
    pr, ss = m.execute("points", xy_te[:, 0], xy_te[:, 1]); return np.asarray(pr), np.sqrt(np.asarray(ss))

def run_cv(splits, importance=False):
    pred = {k: [] for k in ["OK0", "OKn", "RF", "RKn"]}; sd = {"OK0": [], "OKn": []}; obs, idx, imp = [], [], []
    for tr, te in splits:
        obs.append(z[te]); idx.append(te)
        for k, p in [("OK0", P0), ("OKn", PN)]:
            pr, s = krige(X[tr], z[tr], X[te], p); pred[k].append(pr); sd[k].append(s)
        rf = RandomForestRegressor(n_estimators=500, min_samples_leaf=3, random_state=0, oob_score=True).fit(cov[tr], z[tr])
        p_rf = rf.predict(cov[te]); pred["RF"].append(p_rf)
        res = z[tr] - rf.oob_prediction_                      # out-of-bag residuals: no over-fitted residuals
        pr, _ = krige(X[tr], res, X[te], params(Variogram(X[tr], res, use_nugget=True, **VG)))
        pred["RKn"].append(p_rf + pr)
        if importance:
            base = mean_squared_error(z[te], p_rf); rs = np.random.RandomState(1); row = []
            for j in range(cov.shape[1]):
                Xp = cov[te].copy(); Xp[:, j] = rs.permutation(Xp[:, j]); row.append(mean_squared_error(z[te], rf.predict(Xp)) - base)
            imp.append(row)
    o = np.concatenate(obs)
    out = dict(obs=o, idx=np.concatenate(idx), pred={k: np.concatenate(v) for k, v in pred.items()},
               sd={k: np.concatenate(v) for k, v in sd.items()}, imp=np.array(imp))
    out["met"] = {k: dict(rmse=mean_squared_error(o, p) ** 0.5, r2=r2_score(o, p), bias=(p - o).mean(), mae=np.abs(p - o).mean())
                  for k, p in out["pred"].items()}
    out["calib"] = {k: dict(var_z=float(((o - out["pred"][k]) / out["sd"][k]).var()),
                            c90=float(np.mean(np.abs(o - out["pred"][k]) <= 1.645 * out["sd"][k])),
                            c95=float(np.mean(np.abs(o - out["pred"][k]) <= 1.96 * out["sd"][k]))) for k in ["OK0", "OKn"]}
    return out

# Note: as in the initial version, the ordinary-kriging variogram is fitted once on the 153 points and kept fixed
# in every fold; the residual variogram of regression kriging is refitted in every fold.
CVA = run_cv(RepeatedKFold(n_splits=10, n_repeats=5, random_state=42).split(X), importance=True)
CVS_all = []
for seed in range(5):
    blocks = KMeans(n_clusters=10, n_init=10, random_state=seed).fit_predict(X)
    CVS_all.append(run_cv(GroupKFold(n_splits=10).split(X, z, blocks)))
MET = {"random_10x5": CVA["met"],
       "spatial_blocks_10x5": {k: {m: float(np.mean([c["met"][k][m] for c in CVS_all])) for m in ["rmse", "r2", "bias", "mae"]} for k in CVA["met"]}}
CAL_SP = {k: {m: float(np.mean([c["calib"][k][m] for c in CVS_all])) for m in ["var_z", "c90", "c95"]} for k in ["OK0", "OKn"]}
for sch, res in MET.items():
    for k, v in res.items(): print(f"{sch:20s} {k:4s} RMSE {v['rmse']:.2f} | R² {v['r2']:.2f} | bias {v['bias']:+.2f} | MAE {v['mae']:.2f}")
for k in ["OK0", "OKn"]:
    c = CVA["calib"][k]; print(f"Calibration {k}: var(z) {c['var_z']:.2f} | PI90 {100 * c['c90']:.0f} % | PI95 {100 * c['c95']:.0f} % "
                               f"| PI90 in spatial CV {100 * CAL_SP[k]['c90']:.0f} %")
imp_m, imp_s = CVA["imp"].mean(0), CVA["imp"].std(0)
print("Permutation importance:", {c: (round(float(a), 2), round(float(b), 2)) for c, a, b in zip(cov_cols, imp_m, imp_s)})

NAMES = {"OK0": "Ordinary kriging, nugget fixed at 0 (initial version)", "OKn": "Ordinary kriging, nugget estimated",
         "RF": "Random Forest (distance to river, elevation, x, y)", "RKn": "Regression kriging (RF + kriging of residuals)"}
pd.DataFrame([dict(method=NAMES[k], code=k, validation=sch, **{m: round(float(v[m]), 3) for m in v})
              for sch, res in MET.items() for k, v in res.items()]).to_csv(OUT / "results/cv_metrics.csv", index=False)
rep = pd.Series(CVA["idx"]).groupby(CVA["idx"]).cumcount().values + 1
pd.DataFrame({"id": CVA["idx"] + 1, "repeat": rep, "x": X[CVA["idx"], 0], "y": X[CVA["idx"], 1], "som_obs": CVA["obs"],
              "pred_ok_nugget0": CVA["pred"]["OK0"], "pred_ok": CVA["pred"]["OKn"], "sd_ok": CVA["sd"]["OKn"],
              "pred_rf": CVA["pred"]["RF"], "pred_rk": CVA["pred"]["RKn"]}).sort_values(["repeat", "id"]).round(4) \
    .to_csv(OUT / "results/cv_predictions.csv", index=False)

# ---------------------------------------------------------------- 5. Final map
gx = np.arange(df.x.min() - 50, df.x.max() + 50, CELL); gy = np.arange(df.y.min() - 50, df.y.max() + 50, CELL)
GX, GY = np.meshgrid(gx, gy)
mask = np.min(np.hypot(GX[..., None] - X[:, 0], GY[..., None] - X[:, 1]), axis=2) > MASK_M
def kmap(p):
    zz, ss = OrdinaryKriging(X[:, 0], X[:, 1], z, variogram_model="spherical", variogram_parameters=p).execute("grid", gx, gy)
    return np.asarray(zz), np.sqrt(np.asarray(ss))
ZN, SN = kmap(PN); Z0, _ = kmap(P0)
v, s, v0 = ZN[~mask], SN[~mask], Z0[~mask]
shares = [(v < 4).mean(), ((v >= 4) & (v < 8)).mean(), (v >= 8).mean()]
shares0 = [(v0 < 4).mean(), ((v0 >= 4) & (v0 < 8)).mean(), (v0 >= 8).mean()]
print(f"Map: {int((~mask).sum())} cells ({(~mask).sum() * CELL ** 2 / 1e6:.2f} km²) | SOM < 4 %: {100 * shares[0]:.0f} % | 4–8 %: "
      f"{100 * shares[1]:.0f} % | > 8 %: {100 * shares[2]:.0f} % | mean {v.mean():.2f} | median kriging SD {np.median(s):.2f} "
      f"[{s.min():.2f}–{s.max():.2f}] | agreement with the initial map r = {np.corrcoef(v, v0)[0, 1]:.3f}")
pd.DataFrame({"x": GX[~mask], "y": GY[~mask], "som_pred_pct": v, "sd_pct": s}).round(3).to_csv(OUT / "results/som_kriging_grid.csv", index=False)
def write_asc(path, arr):
    a = np.where(mask, -9999, arr)[::-1]                 # first row = north
    with open(path, "w") as f:
        f.write(f"ncols {a.shape[1]}\nnrows {a.shape[0]}\nxllcorner {gx.min() - CELL / 2:.1f}\nyllcorner {gy.min() - CELL / 2:.1f}\n"
                f"cellsize {CELL:.0f}\nNODATA_value -9999\n")
        np.savetxt(f, a, fmt="%.3f")
write_asc(OUT / "gis/som_ordinary_kriging.asc", ZN); write_asc(OUT / "gis/som_kriging_sd.asc", SN)

# ---------------------------------------------------------------- 6. Figures
C = {"OK0": "#8fb3cc", "OKn": "#2e509e", "RF": "#0f9d8f", "RKn": "#59b784"}
LAB = {"OK0": "Kriging, nugget = 0", "OKn": "Ordinary kriging", "RF": "Random Forest", "RKn": "Regression kriging"}
GREY = "#6b6b6b"
fr = lambda x, nd=2: f"{x:.{nd}f}"
def letter(ax, l, dx):
    ax.text(dx, 1.0, l, transform=ax.transAxes, fontsize=11, fontweight="bold", ha="right", va="bottom")
def scalebar(ax, length=1000, label="1 km"):
    x0, x1 = ax.get_xlim(); y0, y1 = ax.get_ylim(); xe = x1 - 0.05 * (x1 - x0); ys = y0 + 0.05 * (y1 - y0)
    ax.plot([xe - length, xe], [ys, ys], color="black", lw=2.2, solid_capstyle="butt")
    ax.text(xe - length / 2, ys + 0.02 * (y1 - y0), label, ha="center", va="bottom", fontsize=8)
def save(fig, name):
    fig.savefig(OUT / f"figures/{name}.png", dpi=DPI)
    if globals().get("KEEP_FIGS"): FIGS[name] = fig
    else: plt.close(fig)

# Methods: fig1_data.png
# 1. 153 topsoil points of the Meuse dataset (2 points without an organic matter measurement removed out of 155).
# 2. a: sample locations, colour = measured soil organic matter (SOM, %).
# 3. b: histogram of the 153 values (1 % bins), with the mean (solid line) and the median (dashed line).
# 4. c: SOM against distance to the river (m); rho = Spearman rank correlation over the 153 points.
fig, ax = plt.subplots(1, 3, figsize=(7.2, 3.0), gridspec_kw=dict(width_ratios=[0.9, 1.15, 1.1], wspace=0.5))
sc = ax[0].scatter(X[:, 0], X[:, 1], c=z, cmap="YlOrBr", s=13, edgecolor="#3a2a1a", linewidth=0.3, vmin=0, vmax=17)
ax[0].set_aspect("equal"); ax[0].set_xticks([]); ax[0].set_yticks([]); ax[0].margins(0.06)
for sp in ax[0].spines.values(): sp.set_visible(False)
scalebar(ax[0])
cax = ax[0].inset_axes([0.03, 0.5, 0.05, 0.42])            # colour key in the empty top-left corner
cb = fig.colorbar(sc, cax=cax, ticks=[0, 8, 16]); cb.outline.set_visible(False); cb.ax.tick_params(labelsize=8)
cax.set_title("SOM (%)", fontsize=8, loc="left")
ax[0].set_title("Sampling design")
ax[1].hist(z, bins=np.arange(0, 18.01, 1), color="#c8871a", edgecolor="white", linewidth=0.6)
ax[1].axvline(z.mean(), color="#5b3b24", lw=1.4); ax[1].axvline(np.median(z), color="#5b3b24", lw=1.4, ls=(0, (3, 2)))
ax[1].text(z.mean() + 0.35, 27.2, f"mean {fr(z.mean(), 1)}", fontsize=8, color="#5b3b24", va="center")
ax[1].text(np.median(z) - 0.35, 27.2, f"med. {fr(np.median(z), 1)}", fontsize=8, color="#5b3b24", va="center", ha="right")
ax[1].set(xlabel="Soil organic matter (%)", ylabel="Number of points", ylim=(0, 29)); ax[1].set_title("Right-skewed distribution")
ax[2].scatter(df["dist.m"].values, z, s=10, color="#5b3b24", alpha=0.55, linewidth=0)
ax[2].set(xlabel="Distance to the river (m)", ylabel="Soil organic matter (%)"); ax[2].margins(0.04)
ax[2].text(0.97, 0.97, f"ρ = {fr(desc['spearman_dist']).replace('-', '−')}\nn = {len(z)}", transform=ax[2].transAxes, ha="right", va="top", fontsize=8)
ax[2].set_title("Lower away from the river")
letter(ax[0], "a", -0.04); letter(ax[1], "b", -0.2); letter(ax[2], "c", -0.2)
save(fig, "fig1_data")

# Methods: fig2_variograms.png
# 1. Experimental semivariance of SOM between pairs of points, 12 distance classes up to 1,800 m (scikit-gstat); point size proportional to the number of pairs.
# 2. a: two spherical models fitted to the same points: nugget estimated (retained model) and nugget fixed at 0 (initial version); dotted line = sample variance.
# 3. b: semivariance of pairs oriented along and across the river (tolerance ±22.5°, 150 m classes up to 1,200 m, classes with fewer than 30 pairs omitted); river axis estimated from the points within 30 m of the river.
# 4. The anisotropy in b is described, not modelled: kriging uses the omnidirectional model of a.
fig, ax = plt.subplots(1, 2, figsize=(7.2, 2.9), sharey=True, gridspec_kw=dict(wspace=0.1))
h = np.linspace(0, 1800, 300)
ax[0].scatter(VN.bins, VN.experimental, s=np.array(VN.bin_count) / 14, color="#2e509e", zorder=3, alpha=0.85)
ax[0].plot(h, VN.transform(h), color="#0a1114", lw=1.7)
ax[0].plot(h, V0.transform(h), color=GREY, lw=1.1, ls=(0, (4, 2)))
ax[0].axhline(z.var(ddof=1), color=GREY, lw=0.8, ls=":")
ax[0].text(1790, z.var(ddof=1) - 0.5, "sample variance", ha="right", va="top", fontsize=8, color=GREY)
ax[0].text(420, 3.2, f"nugget estimated ({100 * PN['nugget'] / PN['sill']:.0f} %)\nrange {PN['range']:.0f} m", fontsize=8, color="#0a1114")
ax[0].annotate("nugget fixed at 0", xy=(90, V0.transform(np.array([90.0]))[0]), xytext=(330, 0.8), fontsize=8, color=GREY,
               arrowprops=dict(arrowstyle="-", color=GREY, lw=0.7))
ax[0].set(xlabel="Distance between points (m)", ylabel="Semivariance (%²)", xlim=(0, 1850), ylim=(0, 20), yticks=[0, 5, 10, 15, 20])
ax[0].set_title("An estimated nugget fits better")
for (name, r), col, pos in zip(DIR.items(), ["#2e509e", "#c8871a"], [(1150, 4.6), (760, 18.6)]):
    ax[1].plot(r[:, 0], r[:, 1], "-o", color=col, ms=4.5, lw=1.2)
    ax[1].text(*pos, name, color=col, fontsize=8, ha="right", va="center")
ax[1].set(xlabel="Distance between points (m)", xlim=(0, 1250)); ax[1].set_title("Faster change away from the river")
letter(ax[0], "a", -0.17); letter(ax[1], "b", -0.04)
save(fig, "fig2_variograms")

# Methods: fig3_validation.png
# 1. Random 10-fold cross-validation repeated 5 times (50 fits per method) on the 153 points.
# 2. Each point is predicted 5 times without being used for fitting; the mean of its 5 predictions is plotted.
# 3. RMSE and R² are computed on the 765 individual predictions (153 × 5).
# 4. Ordinary kriging with a spherical variogram, nugget estimated; Random Forest of 500 trees on distance to the river, relative elevation, x and y; regression kriging = Random Forest + kriging of its out-of-bag residuals.
# 5. Diagonal = perfect prediction.
fig, ax = plt.subplots(1, 3, figsize=(7.2, 2.75), sharex=True, sharey=True, gridspec_kw=dict(wspace=0.08))
for a, k in zip(ax, ["OKn", "RF", "RKn"]):
    mp = pd.Series(CVA["pred"][k]).groupby(CVA["idx"]).mean().reindex(range(len(z))).values
    a.plot([0, 18], [0, 18], color=GREY, lw=0.8, ls=(0, (3, 2)))
    a.scatter(z, mp, s=11, color=C[k], alpha=0.75, linewidth=0)
    a.text(0.04, 0.96, f"RMSE {fr(CVA['met'][k]['rmse'])} %\nR² {fr(CVA['met'][k]['r2'])}", transform=a.transAxes, va="top", fontsize=8)
    a.set_title(LAB[k], color=C[k]); a.set_xlabel("Observed SOM (%)"); a.set_aspect("equal")
    a.set_xlim(0, 18); a.set_ylim(0, 18); a.set_xticks([0, 5, 10, 15]); a.set_yticks([0, 5, 10, 15])
ax[0].set_ylabel("Predicted SOM (%)")
save(fig, "fig3_validation")

# Methods: fig4_robustness.png
# 1. a: RMSE of each method in random cross-validation (10 folds × 5) and in spatial block cross-validation.
# 2. Spatial blocks: 10 groups of points formed by k-means on the coordinates; each group is predicted without any of its points; mean of 5 partitions.
# 3. "Kriging, nugget = 0" is the initial variogram version, kept for comparison.
# 4. b: permutation importance of the Random Forest covariates = increase in mean squared error when the variable is shuffled, on the test points.
# 5. Mean over the 50 random-CV folds; error bars = standard deviation across folds.
fig, ax = plt.subplots(1, 2, figsize=(7.2, 2.9), gridspec_kw=dict(width_ratios=[1.1, 1], wspace=0.75))
order = ["OK0", "OKn", "RF", "RKn"]
for i, k in enumerate(order):
    r0, r1 = MET["random_10x5"][k]["rmse"], MET["spatial_blocks_10x5"][k]["rmse"]
    ax[0].plot([r0, r1], [i, i], color=C[k], lw=2, alpha=0.5)
    ax[0].plot(r0, i, "o", color=C[k], ms=7); ax[0].plot(r1, i, "s", mfc="white", mec=C[k], mew=1.6, ms=7)
    ax[0].text(r1 + 0.05, i, f"+{100 * (r1 - r0) / r0:.0f} %", va="center", fontsize=8, color=C[k] if k != "OK0" else "#4f7d9c")
ax[0].set_yticks(range(4)); ax[0].set_yticklabels([LAB[k] for k in order]); ax[0].invert_yaxis()
ax[0].set_xlim(1.9, 3.35); ax[0].set_ylim(3.5, -1.2); ax[0].set_xlabel("RMSE (% SOM)")
ax[0].plot([], [], "o", color="#444", label="Random CV"); ax[0].plot([], [], "s", mfc="white", mec="#444", mew=1.4, label="Spatial CV")
ax[0].legend(loc="upper left", ncol=2, fontsize=8, handletextpad=0.3, columnspacing=0.9, bbox_to_anchor=(-0.02, 1.03))
ax[0].set_title("Kriging alone degrades most")
cov_names = {"dist": "Distance to river", "y": "Northing (y)", "elev": "Relative elevation", "x": "Easting (x)"}
o = np.argsort(imp_m)[::-1]
ax[1].axvline(0, color="#999", lw=0.6)
ax[1].barh(range(4), imp_m[o], xerr=imp_s[o], color=["#0f9d8f"] + ["#a9d8d2"] * 3, error_kw=dict(ecolor="#555", lw=0.8, capsize=2))
ax[1].set_yticks(range(4)); ax[1].set_yticklabels([cov_names[cov_cols[j]] for j in o]); ax[1].invert_yaxis()
ax[1].set_xlabel("Increase in squared error (%²)"); ax[1].set_xlim(-1.5, 18.5)
ax[1].set_title("Distance to the river dominates")
letter(ax[0], "a", -0.62); letter(ax[1], "b", -0.6)
save(fig, "fig4_robustness")

# Methods: fig5_maps.png
# 1. Ordinary kriging of SOM on a 40 m grid, spherical variogram with estimated nugget.
# 2. Cells more than 250 m from the nearest sample are not mapped.
# 3. Left: predicted SOM (%); thin lines = 4 % and 8 % contours. Right: kriging standard deviation (%), the prediction uncertainty.
# 4. Black dots = the 153 sample points.
zm, sm = np.ma.array(ZN, mask=mask), np.ma.array(SN, mask=mask)
fig, ax = plt.subplots(1, 2, figsize=(7.2, 4.9), gridspec_kw=dict(wspace=0.06))
im0 = ax[0].pcolormesh(GX, GY, zm, cmap="YlOrBr", vmin=0, vmax=16, shading="auto", rasterized=True)
ax[0].contour(GX, GY, zm, levels=[4, 8], colors="#3a2a1a", linewidths=0.6)
im1 = ax[1].pcolormesh(GX, GY, sm, cmap="PuBu", vmin=2.0, vmax=3.3, shading="auto", rasterized=True)
for a in ax:
    a.scatter(X[:, 0], X[:, 1], s=3, color="black", linewidth=0); a.set_aspect("equal"); a.set_xticks([]); a.set_yticks([])
    for sp in a.spines.values(): sp.set_visible(False)
    a.set_xlim(gx.min() - 60, gx.max() + 60); a.set_ylim(gy.min() - 60, gy.max() + 60); scalebar(a)
c0 = fig.colorbar(im0, ax=ax[0], orientation="horizontal", fraction=0.045, pad=0.02, aspect=28, ticks=[0, 4, 8, 12, 16])
c0.set_label("Predicted soil organic matter (%)"); c0.outline.set_visible(False)
c0.ax.axvline(4, color="#3a2a1a", lw=0.8); c0.ax.axvline(8, color="#3a2a1a", lw=0.8)
c1 = fig.colorbar(im1, ax=ax[1], orientation="horizontal", fraction=0.045, pad=0.02, aspect=28, ticks=[2.0, 2.4, 2.8, 3.2])
c1.set_label("Kriging standard deviation (%)"); c1.outline.set_visible(False)
ax[0].set_title(f"SOM above 8 % on {100 * shares[2]:.0f} % of the area"); ax[1].set_title("Uncertainty is highest at the edges")
save(fig, "fig5_maps")

# ---------------------------------------------------------------- 7. Numeric summary
R = dict(description={k: round(float(v), 3) for k, v in desc.items()},
         som_by_flood_class=df.groupby("ffreq").om.agg(["size", "mean"]).round(2).to_dict("index"),
         som_by_soil_type=df.groupby("soil").om.agg(["size", "mean"]).round(2).to_dict("index"),
         variogram_initial=dict(range_m=round(P0["range"]), sill=round(P0["sill"], 2), nugget=round(P0["nugget"], 2), fit_rmse=round(float(V0.rmse), 3)),
         variogram_final=dict(range_m=round(PN["range"]), sill=round(PN["sill"], 2), nugget=round(PN["nugget"], 2),
                              nugget_pct=round(100 * PN["nugget"] / PN["sill"]), fit_rmse=round(float(VN.rmse), 3)),
         variogram_bins=[round(float(b)) for b in VN.bins], variogram_gamma=[round(float(g), 2) for g in VN.experimental],
         variogram_pairs=[int(c) for c in VN.bin_count],
         river_axis_deg=round(ANG_RIV),
         directional={k: dict(distance_m=[round(float(x)) for x in r[:, 0]], gamma=[round(float(x), 2) for x in r[:, 1]], pairs=[int(x) for x in r[:, 2]]) for k, r in DIR.items()},
         validation={sch: {k: {m: round(float(x), 3) for m, x in v.items()} for k, v in res.items()} for sch, res in MET.items()},
         calibration={k: {**{m: round(x, 3) for m, x in CVA["calib"][k].items()}, "c90_spatial": round(CAL_SP[k]["c90"], 3)} for k in ["OK0", "OKn"]},
         importance={c: [round(float(a), 2), round(float(b), 2)] for c, a, b in zip(cov_cols, imp_m, imp_s)},
         map=dict(cells=int((~mask).sum()), km2=round(float((~mask).sum() * CELL ** 2 / 1e6), 2), shares_pct=[round(100 * p) for p in shares],
                  shares_initial_pct=[round(100 * p) for p in shares0], mean=round(float(v.mean()), 2), min=round(float(v.min()), 2),
                  max=round(float(v.max()), 2), sd_median=round(float(np.median(s)), 2), sd_min=round(float(s.min()), 2),
                  sd_max=round(float(s.max()), 2), r_with_initial=round(float(np.corrcoef(v, v0)[0, 1]), 3)),
         soc_equivalent_pct=dict(factor=0.58, mean_points=round(0.58 * float(z.mean()), 2), mean_map=round(0.58 * float(v.mean()), 2)))
(OUT / "results/results.json").write_text(json.dumps(R, ensure_ascii=False, indent=1))
print("Done: figures/, results/, gis/ and data/ written to", OUT.resolve())
