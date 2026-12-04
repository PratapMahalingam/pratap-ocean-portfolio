#!/usr/bin/env python3
"""Generate the 13 case-study pages from verified content.

All text below is copied from the live case studies at
https://pratap-portfolio-studio-4o3c.vercel.app/work/<slug> (scraped 2026-11-27).
Do not add facts here that are not on those pages.
"""
import json, html, pathlib

ROOT = pathlib.Path(__file__).resolve().parent.parent
SIZES = json.loads((ROOT / "tools" / "figure_sizes.json").read_text())
LIVE = "https://pratap-portfolio-studio-4o3c.vercel.app/work/"
GH = "https://github.com/PratapMahalingam/"
RESUME = "../assets/docs/Pratap_Mahalingam_Professional_CV.pdf"

P = [
 dict(slug="fintech-fraud-monitor", num="01", title="Fintech Fraud Monitor", cat="AI/ML · Finance", kind="finance",
  pitch="A streaming monitor that scores every card transaction the moment it arrives.",
  head=("0.908", "F1 score on 555,719 held-out simulated card transactions"),
  problem="Rule-based fraud alerts are easy to explain but flood analysts with false alarms. The monitor needed to keep readable reason codes while letting a model make the alert decision, fast enough to run on every transaction.",
  contribution="Designed and built the monitor, its features, the model and the evaluation.",
  stack=["Python", "Gradient boosting", "numpy", "SQLite"],
  steps=["Kept per-card state in SQLite so each transaction is scored on arrival.",
         "Ran three classic rules (velocity, impossible travel, unusual amount) to supply analyst-readable reason codes.",
         "Trained a gradient-boosting scorer on the same causal features to make the alert decision.",
         "Compiled the boosted trees into numpy arrays to keep scoring fast."],
  stats=[("86.3%", "of fraud detected"), ("95.8%", "precision"), ("28,825 → 81", "false alarms against rules"), ("0.38 ms", "median scoring time")],
  outcome="Cut false alarms from 28,825 to 81 while raising recall from 54.6% to 86.3% (F1 0.908) on 555,719 held-out simulated card transactions, by scoring each transaction in 0.38 ms with a gradient-boosting model on 20 causal per-card features kept in SQLite.",
  figs=[("fraud_roc_pr_curves", "ROC and precision-recall curves"), ("fraud_precision_recall_by_detector", "Precision and recall for each rule and for the model"), ("fraud_confusion_matrix", "Confusion matrix")],
  note="Evaluated on simulated (Sparkov) card transactions, not real bank data. The simulator places most fraud at night; without time-of-day features F1 is 0.849.",
  repo="fintech-fraud-monitor"),
 dict(slug="biomed-graphrag-evidence", num="02", title="BioMed GraphRAG Evidence", cat="AI/ML · Research", kind="research",
  pitch="Testing whether an entity graph helps retrieval, or just the extra documents it brings.",
  head=("0.895", "nDCG@10 on 188 SciFact claims, up from 0.799 with BM25"),
  problem="GraphRAG systems usually report a gain over vector-only retrieval, but two things change at once: a graph is added and more documents reach the reader. The project separates the two on a biomedical fact-checking benchmark.",
  contribution="Designed the controls, built the retrieval pipeline and ran the evaluation.",
  stack=["Python", "MedCPT", "RAG", "FastAPI"],
  steps=["Built MedCPT retrieval and reranking over SciFact, against a BM25 baseline.",
         "Compared graph expansion with a baseline given the same number of extra documents.",
         "Ran the same expansion over a degree-preserving rewired graph as a null model.",
         "Served the results through a FastAPI endpoint."],
  stats=[("0.799 → 0.895", "nDCG@10 over BM25"), ("0.684 → 0.783", "Recall@1"), ("+0.001", "nDCG@10 from the entity graph")],
  outcome="Raised nDCG@10 from 0.799 (BM25) to 0.895 on 188 SciFact claims, by building MedCPT dense retrieval with cross-encoder reranking, then showed with budget-matched and rewired-graph controls that an entity graph added no measurable gain (+0.001).",
  figs=[("graphrag_pipeline", "The retrieval pipeline"), ("graphrag_budget_curve", "Performance as the document budget grows"), ("graphrag_stance", "Results by claim stance")],
  note=None, repo="biomed-graphrag-evidence"),
 dict(slug="kepler-exoplanet-vetting", num="03", title="Kepler Exoplanet Vetting", cat="AI/ML · Research", kind="research",
  pitch="Do a model's feature importances agree with how astronomers vet planet candidates?",
  head=("0.936", "ROC-AUC on physical parameters alone, 9,564 NASA Exoplanet Archive objects"),
  problem="Most Kepler machine-learning projects train a classifier and report accuracy. Archive vetting flags alone reproduce 98.9% of labels, so a model that uses them looks accurate without learning anything. This project asks whether a leakage-free model reasons the way astronomers do.",
  contribution="Designed the leakage-free setup, trained the model and ran the SHAP analysis.",
  stack=["Python", "LightGBM", "SHAP", "scikit-learn"],
  steps=["Trained LightGBM on 9,564 NASA Exoplanet Archive objects.",
         "Excluded the vetting flags and grouped cross-validation by host star.",
         "Compared SHAP attributions against NASA's four documented vetting flags."],
  stats=[("0.936", "ROC-AUC on physical parameters alone"), ("0.969", "ROC-AUC with centroid diagnostics"), ("66% → 95%", "centroid-offset false positives detected")],
  outcome="Separated Kepler planet candidates from false positives at 0.936 ROC-AUC on physical parameters alone across 9,564 objects, by training LightGBM without the vetting flags (which alone reproduce 98.9% of labels) and grouping cross-validation by host star. Adding centroid diagnostics raised this to 0.969.",
  figs=[("kepler_shap_summary_physical", "SHAP summary for the physical-parameter model"), ("kepler_top10_features", "The ten most important features"), ("kepler_confusion_matrix", "Confusion matrices")],
  note="Centroid diagnostics also fed the original vetting, so the 0.969 model is partly circular; the physical-only model is the cleaner test.",
  repo="kepler-exoplanet-detection"),
 dict(slug="spatial-transcriptomics-gnn", num="04", title="Spatial Transcriptomics GNN", cat="AI/ML · Research", kind="research",
  pitch="Does a spot's spatial neighbourhood improve cortical layer annotation, and is the gain real?",
  head=("0.592", "mean macro-F1 on held-out donors, up from 0.551 (p = 0.007)"),
  problem="In 10x Visium sections of human dorsolateral prefrontal cortex, the question was whether giving a model each spot's spatial neighbourhood improves layer annotation over gene expression alone, and whether any gain comes from real tissue structure or just from extra edges.",
  contribution="Built the graph models, the rewired-graph null and the evaluation.",
  stack=["Python", "PyTorch Geometric", "GraphSAGE"],
  steps=["Trained GraphSAGE in PyTorch Geometric on 47,329 Visium spots.",
         "Evaluated on donors held out from training.",
         "Compared against a degree-preserving rewired graph with the same degrees."],
  stats=[("0.551 → 0.592", "macro-F1 on unseen donors", "better on 10 of 12 sections · p = 0.007"),
         ("0.493", "macro-F1 with a rewired graph", "real graph better on 12/12 sections · p = 0.0005"),
         ("47,329", "Visium spots")],
  outcome="Raised mean macro-F1 for cortical-layer annotation from 0.551 to 0.592 on held-out donors (better on 10 of 12 sections, p = 0.007), by training GraphSAGE on the real spatial graph of 47,329 Visium spots. A degree-preserving rewired graph scored 0.493, so the gain depends on true neighbours.",
  figs=[("spatial-gnn_spatial_map_151673", "Spatial maps of section 151673"), ("spatial-gnn_per_section_macro_f1", "Macro-F1 for each section"), ("spatial-gnn_boundary_vs_interior", "Accuracy at layer boundaries and in layer interiors")],
  note="The gain was uneven (+0.006 on one of three donors), and the thin outer layers L1–L2 got worse.",
  repo="spatial-transcriptomics-gnn"),
 dict(slug="proteingym-fitness-prediction", num="05", title="ProteinGym Fitness Prediction", cat="AI/ML · Research", kind="research",
  pitch="Predicting mutation effects on proteins the model has never seen.",
  head=("0.412", "mean Spearman ρ on held-out proteins across 201 assays, vs 0.332 for a substitution-only baseline"),
  problem="A model fits a deep mutational scan easily when mutants of the same protein appear in training and test. The real question is whether it generalises to proteins held out entirely.",
  contribution="Built the held-out-protein evaluation and the models.",
  stack=["Python", "ESM-2", "Ridge regression"],
  steps=["Used ESM-2 embeddings and masked-marginal scores as features.",
         "Trained ridge regression with five-fold protein-held-out cross-validation.",
         "Evaluated across 201 ProteinGym assays."],
  stats=[("0.332 → 0.412", "mean Spearman ρ over a substitution-only baseline"), ("201", "assays"), ("644,457", "mutants, 173 proteins")],
  outcome="Predicted mutation effects on unseen proteins at mean Spearman ρ 0.412 across 201 assays, against 0.332 for a substitution-only baseline and 0.203 for zero-shot ESM-2, by training ridge regression on ESM-2 embeddings and masked-marginal scores with five-fold protein-held-out cross-validation.",
  figs=[("proteingym_ridge_vs_zero_shot", "Ridge regression against zero-shot scores, per assay"), ("proteingym_spearman_distribution", "Per-assay Spearman by method"), ("proteingym_spearman_vs_identity", "Spearman against sequence identity to the training set")],
  note=None, repo="proteingym-fitness-prediction"),
 dict(slug="microns-connectome", num="06", title="MICrONS Connectome", cat="Research", kind="research",
  pitch="Do neurons joined by a synapse respond more alike than chance?",
  head=("0.071", "mean response correlation of connected pairs, vs 0.053 under a proximity-matched null (p ≤ 0.001)"),
  problem="Connected neurons might respond alike simply because of the network's degree structure or because they sit close together. The test had to rule out both simpler explanations.",
  contribution="Designed the null models and ran the analysis.",
  stack=["Python", "Permutation testing", "Network analysis"],
  steps=["Re-analysed 8,128 connected neuron pairs from the public MICrONS dataset.",
         "Compared against degree-preserving and proximity-matched shuffled networks.",
         "Used 1,000 shuffles for the null distribution."],
  stats=[("0.071 vs 0.053", "mean correlation vs proximity-matched null"), ("p ≤ 0.001", "1,000 shuffles"), ("8,128", "connected pairs")],
  outcome="Showed that synaptically connected neurons in mouse visual cortex respond slightly more alike than chance (mean r 0.071 vs 0.053 under a proximity-matched null, p ≤ 0.001), by re-analysing 8,128 connected pairs from public MICrONS data against 1,000 degree-preserving and proximity-matched shuffles.",
  figs=[("microns_connectivity_graph", "The connectivity graph"), ("microns_null_mean_distributions", "Observed mean against the null distributions"), ("microns_similarity_distributions", "Response-similarity distributions")],
  note="Small effect (Cliff's δ ≈ 0.06). An independent re-analysis consistent with Ding et al. (2025, Nature), not a new discovery.",
  repo="microns-structure-function"),
 dict(slug="eeg-movement-decoding", num="07", title="EEG Movement Decoding", cat="AI/ML · Research", kind="research",
  pitch="Telling rest from hand movement in the EEG of people the model has never seen.",
  head=("68.7%", "accuracy on subjects absent from training, against 49.7% chance"),
  problem="From a 3-second window of 64-channel EEG, the classifier has to tell whether a person is resting or opening and closing a fist, and it is tested only on people absent from training.",
  contribution="Built the pipeline, features and evaluation.",
  stack=["Python", "MNE-Python", "Logistic regression"],
  steps=["Built an MNE-Python pipeline with 256 band-power features.",
         "Trained logistic regression with subject-wise cross-validation across 20 subjects.",
         "Checked significance with a permutation test."],
  stats=[("68.7%", "accuracy against 49.7% chance"), ("0.77", "ROC-AUC"), ("p ≈ 0.01", "permutation test")],
  outcome="Classified rest vs. hand movement in unseen subjects at 68.7% accuracy (ROC-AUC 0.77, chance 49.7%, permutation p ≈ 0.01), by building an MNE-Python pipeline with 256 band-power features and logistic regression, using subject-wise cross-validation across 20 subjects.",
  figs=[("eeg_results", "Per-subject accuracy, confusion matrix and mu-band topography")],
  note="Real (not imagined) movement; muscle artifacts in the 30–45 Hz band were not ruled out.",
  repo="neuro-eeg-classifier"),
 dict(slug="motor-cortex-spike-trains", num="08", title="Motor Cortex Spike Trains", cat="Research", kind="research",
  pitch="Finding lick-direction signals in single neurons before the movement happens.",
  head=("64%", "of 1,073 ALM neurons direction-selective in the pre-movement delay, vs 4% at baseline"),
  problem="In a delayed-response task, a mouse feels a pole, waits, then licks left or right on a go cue. The question is how many motor-cortex neurons already fire differently for lick-left and lick-right trials during the wait.",
  contribution="Ran the single-neuron and population analysis.",
  stack=["Python", "DANDI Archive", "Spike-train analysis"],
  steps=["Analysed spike-sorted recordings from the DANDI Archive (DANDI:000006).",
         "Compared direction selectivity in the pre-movement delay against baseline.",
         "Pooled 26.8 hours of recordings across 53 sessions."],
  stats=[("64%", "of 1,073 neurons selective in the delay"), ("4%", "selective at baseline"), ("26.8 h", "of recordings, 53 sessions")],
  outcome="Found that 64% of 1,073 ALM units encode the upcoming lick direction during the pre-movement delay, against 4% at baseline, by comparing lick-left and lick-right firing rates (Mann–Whitney U, p < 0.01) across 26.8 hours of spike-sorted recordings from 53 DANDI sessions.",
  figs=[("motor-cortex_raster_psth", "Raster and PSTH of one neuron, split by lick direction"), ("motor-cortex_population_selectivity", "Share of direction-selective units in each task epoch"), ("motor-cortex_condition_comparison", "Delay against baseline, and selectivity over time")],
  note="Correct trials only, so planned movement and remembered pole position cannot be separated.",
  repo="neuro-dandi-spike-trains"),
 dict(slug="neuron-morphology", num="09", title="Neuron Morphology", cat="Research · Analytics", kind="research",
  pitch="How differently mouse neurons branch in the hippocampus, neocortex and cerebellum.",
  head=("4–5×", "more dendritic branch points in Purkinje cells than in pyramidal cells (Holm-corrected p < 0.001)"),
  problem="Neuron shapes differ by region, but the differences need measuring with corrected statistics rather than judging by eye.",
  contribution="Built the data pipeline, feature extraction and statistics.",
  stack=["Python", "NeuroMorpho.Org REST API", "Hypothesis testing"],
  steps=["Pulled 3D reconstructions from NeuroMorpho.Org through its REST API.",
         "Sampled 40 neurons per region across labs with a fixed seed.",
         "Validated the measurements against NeuroMorpho's own L-Measure values."],
  stats=[("152.5", "median Purkinje branch points"), ("31.5–38", "median for pyramidal cells"), ("p < 0.001", "Holm-corrected")],
  outcome="Showed that mouse Purkinje cells have about 4–5× more dendritic branch points than pyramidal cells (median 152.5 vs 31.5–38, Holm-corrected p < 0.001), by extracting features from 118 NeuroMorpho.Org reconstructions from 47 labs and validating them against NeuroMorpho's L-Measure.",
  figs=[("neuron-morphology_hero_gallery", "Dendritic arbors of CA1 pyramidal, neocortical pyramidal and Purkinje cells, to scale"), ("neuron-morphology_feature_violins", "Four dendritic features by region"), ("neuron-morphology_sholl", "Sholl profiles by region")],
  note="Region is confounded with cell type (Purkinje vs pyramidal), and 28 of 40 Purkinje cells come from one lab.",
  repo="neuro-neuromorpho-analysis"),
 dict(slug="allen-brain-atlas", num="10", title="Allen Brain Atlas Gene Expression", cat="Research · Analytics", kind="research",
  pitch="Where three memory- and disease-related genes are expressed in the adult human brain.",
  head=("+0.78", "log2 units of hippocampal BDNF over the neocortical average (paired t-test p = 0.014, six donors)"),
  problem="Gene expression varies by brain region, and any difference has to be tested against variation between donors.",
  contribution="Ran the exploratory analysis and statistics.",
  stack=["Python", "Allen SDK", "Statistics"],
  steps=["Accessed 3,702 Allen Human Brain Atlas microarray samples through the Allen SDK.",
         "Mapped BDNF, APOE and GRIN2A across 17 brain regions.",
         "Tested regional differences across six donors."],
  stats=[("+0.78", "log2 units of hippocampal BDNF over neocortex"), ("p = 0.014", "six donors"), ("17", "brain regions")],
  outcome="Identified hippocampal BDNF expression 0.78 log2 units above the neocortical average (paired t-test p = 0.014, six donors), by mapping BDNF, APOE and GRIN2A across 17 regions from 3,702 Allen Human Brain Atlas microarray samples accessed through the Allen SDK.",
  figs=[("allen-brain-atlas_heatmap_gene_by_region", "BDNF, APOE and GRIN2A across 17 regions"), ("allen-brain-atlas_bar_bdnf_by_region", "BDNF expression by region")],
  note=None, repo="neuro-allen-brain-atlas"),
 dict(slug="flightguard-ai", num="11", title="FlightGuard AI", cat="Analytics · AI/ML", kind="analytics",
  pitch="Exploring aviation incident patterns with dashboards and a live API.",
  head=("3,000+", "aviation incident records across 15 variables"),
  problem="Aviation incident records are numerous and varied, which makes trends hard to see in the raw data.",
  contribution="Built the analysis, dashboards and API.",
  stack=["Dataiku", "Dashboards", "REST API"],
  steps=["Cleaned and analysed 3,000+ incident records across 15 variables.",
         "Combined Dataiku-based analysis with interactive dashboards.",
         "Developed a live REST API and assessed predictive indicators."],
  stats=[("3,000+", "incident records"), ("15", "variables")],
  outcome="Turned 3,000+ aviation incident records across 15 variables into interpretable trend reports, by cleaning and analysing them in Dataiku, building interactive dashboards and a live REST API, and reporting which indicators were predictive and where they fell short.",
  figs=[], note=None, repo=None, demo="https://youtu.be/nUHpNds2YQ0"),
 dict(slug="economics-of-cybercrime", num="12", title="Economics of Cybercrime", cat="Finance · Analytics", kind="finance",
  pitch="What drives the financial cost of data breaches.",
  head=("≈20×", "how far headline averages can overstate typical breach costs"),
  problem="Cybercrime creates financial exposure for organisations, and the drivers of breach cost are not clear from headline figures.",
  contribution="Sole author of the dissertation.",
  stack=["Case study", "Gordon-Loeb model", "Scenario analysis"],
  steps=["Analysed global data-breach costs from 2019 to 2025, drawing on three published sources: IBM, Verizon and FBI IC3.",
         "Applied the Gordon-Loeb model of security investment.",
         "Built three scenarios for US reported losses to 2030."],
  stats=[("2019–2025", "period analysed"), ("3", "published sources"), ("$29–107B", "US reported losses by 2030, three scenarios")],
  outcome="Found that healthcare was the costliest sector for twelve years running; that the 2025 global average cost fell while the US reached a record $10.22 million; and that headline averages can overstate typical costs about twentyfold. Three scenarios put US reported losses at $29 to $107 billion by 2030. These are comparative patterns, not causal estimates.",
  figs=[], note="MBA dissertation at Middlesex University Dubai, not a published paper.", repo=None),
 dict(slug="sony-equity-research", num="13", title="Sony Group Equity Research", cat="Finance", kind="finance",
  pitch="An academic investment case on Sony Group.",
  head=("≈0.95", "estimated beta, applied in CAPM"),
  problem="Deciding whether an equity is attractive means weighing its financials and valuation against market risk.",
  contribution="Prepared the research, valuation and presentation.",
  stack=["CAPM", "Ratio analysis", "Benchmarking"],
  steps=["Analysed financial ratios and valuation assumptions.",
         "Benchmarked Sony against the Nikkei 225 and sector context.",
         "Applied CAPM with an estimated beta of about 0.95."],
  stats=[("≈0.95", "estimated beta")],
  outcome="Built a supported academic buy recommendation on Sony Group, using CAPM with an estimated beta of about 0.95, by analysing financial ratios and valuation assumptions and benchmarking against the Nikkei 225.",
  figs=[], note="Academic exercise, not investment advice.", repo=None),
]

e = html.escape
ARROW_OUT = '<svg class="ico" viewBox="0 0 16 16" aria-hidden="true"><path d="M5 11 11 5m0 0H6m5 0v5"/></svg>'
ARROW_R = '<svg class="ico" viewBox="0 0 16 16" aria-hidden="true"><path d="M3 8h10m0 0L9 4m4 4-4 4"/></svg>'
DL = '<svg class="ico" viewBox="0 0 16 16" aria-hidden="true"><path d="M8 3v8m0 0-3.5-3.5M8 11l3.5-3.5M3 13.5h10"/></svg>'

def is_range(v): return len(v) > 7

def page(p, nxt):
    secs = []  # (id, toc label, html)
    n = 0
    def num():
        nonlocal n; n += 1; return f"{n:02d}"
    qlabel = "Research question" if p["kind"] == "research" else "Problem"
    secs.append(("question", "Question" if p["kind"] == "research" else "Problem",
        f'<h2 id="h-question" class="cs-h"><span class="num">{num()}</span>{qlabel}</h2>\n'
        f'        <p class="cs-question">{e(p["problem"])}</p>'))
    steps = "\n".join(f"          <li>{e(s)}</li>" for s in p["steps"])
    secs.append(("methods", "Data & methods",
        f'<h2 id="h-methods" class="cs-h"><span class="num">{num()}</span>Data &amp; methods</h2>\n'
        f'        <ol class="cs-steps">\n{steps}\n        </ol>'))
    items = []
    for s in p["stats"]:
        v, l = s[0], s[1]; sig = s[2] if len(s) > 2 else None
        cls = "stat-value is-range" if is_range(v) else "stat-value"
        items.append(f'          <li class="stat"><span class="{cls}">{e(v)}</span><span class="stat-label">{e(l)}</span>'
                     + (f'<span class="sig">{e(sig)}</span>' if sig else "") + "</li>")
    secs.append(("results", "Results",
        f'<h2 id="h-results" class="cs-h"><span class="num">{num()}</span>Results</h2>\n'
        f'        <ul class="cs-results cols-{min(len(p["stats"]),4)}">\n' + "\n".join(items) + "\n        </ul>\n"
        f'        <p class="cs-prose">{e(p["outcome"])}</p>'))
    if p["figs"]:
        figs = []
        for i, (f, cap) in enumerate(p["figs"], 1):
            w, h = SIZES[f + ".webp"]
            figs.append(f'''          <figure class="plate cs-fig">
            <p class="fig-title"><span>Fig. {i}</span>{e(cap)}</p>
            <img src="../assets/work/{f}.webp" width="{w}" height="{h}" alt="{e(cap)}" loading="lazy">
            <figcaption><span>Source: project repository.</span><a class="fig-full" href="../assets/work/{f}.webp">Open full size{ARROW_OUT}</a></figcaption>
          </figure>''')
        secs.append(("evidence", "Evidence",
            f'<h2 id="h-evidence" class="cs-h"><span class="num">{num()}</span>Evidence</h2>\n'
            f'        <div class="cs-figs">\n' + "\n".join(figs) + "\n        </div>"))
    if p.get("note"):
        lab = "Limitations" if p["kind"] == "research" else "Context &amp; limits"
        secs.append(("limitations", "Limitations" if p["kind"] == "research" else "Context",
            f'<h2 id="h-limitations" class="cs-h"><span class="num">{num()}</span>{lab}</h2>\n'
            f'        <div class="cs-limits"><p>{e(p["note"])}</p></div>'))
    repro = []
    if p.get("repo"):
        repro.append(f'<li><span>Code &amp; analysis</span><a class="link-arrow" href="{GH}{p["repo"]}">github.com/PratapMahalingam/{p["repo"]}{ARROW_OUT}</a></li>')
    if p.get("demo"):
        repro.append(f'<li><span>Demo</span><a class="link-arrow" href="{p["demo"]}">Watch the demo{ARROW_OUT}</a></li>')
    nxt_link = f'<a class="cs-next glass-2" href="{nxt["slug"]}.html"><span><small>Next case study · {nxt["num"]}</small><strong>{e(nxt["title"])}</strong></span>{ARROW_R}</a>'
    if not repro:
        secs[-1] = (secs[-1][0], secs[-1][1], secs[-1][2] + "\n        " + nxt_link)
    else:
      secs.append(("code", "Links" if not p.get("repo") else "Reproducibility",
        f'<h2 id="h-code" class="cs-h"><span class="num">{num()}</span>{"Reproducibility" if p.get("repo") else "Links"}</h2>\n'
        f'        <ul class="cs-repro">\n          ' + "\n          ".join(repro) + "\n        </ul>\n        " + nxt_link))

    toc = "\n".join(f'      <a href="#{sid}">{e(lbl)}</a>' for sid, lbl, _ in secs)
    body = "\n\n".join(f'      <section class="cs-section" id="{sid}" aria-labelledby="h-{sid}">\n        {h}\n      </section>' for sid, _, h in secs)
    meta = [f'<div><dt>My contribution</dt><dd>{e(p["contribution"])}</dd></div>',
            f'<div><dt>Stack</dt><dd>{" · ".join(map(e, p["stack"]))}</dd></div>']
    if p.get("repo"):
        meta.append(f'<div><dt>Code</dt><dd><a href="{GH}{p["repo"]}">{p["repo"]}{ARROW_OUT}</a></dd></div>')
    elif p.get("demo"):
        meta.append(f'<div><dt>Demo</dt><dd><a href="{p["demo"]}">Watch the demo{ARROW_OUT}</a></dd></div>')
    hv, hl = p["head"]
    hcls = "stat-value is-range" if is_range(hv) else "stat-value"
    return f'''<!doctype html>
<html lang="en-GB">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<title>{e(p["title"])} | Pratap Mahalingam</title>
<meta name="description" content="{e(p["pitch"])} {e(hv)} {e(hl)}.">
<meta property="og:type" content="article">
<meta property="og:site_name" content="Pratap Mahalingam">
<meta property="og:title" content="{e(p["title"])} | Pratap Mahalingam">
<meta property="og:description" content="{e(p["pitch"])}">
<meta property="og:url" content="https://pratap-ocean-portfolio.vercel.app/work/{p["slug"]}">
<meta property="og:image" content="https://pratap-ocean-portfolio.vercel.app/assets/og-image.jpg">
<meta property="og:image:width" content="1200">
<meta property="og:image:height" content="627">
<meta name="twitter:card" content="summary_large_image">
<meta name="theme-color" content="#020B2D">
<link rel="icon" href="../assets/favicon.svg" type="image/svg+xml">
<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link href="https://fonts.googleapis.com/css2?family=Doto:wght@800&family=Instrument+Serif:ital@0;1&family=Inter:wght@400;500;600&display=swap" rel="stylesheet">
<link rel="stylesheet" href="../styles.css">
<script>document.documentElement.classList.add('js')</script>
</head>
<body data-scene="calm">
<div id="top" class="top-anchor" tabindex="-1"></div>
<a class="skip" href="#question">Skip to the {qlabel.lower()}</a>
<canvas id="ocean" aria-hidden="true"></canvas>

<header class="site-header">
  <a class="brand" href="../index.html#top" aria-label="Pratap Mahalingam, home"><span class="brand-mark">PM</span></a>
  <a class="header-resume" href="{RESUME}" download="Pratap_Mahalingam_Professional_CV.pdf" aria-label="Download CV (PDF)">CV{DL}</a>
  <button class="menu-toggle" type="button" aria-expanded="false" aria-controls="site-nav"><span class="menu-label">Menu</span><span class="menu-icon" aria-hidden="true"><i></i><i></i></span></button>
  <nav class="site-nav" id="site-nav" aria-label="Primary">
    <a href="../index.html#work">Work</a>
    <a href="../index.html#research">Research</a>
    <a href="../index.html#about">About</a>
    <a href="../index.html#contact">Contact</a>
    <a class="nav-resume" href="{RESUME}" download="Pratap_Mahalingam_Professional_CV.pdf">Download CV{DL}</a>
  </nav>
</header>

<main class="cs">
  <section class="cs-hero wrap" aria-labelledby="cs-title">
    <a class="cs-crumb" href="../index.html#work">{ARROW_R}All work</a>
    <p class="meta-line"><span class="num">{p["num"]}</span><span>{e(p["cat"])}</span><span>Case study</span></p>
    <h1 id="cs-title" class="cs-title">{e(p["title"])}</h1>
    <p class="cs-lead">{e(p["pitch"])}</p>
    <div class="cs-top">
      <div class="cs-headline glass-2">
        <p class="stat"><span class="{hcls}">{e(hv)}</span><span class="stat-label">{e(hl)}</span></p>
      </div>
      <dl class="cs-meta">
        {chr(10).join("        " + m if i else m for i, m in enumerate(meta))}
      </dl>
    </div>
  </section>

  <div class="cs-layout wrap">
    <nav class="cs-toc" aria-label="On this page">
      <p>On this page</p>
{toc}
    </nav>
    <div class="cs-main">
{body}
    </div>
  </div>

  <footer class="foot wrap">
    <p>Figures and results come from the project's repository. The ocean is drawn in code and stays still if your device asks for reduced motion.</p>
    <p><a href="#top">Back to top ↑</a></p>
  </footer>
</main>

<script src="../ocean.js" defer></script>
<script src="../site.js" defer></script>
</body>
</html>
'''

if __name__ == "__main__":
    out = ROOT / "work"; out.mkdir(exist_ok=True)
    for i, p in enumerate(P):
        (out / f'{p["slug"]}.html').write_text(page(p, P[(i + 1) % len(P)]))
    print("wrote", len(P), "pages")
