#!/usr/bin/env python3
"""Build the inline SVG charts on the home page from each project's own results files.

Two steps, so the site can be rebuilt without the project repositories:

  python3 tools/build_charts.py extract <dir-with-cloned-repos>   # writes tools/chart_data.json
  python3 tools/build_charts.py render                            # injects charts into index.html

Every value drawn comes from chart_data.json, which records the repository, file and commit it was
read from. `render` also checks that each headline number a chart shows appears in the page copy,
so a chart can never disagree with the text beside it.
"""
import csv, json, os, re, subprocess, sys
from html import escape

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
DATA = os.path.join(ROOT, "tools", "chart_data.json")
INDEX = os.path.join(ROOT, "index.html")
GH = "https://github.com/PratapMahalingam/"


def sha(repo_dir):
    return subprocess.check_output(["git", "-C", repo_dir, "rev-parse", "HEAD"], text=True).strip()


# ---------------------------------------------------------------- extract
def extract(repos):
    J = lambda *p: json.load(open(os.path.join(repos, *p)))
    out = {}

    r = "fintech-fraud-monitor"; f = "results/sparkov/metrics.json"; m = J(r, f)
    d = m["detectors"]
    out["fraud"] = {"repo": r, "file": f, "sha": sha(os.path.join(repos, r)),
                    "test_n": m["dataset"]["periods"]["test"]["n"],
                    "rows": [{"label": lab, "fp": d[k]["fp"], "tp": d[k]["tp"], "fn": d[k]["fn"], "recall": d[k]["recall"], "precision": d[k]["precision"]}
                             for k, lab in [("any_rule", "Any of three rules"), ("logistic_regression", "Logistic regression"),
                                            ("gradient_boosting", "Gradient boosting")]]}

    r = "proteingym-fitness-prediction"; f = "results/per_assay_spearman.csv"
    rows = list(csv.DictReader(open(os.path.join(repos, r, f))))
    s = J(r, "results/summary.json")
    out["proteingym"] = {"repo": r, "file": f, "sha": sha(os.path.join(repos, r)),
                         "assays": [{"id": x["DMS_id"], "ridge": round(float(x["ridge_esm"]), 4), "subst": round(float(x["ridge_subst"]), 4)} for x in rows],
                         "mean_ridge": s["methods"]["ridge_esm"]["mean_spearman_assay"],
                         "mean_subst": s["methods"]["ridge_subst"]["mean_spearman_assay"]}

    r = "spatial-transcriptomics-gnn"; f = "results/metrics.json"; m = J(r, f)
    v = m["variants"]
    out["spatial"] = {"repo": r, "file": f, "sha": sha(os.path.join(repos, r)), "n_sections": m["n_sections"], "n_seeds": m["n_seeds"],
                      "bars": [{"label": lab, "f1": v[k]["macro_f1_mean"], "ci": v[k]["macro_f1_ci95"]}
                               for k, lab in [("mlp", "No neighbours"), ("sage_real", "Real neighbours"), ("sage_rewired", "Scrambled neighbours")]]}

    r = "microns-structure-function"; f = "results/results.json"; m = J(r, f)
    pm = m["subsets"]["all"]["proximity_matched"]
    out["microns"] = {"repo": r, "file": f, "sha": sha(os.path.join(repos, r)), "n_pairs": pm["n_pairs"],
                      "observed": pm["observed_mean_r"], "null": pm["null_mean_r"], "null_ci": pm["null_mean_r_95ci"],
                      "p": pm["permutation_p_one_sided"]}

    r = "biomed-graphrag-evidence"; f = "results/scifact/metrics.json"; m = J(r, f)
    dl = m["doc_level"]
    out["graphrag"] = {"repo": r, "file": f, "sha": sha(os.path.join(repos, r)), "n_claims": m["n_claims"],
                       "bars": [{"label": lab, "ndcg": dl[k]["ndcg@10"], "r1": dl[k]["recall@1"]}
                                for k, lab in [("bm25", "Keyword search"), ("dense_medcpt", "Biomedical embeddings"),
                                               ("dense_medcpt>rerank", "+ re-ranking"), ("dense_medcpt>rerank(+5 graph)", "+ knowledge graph")]]}

    r = "kepler-exoplanet-detection"; f = "results/summary.json"; m = J(r, f)
    ph = m["models"]["physical"]
    out["kepler"] = {"repo": r, "file": f, "sha": sha(os.path.join(repos, r)), "roc_auc": ph["roc_auc"],
                     "cm": ph["confusion_matrix"], "n": ph["n"]}

    json.dump(out, open(DATA, "w"), indent=1)
    print("wrote", DATA)


# ---------------------------------------------------------------- render helpers
def src_line(d):
    return (f'<p class="src">Source: <a href="{GH}{d["repo"]}/blob/{d["sha"]}/{d["file"]}">{d["repo"]}/{d["file"]}</a>'
            f' @ <span class="tnum">{d["sha"][:7]}</span></p>')


def table(caption, head, rows):
    h = "".join(f"<th scope=\"col\">{escape(c)}</th>" for c in head)
    b = "".join("<tr>" + "".join(f"<td>{escape(str(c))}</td>" for c in r) + "</tr>" for r in rows)
    return f'<div class="sr-only"><table><caption>{escape(caption)}</caption><thead><tr>{h}</tr></thead><tbody>{b}</tbody></table></div>'


def fig(name, title, desc, svg_body, vb, caption, d, tbl, cls=""):
    tid, did = f"ch-{name}-t", f"ch-{name}-d"
    return (f'<figure class="chart {cls}" data-chart="{name}">'
            f'<svg viewBox="{vb}" role="img" aria-labelledby="{tid} {did}" preserveAspectRatio="xMidYMid meet">'
            f'<title id="{tid}">{escape(title)}</title><desc id="{did}">{escape(desc)}</desc>{svg_body}</svg>'
            f'<figcaption>{caption}{src_line(d)}</figcaption>{tbl}</figure>')


fmt_int = lambda n: f"{n:,}"
pct = lambda x: f"{x*100:.1f}%"


# ---------------------------------------------------------------- charts
def ch_fraud(d):
    W, R = 640, 92
    mx = max(x["fp"] for x in d["rows"])
    body = [f'<text class="axis" x="0" y="14">False alarms on {fmt_int(d["test_n"])} held-out simulated transactions</text>']
    for i, x in enumerate(d["rows"]):
        y = 48 + i * 78
        w = max(3, (W - R) * x["fp"] / mx)
        hi = " hi" if i == 2 else ""
        body.append(f'<text class="lab" x="0" y="{y}">{escape(x["label"])}</text>'
                    f'<text class="sub" x="{W}" y="{y}" text-anchor="end">caught {fmt_int(x["tp"])} of {fmt_int(x["tp"] + x["fn"])} frauds</text>'
                    f'<rect class="bar{hi}" data-grow x="0" y="{y+10}" width="{w:.1f}" height="24" rx="2"/>'
                    f'<text class="val{hi} tnum" x="{w + 10:.1f}" y="{y+28}">{fmt_int(x["fp"])}</text>')
    tbl = table("False alarms and fraud caught by detector", ["Detector", "False alarms", "Fraud caught"],
                [[x["label"], fmt_int(x["fp"]), f'{fmt_int(x["tp"])} of {fmt_int(x["tp"] + x["fn"])}'] for x in d["rows"]])
    return fig("fraud", "False alarms by detector",
               f'Rules raise {fmt_int(d["rows"][0]["fp"])} false alarms; the gradient-boosting model raises {fmt_int(d["rows"][2]["fp"])} while catching more fraud.',
               "".join(body), f"0 0 {W} 270",
               "<span>Fewer false alarms <em>and</em> more fraud caught. Simulated card data, not real bank data.</span>", d, tbl, "wide")


def ch_proteingym(d):
    W, L, R = 640, 8, 8
    lo, hi = -0.2, 0.9
    X = lambda v: L + (W - L - R) * (min(max(v, lo), hi) - lo) / (hi - lo)
    body = []
    for t in [-0.2, 0, 0.2, 0.4, 0.6, 0.8]:
        body.append(f'<line class="grid" x1="{X(t):.1f}" x2="{X(t):.1f}" y1="34" y2="246"/><text class="axis tnum" x="{X(t):.1f}" y="266" text-anchor="middle">{t:g}</text>')
    rows = [("subst", "Substitution baseline", 96, d["mean_subst"], ""), ("ridge", "Protein language model", 200, d["mean_ridge"], " hi")]
    for key, lab, cy, mean, hi_ in rows:
        body.append(f'<text class="lab" x="0" y="{cy-34}">{lab}</text>')
        for i, a in enumerate(d["assays"]):
            jitter = ((i * 37) % 23 - 11) * 1.6
            body.append(f'<circle class="dot{hi_}" cx="{X(a[key]):.1f}" cy="{cy + jitter:.1f}" r="3.2"><title>{escape(a["id"])}: ρ {a[key]:.3f}</title></circle>')
        body.append(f'<line class="mean{hi_}" x1="{X(mean):.1f}" x2="{X(mean):.1f}" y1="{cy-24}" y2="{cy+24}"/>'
                    f'<text class="val{hi_} tnum" x="{W}" y="{cy-34}" text-anchor="end">mean {mean:.3f}</text>')
    body.append(f'<text class="axis" x="0" y="14">Spearman ρ per assay · {len(d["assays"])} assays</text>')
    tbl = table("Mean Spearman correlation across assays", ["Method", "Mean ρ"],
                [["Protein language model features", f'{d["mean_ridge"]:.3f}'], ["Substitution baseline", f'{d["mean_subst"]:.3f}']])
    return fig("proteingym", "Per-assay Spearman correlation, two methods",
               f'Across {len(d["assays"])} assays the protein-language-model features average ρ {d["mean_ridge"]:.3f} against {d["mean_subst"]:.3f} for the baseline.',
               "".join(body), f"0 0 {W} 274",
               "<span>Each dot is one assay of proteins the model had not trained on. Hover a dot for its name.</span>", d, tbl, "wide")


def ch_spatial(d):
    W, H, B = 360, 250, 210
    Y = lambda v: B - 170 * v / 0.7
    body = []
    for t in [0, 0.2, 0.4, 0.6]:
        body.append(f'<line class="grid" x1="40" x2="{W}" y1="{Y(t):.1f}" y2="{Y(t):.1f}"/><text class="axis tnum" x="32" y="{Y(t)+4:.1f}" text-anchor="end">{t:g}</text>')
    for i, b in enumerate(d["bars"]):
        x = 64 + i * 100; hi = " hi" if i == 1 else ""
        body.append(f'<rect class="bar{hi}" data-rise x="{x}" y="{Y(b["f1"]):.1f}" width="56" height="{B - Y(b["f1"]):.1f}" rx="2"/>'
                    f'<line class="ci" x1="{x+28}" x2="{x+28}" y1="{Y(b["ci"][1]):.1f}" y2="{Y(b["ci"][0]):.1f}"/>'
                    f'<text class="val{hi} tnum" x="{x+28}" y="{Y(b["ci"][1])-8:.1f}" text-anchor="middle">{b["f1"]:.3f}</text>'
                    f'<text class="sub" x="{x+28}" y="{B+20}" text-anchor="middle">{escape(b["label"].split()[0])}</text>'
                    f'<text class="sub" x="{x+28}" y="{B+34}" text-anchor="middle">{escape(" ".join(b["label"].split()[1:]))}</text>')
    body.append('<text class="axis" x="0" y="14">Macro-F1 on unseen donors (bars: mean; lines: 95% CI)</text>')
    tbl = table("Macro-F1 by model variant", ["Variant", "Macro-F1", "95% CI"],
                [[b["label"], f'{b["f1"]:.3f}', f'{b["ci"][0]:.3f}–{b["ci"][1]:.3f}'] for b in d["bars"]])
    return fig("spatial", "Macro-F1 with real, scrambled or no neighbours",
               "Real tissue neighbours lift macro-F1 above both the no-neighbour model and the scrambled-neighbour control.",
               "".join(body), f"0 0 {W} {H+10}",
               f'<span>{d["n_sections"]} tissue sections, {d["n_seeds"]} seeds.</span>', d, tbl)


def ch_microns(d):
    W, H, L, R = 360, 150, 20, 20
    lo, hi = 0.04, 0.08
    X = lambda v: L + (W - L - R) * (v - lo) / (hi - lo)
    a, b = d["null_ci"]
    body = [f'<line class="grid" x1="{L}" x2="{W-R}" y1="86" y2="86"/>']
    for t in [0.04, 0.05, 0.06, 0.07, 0.08]:
        body.append(f'<line class="tick" x1="{X(t):.1f}" x2="{X(t):.1f}" y1="86" y2="92"/><text class="axis tnum" x="{X(t):.1f}" y="108" text-anchor="middle">{t:.2f}</text>')
    body.append(f'<rect class="band" x="{X(a):.1f}" y="58" width="{X(b)-X(a):.1f}" height="28"/>'
                f'<line class="mean" x1="{X(d["null"]):.1f}" x2="{X(d["null"]):.1f}" y1="52" y2="86"/>'
                f'<text class="sub" x="{X(d["null"]):.1f}" y="44" text-anchor="middle">chance {d["null"]:.3f}</text>'
                f'<circle class="dot hi big" data-pop cx="{X(d["observed"]):.1f}" cy="72" r="8"/>'
                f'<text class="val hi tnum" x="{X(d["observed"]):.1f}" y="44" text-anchor="middle">connected {d["observed"]:.3f}</text>'
                f'<text class="axis" x="{L}" y="134">Mean response correlation; shaded: 95% range of the proximity-matched null</text>')
    tbl = table("Observed versus null mean correlation", ["Quantity", "Value"],
                [["Connected pairs", fmt_int(d["n_pairs"])], ["Observed mean r", f'{d["observed"]:.3f}'],
                 ["Null mean r", f'{d["null"]:.3f}'], ["Null 95% range", f'{a:.3f}–{b:.3f}'], ["Permutation p", f'≤ {d["p"]:.3f}']])
    return fig("microns", "Connected pairs versus chance",
               f'{fmt_int(d["n_pairs"])} connected pairs average r {d["observed"]:.3f}, above the null range of {a:.3f} to {b:.3f}.',
               "".join(body), f"0 0 {W} {H}", f'<span>{fmt_int(d["n_pairs"])} synaptically connected neuron pairs.</span>', d, tbl)


def ch_graphrag(d):
    W, H, L = 360, 210, 150
    lo, hi = 0.75, 0.92
    X = lambda v: L + (W - L - 44) * (v - lo) / (hi - lo)
    body = ['<text class="axis" x="0" y="14">nDCG@10 (axis starts at 0.75)</text>']
    for i, b in enumerate(d["bars"]):
        y = 34 + i * 42; hi_ = " hi" if i == 3 else ""
        body.append(f'<text class="lab small" x="0" y="{y+16}">{escape(b["label"])}</text>'
                    f'<rect class="bar{hi_}" data-grow x="{L}" y="{y}" width="{X(b["ndcg"]) - L:.1f}" height="22" rx="2"/>'
                    f'<text class="val{hi_} tnum" x="{X(b["ndcg"])+6:.1f}" y="{y+16}">{b["ndcg"]:.3f}</text>')
    gain = d["bars"][3]["ndcg"] - d["bars"][2]["ndcg"]
    tbl = table("Retrieval quality by system", ["System", "nDCG@10", "Right evidence ranked first"],
                [[b["label"], f'{b["ndcg"]:.3f}', pct(b["r1"])] for b in d["bars"]])
    return fig("graphrag", "Retrieval quality as each stage is added",
               f'Re-ranking lifts nDCG@10 to {d["bars"][2]["ndcg"]:.3f}; the knowledge graph adds {gain:+.3f}.',
               "".join(body), f"0 0 {W} {H}", f'<span>{d["n_claims"]} SciFact claims. The graph stage is the last bar.</span>', d, tbl)


def ch_kepler(d):
    cm = d["cm"]
    cells = [("Real candidates kept", cm["tn"], ""), ("Wrongly flagged", cm["fp"], " miss"),
             ("Look-alikes missed", cm["fn"], " miss"), ("Look-alikes caught", cm["tp"], "")]
    body = ['<text class="axis" x="0" y="14">Model on physical parameters only, cross-validated by host star</text>',
            '<text class="sub" x="150" y="40" text-anchor="middle">kept as candidate</text><text class="sub" x="290" y="40" text-anchor="middle">flagged as false positive</text>',
            '<text class="sub" x="0" y="92">Real candidate</text><text class="sub" x="0" y="172">Look-alike</text>']
    for i, (lab, n, c) in enumerate(cells):
        x = 84 + (i % 2) * 140; y = 50 + (i // 2) * 80
        body.append(f'<rect class="cell{c}" x="{x}" y="{y}" width="132" height="72" rx="3"/>'
                    f'<text class="val big tnum{c}" x="{x+66}" y="{y+38}" text-anchor="middle">{fmt_int(n)}</text>'
                    f'<text class="sub" x="{x+66}" y="{y+58}" text-anchor="middle">{lab}</text>')
    tbl = table("Confusion matrix, physical-parameter model", ["Outcome", "Count"], [[l, fmt_int(n)] for l, n, _ in cells])
    return fig("kepler", "Confusion matrix for planet vetting",
               f'Of {fmt_int(d["n"])} objects, {fmt_int(cm["tn"] + cm["tp"])} were classified correctly; ROC-AUC {d["roc_auc"]:.3f}.',
               "".join(body), "0 0 360 214", f'<span>{fmt_int(d["n"])} Kepler objects of interest.</span>', d, tbl)


CHARTS = {"fraud": ch_fraud, "proteingym": ch_proteingym, "spatial": ch_spatial, "microns": ch_microns,
          "graphrag": ch_graphrag, "kepler": ch_kepler}

# numbers each chart shows that must also appear in the page copy
def must_appear(D):
    f, p, s, m, g, k = D["fraud"], D["proteingym"], D["spatial"], D["microns"], D["graphrag"], D["kepler"]
    return {
        "fraud": [fmt_int(f["rows"][0]["fp"]), fmt_int(f["rows"][2]["fp"]), fmt_int(f["test_n"])],
        "proteingym": [f'{p["mean_ridge"]:.3f}', f'{p["mean_subst"]:.3f}', str(len(p["assays"]))],
        "spatial": [f'{s["bars"][0]["f1"]:.3f}', f'{s["bars"][1]["f1"]:.3f}', f'{s["bars"][2]["f1"]:.3f}'],
        "microns": [f'{m["observed"]:.3f}', f'{m["null"]:.3f}', fmt_int(m["n_pairs"])],
        "graphrag": [f'{g["bars"][3]["ndcg"] - g["bars"][2]["ndcg"]:+.3f}', str(g["n_claims"])],
        "kepler": [f'{k["roc_auc"]:.3f}', fmt_int(k["n"])],
    }


def render():
    D = json.load(open(DATA))
    page = open(INDEX).read()
    copy = re.sub(r"<!--chart:(\w+)-->.*?<!--/chart:\1-->", "", page, flags=re.S)
    copy = re.sub(r"<[^>]+>", " ", copy).replace("&amp;", "&")
    bad = [(n, v) for n, vals in must_appear(D).items() for v in vals if v not in copy]
    if bad:
        sys.exit(f"chart numbers missing from page copy: {bad}")
    for name, fn in CHARTS.items():
        pat = re.compile(rf"<!--chart:{name}-->.*?<!--/chart:{name}-->", re.S)
        if not pat.search(page):
            sys.exit(f"marker for {name} not found")
        page = pat.sub(lambda _m: f"<!--chart:{name}-->{fn(D[name])}<!--/chart:{name}-->", page)
    open(INDEX, "w").write(page)
    print("charts injected:", ", ".join(CHARTS))


if __name__ == "__main__":
    if sys.argv[1:2] == ["extract"]:
        extract(sys.argv[2])
    elif sys.argv[1:2] == ["render"]:
        render()
    else:
        sys.exit(__doc__)
