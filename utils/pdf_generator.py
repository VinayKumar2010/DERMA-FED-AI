"""
Medical Analysis PDF Report Generator Module for DERMA-FED AI.
Generates publication-grade 2-Page Dermatology Image Analysis Dossiers
styled after the NEW Clinical Spatial Workstation theme:
- Deep Graphite background (#071521)
- Deep Slate panels (#0D1B26)
- Champagne Gold accents (#C5A878)
- Clinical Cyan highlights (#70B9C4)
- Soft Cool-White typography (#E8EEF2)
"""

from __future__ import annotations

import datetime
import io
import os
import sys
from PIL import Image

from utils.constants import CLASS_NAMES, FULL_CLASS_NAMES
from utils.patient_explanations import PATIENT_EXPLANATIONS, NEXT_STEPS_GUIDANCE, DERMATOLOGIST_CRITERIA

def _pil_to_png_stream(pil_img: Image.Image) -> io.BytesIO:
    """Serializes a PIL Image purely in memory to a seek-reset PNG BytesIO stream."""
    buf = io.BytesIO()
    pil_img.save(buf, format="PNG")
    buf.seek(0)
    return buf


def _draw_aspect_fitted_image(pdf: FPDF, img_buf: io.BytesIO, img_size: tuple[int, int],
                              box_x: float, box_y: float, box_w: float, box_h: float,
                              border_rgb=(30, 47, 59)):
    """Renders an image centered inside (box_x, box_y, box_w, box_h) preserving exact aspect ratio."""
    # Dark backdrop matte inside frame
    pdf.set_fill_color(7, 17, 26)
    pdf.rect(box_x, box_y, box_w, box_h, "F")

    iw, ih = img_size if (img_size[0] > 0 and img_size[1] > 0) else (box_w, box_h)
    scale = min(box_w / float(iw), box_h / float(ih))
    draw_w = iw * scale
    draw_h = ih * scale
    draw_x = box_x + (box_w - draw_w) / 2.0
    draw_y = box_y + (box_h - draw_h) / 2.0

    img_buf.seek(0)
    pdf.image(img_buf, x=draw_x, y=draw_y, w=draw_w, h=draw_h)
    pdf.set_draw_color(*border_rgb)
    pdf.set_line_width(0.25)
    pdf.rect(box_x, box_y, box_w, box_h, "D")

def generate_prototype_distance_chart(distances, pred_idx):
    """
    Generates a Matplotlib bar chart of prototype distances across all 7 HAM10000 classes.
    Styled specifically for the NEW Clinical Spatial Workstation theme.
    """
    import matplotlib
    matplotlib.use("Agg")
    import matplotlib.pyplot as plt

    fig, ax = plt.subplots(figsize=(6.2, 3.1), dpi=240)
    
    # Clinical Workstation Theme Tokens
    bg_color = "#0D1B26"
    card_bg = "#0D1B26"
    highlight_bar = "#70B9C4"
    highlight_edge = "#C5A878"
    default_bar = "#1C2B36"
    default_edge = "#2A3C4A"
    grid_color = "#162530"
    
    fig.patch.set_facecolor(bg_color)
    ax.set_facecolor(card_bg)
    
    classes = [CLASS_NAMES[i] for i in range(7)]
    y_vals = [distances[i] for i in range(7)]
    
    colors = [highlight_bar if i == pred_idx else default_bar for i in range(7)]
    edge_colors = [highlight_edge if i == pred_idx else default_edge for i in range(7)]
    
    bars = ax.bar(classes, y_vals, color=colors, edgecolor=edge_colors, linewidth=1.4, width=0.54, zorder=3)
    
    ax.set_title("PROTOTYPE EUCLIDEAN DISTANCE BY LESION CLASS", color="#E8EEF2", fontsize=9.5, fontweight="bold", pad=10)
    ax.set_xlabel("HAM10000 LESION CLASS", color="#C5A878", fontsize=8, fontweight="bold", labelpad=6)
    ax.set_ylabel("EUCLIDEAN DISTANCE (d)", color="#9BAAB5", fontsize=8, fontweight="bold", labelpad=6)
    
    ax.tick_params(colors="#9BAAB5", labelsize=7.5)
    for spine in ax.spines.values():
        spine.set_color("#20313B")
        spine.set_linewidth(0.8)
        
    ax.grid(axis="y", color=grid_color, linestyle="--", linewidth=0.7, alpha=0.9, zorder=0)
    
    max_y = max(y_vals) if max(y_vals) > 0 else 1.0
    for i, (bar, val) in enumerate(zip(bars, y_vals)):
        height = bar.get_height()
        val_str = f"{val:.2e}" if (val < 0.001 and val > 0) else f"{val:.4f}"
        is_pred = (i == pred_idx)
        ax.text(
            bar.get_x() + bar.get_width() / 2.0,
            height + max_y * 0.03,
            val_str,
            ha="center",
            va="bottom",
            color="#C5A878" if is_pred else "#8899A6",
            fontsize=7,
            fontweight="bold" if is_pred else "normal"
        )
        
    ax.set_ylim(0, max_y * 1.18)
    plt.tight_layout()
    
    buf = io.BytesIO()
    plt.savefig(buf, format="png", facecolor=fig.get_facecolor(), edgecolor="none", bbox_inches="tight")
    plt.close(fig)
    buf.seek(0)
    return buf

def get_risk_theme(code):
    """Returns clinical risk category badge data."""
    if code == "MEL":
        return "CRITICAL * MALIGNANT", (244, 63, 94), (45, 18, 24), (244, 63, 94)
    elif code == "BCC":
        return "ELEVATED * MALIGNANT", (251, 191, 36), (45, 34, 18), (251, 191, 36)
    elif code == "AKIEC":
        return "MODERATE * PRE-MALIGNANT", (250, 204, 21), (40, 36, 18), (250, 204, 21)
    else:
        return "STABLE * BENIGN", (112, 185, 196), (18, 38, 45), (112, 185, 196)

def _resolve_pdf_domain_notice(domain_validation):
    """Formats explicit non-diagnostic domain validation summary for PDF Page 1."""
    if not isinstance(domain_validation, dict):
        return (
            "DISABLED (DEFAULT)",
            "OOD domain gate is disabled (DERMA_OOD_GATE_ENABLED=false); dermoscopic domain fit was not verified.",
            (155, 170, 181),
            (18, 30, 42),
            (58, 75, 90),
        )
    status = str(domain_validation.get("status") or "unknown").lower()
    mode = str(domain_validation.get("mode") or "unknown")
    if status == "disabled" or not domain_validation.get("gate_enabled", True):
        return (
            "DISABLED (DEFAULT)",
            "OOD domain gate disabled (DERMA_OOD_GATE_ENABLED=false); dermoscopic domain fit not automatically verified.",
            (155, 170, 181),
            (18, 30, 42),
            (58, 75, 90),
        )
    if status == "non_dermoscopic_warning" or domain_validation.get("zone") == 1:
        return (
            "NON-DERMOSCOPIC WARNING (ZONE 1)",
            "Domain check flagged input outside contact dermoscopy (e.g., face/photo/UI graphic). Prototype metrics are non-diagnostic research values and may be unreliable.",
            (251, 146, 60),
            (48, 22, 16),
            (244, 63, 94),
        )
    if status == "clinical_borderline" or domain_validation.get("zone") == 2:
        return (
            "BORDERLINE ADVISORY (ZONE 2)",
            "Domain check detected clinical/macro or atypical illumination characteristics. Interpret prototype distances with clinical caution.",
            (250, 204, 21),
            (42, 34, 16),
            (234, 179, 8),
        )
    if status == "unavailable":
        return (
            "GATE UNAVAILABLE",
            "OOD safety gate checkpoint was unavailable; dermoscopic domain fit could not be verified for this upload.",
            (250, 204, 21),
            (42, 34, 16),
            (234, 179, 8),
        )
    if status == "shadow_logged" or mode == "shadow":
        zone_txt = f"Zone {domain_validation.get('zone')}" if domain_validation.get("zone") else "evaluated"
        return (
            "SHADOW MODE TELEMETRY",
            f"OOD gate executed in silent shadow mode ({zone_txt}); non-diagnostic domain check did not alter prototype distances.",
            (112, 185, 196),
            (16, 36, 46),
            (72, 130, 145),
        )
    return (
        "DERMOSCOPIC ACCEPTED (ZONE 3)",
        "Input aligned with verified dermoscopic domain prior to nearest-centroid matching (non-diagnostic research check).",
        (45, 212, 191),
        (14, 38, 42),
        (45, 212, 191),
    )


def generate_analysis_report_pdf(
    active_image_bytes,
    img_name,
    pred_code,
    pred_full,
    pred_dist,
    distances,
    gradcam_res,
    timestamp,
    metrics=None,
    report_id=None,
    domain_validation=None,
    model_metadata=None,
):
    """
    Generates a publication-grade 2-Page Medical Dermatology Analysis Dossier.
    Consumes canonical metrics computed identically by the backend inference core:
    - Nearest Prototype Distance (d)
    - Relative Prototype Proximity (%)
    - Separation Margin (d_2 - d_1)
    - Exact 7-Class Ascending Distance Rankings
    """
    from fpdf import FPDF
    from utils.explainability import GRADCAM_TARGET_LAYER_NAME, compute_canonical_prototype_metrics

    canonical = metrics if metrics is not None else compute_canonical_prototype_metrics(distances)
    pred_idx = int(canonical["pred_class_idx"])
    pred_code = canonical["pred_code"]
    pred_full = canonical["pred_full"]
    pred_dist = float(canonical["pred_dist"])
    distances = canonical["distances"]
    rankings = canonical["rankings"]
    sep_margin = float(canonical["separation_margin"])
    relative_prox = float(canonical["relative_proximity"])
    target_layer_name = (
        gradcam_res.get("target_layer")
        if isinstance(gradcam_res, dict) and gradcam_res.get("target_layer")
        else canonical.get("target_layer", GRADCAM_TARGET_LAYER_NAME)
    )

    clean_ts = timestamp.replace("-", "").replace(":", "").replace(" ", "")[:14]
    report_id = report_id or f"DF-{clean_ts}-R{pred_idx}"
    meta = model_metadata if isinstance(model_metadata, dict) else {}
    is_a1_dual = meta.get("engine_mode") == "a1_dual_research"

    risk_label, risk_text_c, risk_bg_c, risk_border_c = get_risk_theme(pred_code)

    pdf = FPDF(orientation="P", unit="mm", format="A4")
    pdf.set_auto_page_break(auto=False)

    # Purely in-memory image stream preparation (0 bytes written to temp disk)
    orig_pil = Image.open(io.BytesIO(active_image_bytes)).convert("RGB")
    orig_buf = _pil_to_png_stream(orig_pil)
    orig_size = orig_pil.size
    chart_buf = generate_prototype_distance_chart(distances, pred_idx)

    heatmap_buf, heatmap_size = None, orig_size
    overlay_buf, overlay_size = None, orig_size
    if gradcam_res and "heatmap_pil" in gradcam_res:
        hp = gradcam_res["heatmap_pil"]
        heatmap_buf = _pil_to_png_stream(hp)
        heatmap_size = hp.size
    if gradcam_res and "overlay_pil" in gradcam_res:
        op = gradcam_res["overlay_pil"]
        overlay_buf = _pil_to_png_stream(op)
        overlay_size = op.size

    # =========================================================================
    # PAGE 1: DIAGNOSTIC REQUISITION, PROTOTYPE SPECTRUM & GRAD-CAM TRIAD
    # =========================================================================
    pdf.add_page()
    
    # 1. Page Background (Deep Graphite #071521)
    pdf.set_fill_color(7, 21, 33)
    pdf.rect(0, 0, 210, 297, "F")
    
    # 2. Executive Header & Requisition Pod
    pdf.set_fill_color(13, 27, 38)
    pdf.rect(10, 10, 190, 25, "F")
    pdf.set_draw_color(197, 168, 120)
    pdf.set_line_width(0.35)
    pdf.rect(10, 10, 190, 25, "D")
    
    # Header Branding
    pdf.set_font("Helvetica", "B", 13)
    pdf.set_text_color(245, 239, 235)
    pdf.set_xy(14, 13)
    pdf.cell(50, 5, "DERMA-FED AI", ln=0)
    
    # Pills on right of brand
    pdf.set_font("Courier", "B", 7.5)
    pdf.set_text_color(197, 168, 120)
    pdf.cell(70, 5, "[ CLINICAL INTELLIGENCE DOSSIER ]", ln=0)
    pdf.set_text_color(112, 185, 196)
    pdf.cell(56, 5, "[ IN-MEMORY // 0 RAW IMAGE DISK ]", ln=1, align="R")
    
    # Subtitle
    pdf.set_font("Helvetica", "", 8)
    pdf.set_text_color(155, 170, 181)
    pdf.set_xy(14, 19)
    pdf.cell(0, 4, "Federated Skin Intelligence & Explainable AI Research Platform", ln=1)
    
    # Metadata Strip
    pdf.set_font("Courier", "", 7.5)
    pdf.set_text_color(112, 185, 196)
    pdf.set_xy(14, 26)
    hdr_model = "A1 Dual (B5 OOD + Exp3 Clf)" if is_a1_dual else "MobileViT-XS (320-D)"
    pdf.cell(0, 4, f"REQUISITION: {report_id}  |  GENERATED: {timestamp}  |  STATUS: COMPLETED  |  MODEL: {hdr_model}", ln=1)

    # 3. SECTION 1: SPECIMEN INSPECTION & PRIMARY DIAGNOSTIC FINDING
    y_sec1 = 38
    pdf.set_fill_color(13, 27, 38)
    pdf.rect(10, y_sec1, 190, 50, "F")
    pdf.set_draw_color(30, 47, 59)
    pdf.set_line_width(0.3)
    pdf.rect(10, y_sec1, 190, 50, "D")
    
    # Section Header Banner
    pdf.set_xy(14, y_sec1 + 3)
    pdf.set_font("Helvetica", "B", 8.5)
    pdf.set_text_color(197, 168, 120)
    pdf.cell(100, 4, "1. PRIMARY DIAGNOSTIC INFERENCE RESULT & SPECIMEN", ln=0)
    
    # Risk Badge on right
    pdf.set_fill_color(*risk_bg_c)
    pdf.set_draw_color(*risk_border_c)
    pdf.set_line_width(0.3)
    pdf.rect(138, y_sec1 + 2.5, 58, 5, "FD")
    pdf.set_xy(138, y_sec1 + 3)
    pdf.set_font("Helvetica", "B", 7)
    pdf.set_text_color(*risk_text_c)
    pdf.cell(58, 4, risk_label, align="C")
    
    # Uploaded Specimen Frame (Left, Aspect-Preserved)
    y_img = y_sec1 + 9
    _draw_aspect_fitted_image(pdf, orig_buf, orig_size, 14, y_img, 48, 36, border_rgb=(197, 168, 120))
    
    # Result Details (Right)
    x_res = 67
    pdf.set_xy(x_res, y_img)
    pdf.set_font("Helvetica", "B", 7.5)
    pdf.set_text_color(197, 168, 120)
    pdf.cell(0, 4, "NEAREST FEDERATED PROTOTYPE CENTROID MATCH", ln=1)
    
    pdf.set_xy(x_res, y_img + 4.5)
    pdf.set_font("Helvetica", "B", 13)
    pdf.set_text_color(245, 239, 235)
    pdf.cell(0, 6, f"{pred_full} ({pred_code})", ln=1)
    
    # Quantitative Metric Badges (3 Capsules)
    y_metrics = y_img + 12
    pdf.set_fill_color(20, 34, 46)
    pdf.rect(x_res, y_metrics, 40, 10, "F")
    pdf.rect(x_res + 43, y_metrics, 42, 10, "F")
    pdf.rect(x_res + 88, y_metrics, 41, 10, "F")
    pdf.set_draw_color(30, 47, 59)
    pdf.rect(x_res, y_metrics, 40, 10, "D")
    pdf.rect(x_res + 43, y_metrics, 42, 10, "D")
    pdf.rect(x_res + 88, y_metrics, 41, 10, "D")
    
    # Metric 1: Nearest Prototype Distance
    pdf.set_xy(x_res + 2, y_metrics + 1)
    pdf.set_font("Helvetica", "B", 5.8)
    pdf.set_text_color(155, 170, 181)
    pdf.cell(36, 3, "NEAREST DISTANCE (d):", ln=1)
    pdf.set_xy(x_res + 2, y_metrics + 4)
    pdf.set_font("Courier", "B", 8)
    pdf.set_text_color(245, 239, 235)
    dist_str = f"{pred_dist:.3e}" if (pred_dist < 0.001 and pred_dist > 0) else f"{pred_dist:.6f}"
    pdf.cell(36, 4, dist_str, ln=1)
    
    # Metric 2: Relative Prototype Proximity (Canonical Formula)
    pdf.set_xy(x_res + 45, y_metrics + 1)
    pdf.set_font("Helvetica", "B", 5.8)
    pdf.set_text_color(112, 185, 196)
    pdf.cell(38, 3, "RELATIVE PROXIMITY:", ln=1)
    pdf.set_xy(x_res + 45, y_metrics + 4)
    pdf.set_font("Courier", "B", 8)
    pdf.set_text_color(112, 185, 196)
    pdf.cell(38, 4, f"{relative_prox:.1f}%", ln=1)
    
    # Metric 3: Separation Margin (Canonical d2 - d1, single leading '+')
    pdf.set_xy(x_res + 90, y_metrics + 1)
    pdf.set_font("Helvetica", "B", 5.8)
    pdf.set_text_color(197, 168, 120)
    pdf.cell(37, 3, "SEPARATION MARGIN:", ln=1)
    pdf.set_xy(x_res + 90, y_metrics + 4)
    pdf.set_font("Courier", "B", 8)
    pdf.set_text_color(197, 168, 120)
    sep_val_str = f"{sep_margin:.3e}" if (sep_margin < 0.001 and sep_margin > 0) else f"{sep_margin:.6f}"
    pdf.cell(37, 4, f"+{sep_val_str}", ln=1)
    
    # Methodological Specification text
    pdf.set_xy(x_res, y_img + 24)
    pdf.set_font("Helvetica", "", 7)
    pdf.set_text_color(155, 170, 181)
    default_spec_text = (
        "Classification Methodology: Non-parametric nearest-centroid assignment in L2-normalized 320-D feature space.\n"
        "Feature Representation: MobileViT-XS backbone trained under FedAvg + FedProx (mu=0.01) with L2 clipping (C=1.0).\n"
        "Class Centroids: Pre-aggregated prototype vectors across 4 simulated decentralized hospital nodes (256x256 [0,1])."
    )
    spec_text = meta.get("pdf_spec_line") or default_spec_text
    pdf.multi_cell(129, 3.2, spec_text)

    # 4. SECTION 2: PROTOTYPE DISTANCE TABLE & SPECTRAL GRAPH
    y_sec2 = 91
    pdf.set_fill_color(13, 27, 38)
    pdf.rect(10, y_sec2, 190, 62, "F")
    pdf.set_draw_color(30, 47, 59)
    pdf.set_line_width(0.3)
    pdf.rect(10, y_sec2, 190, 62, "D")
    
    pdf.set_xy(14, y_sec2 + 3)
    pdf.set_font("Helvetica", "B", 8.5)
    pdf.set_text_color(197, 168, 120)
    pdf.cell(0, 4, "2. SEVEN-CLASS PROTOTYPE DISTANCE ANALYSIS & SPECTRAL GRAPH", ln=1)
    
    # Table (Left Side, 88mm total width: Rank=9, Class=13, Name=45, Dist=21)
    y_tbl = y_sec2 + 9
    w_rank, w_cls, w_name, w_dist = 9, 13, 45, 21
    tbl_w = w_rank + w_cls + w_name + w_dist
    pdf.set_font("Helvetica", "B", 6.5)
    pdf.set_fill_color(24, 38, 48)
    pdf.set_draw_color(30, 47, 59)
    pdf.set_line_width(0.2)
    pdf.set_text_color(197, 168, 120)
    
    pdf.set_xy(14, y_tbl)
    pdf.cell(w_rank, 5, "Rank", 1, 0, "C", True)
    pdf.cell(w_cls, 5, "Class", 1, 0, "C", True)
    pdf.cell(w_name, 5, "Full Lesion Name", 1, 0, "L", True)
    pdf.cell(w_dist, 5, "Distance (d)", 1, 1, "R", True)

    cur_y = y_tbl + 5.0
    for item in rankings:
        code = item["code"]
        fname = item["full_name"]
        d_val = item["distance"]
        is_pred = (item["class_idx"] == pred_idx)

        if is_pred:
            fill_rgb = (20, 46, 58)
            text_rgb = (112, 185, 196)
            font_style = "B"
            rank_str = "#1 *"
        else:
            fill_rgb = (13, 27, 38)
            text_rgb = (155, 170, 181)
            font_style = ""
            rank_str = f"#{item['rank']}"

        pdf.set_font("Helvetica", font_style, 6.2)
        name_lines = pdf.multi_cell(w_name - 1.6, 3.0, fname, split_only=True)
        row_h = max(4.6, len(name_lines) * 3.0 + 1.4)

        # Draw row background + borders uniformly across all 4 cells
        pdf.set_fill_color(*fill_rgb)
        pdf.set_draw_color(30, 47, 59)
        pdf.rect(14, cur_y, tbl_w, row_h, "F")
        pdf.rect(14, cur_y, w_rank, row_h, "D")
        pdf.rect(14 + w_rank, cur_y, w_cls, row_h, "D")
        pdf.rect(14 + w_rank + w_cls, cur_y, w_name, row_h, "D")
        pdf.rect(14 + w_rank + w_cls + w_name, cur_y, w_dist, row_h, "D")

        pdf.set_text_color(*text_rgb)
        pdf.set_xy(14, cur_y)
        pdf.cell(w_rank, row_h, rank_str, 0, 0, "C")
        pdf.cell(w_cls, row_h, code, 0, 0, "C")

        # Vertically center multi-line full lesion name with ZERO character slicing
        text_block_h = len(name_lines) * 3.0
        y_name_start = cur_y + (row_h - text_block_h) / 2.0
        pdf.set_xy(14 + w_rank + w_cls + 0.8, y_name_start)
        pdf.multi_cell(w_name - 1.6, 3.0, fname, border=0, align="L")

        d_disp = f"{d_val:.2e}" if (d_val < 0.001 and d_val > 0) else f"{d_val:.6f}"
        pdf.set_xy(14 + w_rank + w_cls + w_name, cur_y)
        pdf.cell(w_dist - 0.8, row_h, d_disp, 0, 0, "R")

        cur_y += row_h

    # Chart (Right Side, 92mm)
    chart_buf.seek(0)
    pdf.image(chart_buf, x=104, y=y_tbl - 1.5, w=92, h=46)

    # 5. SECTION 3: VISUAL ATTRIBUTIONS TRIAD (GRAD-CAM)
    y_sec3 = 156
    pdf.set_fill_color(13, 27, 38)
    pdf.rect(10, y_sec3, 190, 68, "F")
    pdf.set_draw_color(30, 47, 59)
    pdf.set_line_width(0.3)
    pdf.rect(10, y_sec3, 190, 68, "D")
    
    pdf.set_xy(14, y_sec3 + 3)
    pdf.set_font("Helvetica", "B", 8.5)
    pdf.set_text_color(197, 168, 120)
    pdf.cell(92, 4, "3. GRAD-CAM ATTRIBUTIONS TRIAD", ln=0)
    
    pdf.set_font("Courier", "B", 6.8)
    pdf.set_text_color(112, 185, 196)
    pdf.cell(90, 4, f"TARGET: {target_layer_name}", ln=1, align="R")
    
    # 3 Cards side by side (aspect-fitted into uniform 58x44 boxes)
    y_cards = y_sec3 + 9
    w_c = 58
    h_c = 44
    gap = 4
    
    # Card 1: Input Specimen
    x1 = 14
    _draw_aspect_fitted_image(pdf, orig_buf, orig_size, x1, y_cards, w_c, h_c, border_rgb=(30, 47, 59))
    pdf.set_xy(x1, y_cards + h_c + 1.5)
    pdf.set_font("Helvetica", "B", 7)
    pdf.set_text_color(245, 239, 235)
    pdf.cell(w_c, 3.5, "1. INPUT DERMOSCOPIC SCAN", ln=1, align="C")
    pdf.set_font("Helvetica", "", 6.2)
    pdf.set_text_color(155, 170, 181)
    pdf.set_x(x1)
    pdf.cell(w_c, 3, "Unpadded Original Scan (Native Aspect)", ln=1, align="C")
    
    # Card 2: Attention Heatmap
    x2 = x1 + w_c + gap
    if heatmap_buf is not None:
        _draw_aspect_fitted_image(pdf, heatmap_buf, heatmap_size, x2, y_cards, w_c, h_c, border_rgb=(197, 168, 120))
    else:
        pdf.set_fill_color(7, 17, 26)
        pdf.rect(x2, y_cards, w_c, h_c, "FD")
        pdf.set_xy(x2, y_cards + h_c / 2 - 2)
        pdf.set_font("Courier", "", 6.5)
        pdf.set_text_color(155, 170, 181)
        pdf.cell(w_c, 4, "Omitted per Report Pref", align="C")
    pdf.set_xy(x2, y_cards + h_c + 1.5)
    pdf.set_font("Helvetica", "B", 7)
    pdf.set_text_color(197, 168, 120)
    pdf.cell(w_c, 3.5, "2. GRAD-CAM ATTENTION HEATMAP", ln=1, align="C")
    pdf.set_font("Helvetica", "", 6.2)
    pdf.set_text_color(155, 170, 181)
    pdf.set_x(x2)
    pdf.cell(w_c, 3, "Spatial Gradients at backbone.final_conv", ln=1, align="C")
    
    # Card 3: Explanation Overlay
    x3 = x2 + w_c + gap
    if overlay_buf is not None:
        _draw_aspect_fitted_image(pdf, overlay_buf, overlay_size, x3, y_cards, w_c, h_c, border_rgb=(112, 185, 196))
    else:
        pdf.set_fill_color(7, 17, 26)
        pdf.rect(x3, y_cards, w_c, h_c, "FD")
        pdf.set_xy(x3, y_cards + h_c / 2 - 2)
        pdf.set_font("Courier", "", 6.5)
        pdf.set_text_color(155, 170, 181)
        pdf.cell(w_c, 4, "Omitted per Report Pref", align="C")
    pdf.set_xy(x3, y_cards + h_c + 1.5)
    pdf.set_font("Helvetica", "B", 7)
    pdf.set_text_color(112, 185, 196)
    pdf.cell(w_c, 3.5, "3. MORPHOLOGICAL ATTRIBUTION OVERLAY", ln=1, align="C")
    pdf.set_font("Helvetica", "", 6.2)
    pdf.set_text_color(155, 170, 181)
    pdf.set_x(x3)
    pdf.cell(w_c, 3, "50% Blended Aligned Saliency Overlay", ln=1, align="C")

    # 6. DOMAIN VALIDATION STATUS BAR + SECTION 4: AUTOMATED TECHNICAL INTERPRETATION
    dom_badge, dom_summary, dom_text_c, dom_bg_c, dom_border_c = _resolve_pdf_domain_notice(domain_validation)
    y_dom = 226
    pdf.set_fill_color(*dom_bg_c)
    pdf.rect(10, y_dom, 190, 12, "F")
    pdf.set_draw_color(*dom_border_c)
    pdf.set_line_width(0.3)
    pdf.rect(10, y_dom, 190, 12, "D")
    pdf.set_xy(14, y_dom + 1.4)
    pdf.set_font("Helvetica", "B", 6.8)
    pdf.set_text_color(*dom_text_c)
    pdf.cell(0, 3.2, f"DOMAIN VALIDATION STATUS: {dom_badge}  [NON-DIAGNOSTIC QUALITY CHECK]", ln=1)
    pdf.set_xy(14, y_dom + 4.8)
    pdf.set_font("Helvetica", "", 6.7)
    pdf.set_text_color(226, 232, 240)
    pdf.multi_cell(182, 3.0, dom_summary)

    y_sec4 = 240
    pdf.set_fill_color(13, 27, 38)
    pdf.rect(10, y_sec4, 190, 40, "F")
    pdf.set_draw_color(30, 47, 59)
    pdf.set_line_width(0.3)
    pdf.rect(10, y_sec4, 190, 40, "D")
    
    pdf.set_xy(14, y_sec4 + 2.5)
    pdf.set_font("Helvetica", "B", 8.5)
    pdf.set_text_color(197, 168, 120)
    pdf.cell(0, 4, "4. AUTOMATED TECHNICAL INTERPRETATION & MORPHOLOGICAL RATIONALE", ln=1)
    
    pdf.set_xy(14, y_sec4 + 7.5)
    pdf.set_font("Helvetica", "", 7.2)
    pdf.set_text_color(203, 213, 225)
    tech_summary = (
        f"Specimen evaluation identifies closest convergence to class centroid prototype '{pred_full}' ({pred_code}) "
        f"at Euclidean distance d = {dist_str} (Relative Prototype Proximity: {relative_prox:.1f}%) in L2-normalized "
        f"320-dimensional MobileViT-XS penultimate feature space.\n\n"
        f"Grad-CAM backpropagation targeting {target_layer_name} isolates primary receptive fields driving "
        f"prototype centroid minimization (with reflection-padding cropped to native specimen coordinates). "
        f"Separation margin (d2 - d1) to the second-nearest prototype is +{sep_val_str}."
    )
    pdf.multi_cell(182, 3.4, tech_summary)

    # Page 1 Footer
    pdf.set_xy(10, 284)
    pdf.set_font("Courier", "", 7.2)
    pdf.set_text_color(155, 170, 181)
    pdf.cell(95, 4, f"DERMA-FED AI PLATFORM // REQUISITION: {report_id}", 0, 0, "L")
    pdf.cell(95, 4, "CONFIDENTIAL MEDICAL RESEARCH DOSSIER  |  PAGE 1 OF 2", 0, 1, "R")

    # =========================================================================
    # PAGE 2: CLINICAL ACTION DIRECTIVES, FEDERATED PRIVACY & DISCLAIMER
    # =========================================================================
    pdf.add_page()
    
    # Background
    pdf.set_fill_color(7, 21, 33)
    pdf.rect(0, 0, 210, 297, "F")
    
    # Page 2 Running Header
    pdf.set_fill_color(13, 27, 38)
    pdf.rect(10, 10, 190, 15, "F")
    pdf.set_draw_color(197, 168, 120)
    pdf.set_line_width(0.3)
    pdf.rect(10, 10, 190, 15, "D")
    
    pdf.set_font("Helvetica", "B", 10)
    pdf.set_text_color(245, 239, 235)
    pdf.set_xy(14, 13)
    pdf.cell(100, 4, "DERMA-FED AI -- CLINICAL DOSSIER CONTINUED", ln=0)
    pdf.set_font("Courier", "", 7.5)
    pdf.set_text_color(112, 185, 196)
    pdf.cell(82, 4, f"REQUISITION: {report_id}", ln=1, align="R")
    
    pdf.set_font("Helvetica", "", 7.5)
    pdf.set_text_color(155, 170, 181)
    pdf.set_xy(14, 18)
    pdf.cell(0, 4, f"Patient Guidance, Federated Privacy Audit Trail & Histopathological Notice  |  Page 2 of 2", ln=1)

    # 7. SECTION 5: PATIENT-FRIENDLY EXPLANATION & SAFE FOLLOW-UP PATHWAY
    y_sec5 = 28
    pdf.set_fill_color(13, 27, 38)
    pdf.rect(10, y_sec5, 190, 104, "F")
    pdf.set_draw_color(30, 47, 59)
    pdf.set_line_width(0.3)
    pdf.rect(10, y_sec5, 190, 104, "D")
    
    pdf.set_xy(14, y_sec5 + 3.5)
    pdf.set_font("Helvetica", "B", 8.5)
    pdf.set_text_color(197, 168, 120)
    pdf.cell(0, 4, "5. PATIENT-FRIENDLY CLINICAL EXPLANATION & SAFE NEXT STEPS", ln=1)
    
    # Sub-card A: Clinical Meaning
    patient_exp = PATIENT_EXPLANATIONS.get(pred_code, PATIENT_EXPLANATIONS["NV"])
    pdf.set_xy(14, y_sec5 + 10)
    pdf.set_font("Helvetica", "B", 8)
    pdf.set_text_color(245, 239, 235)
    pdf.cell(0, 4, f"A. What does this result mean? ({pred_full} - {pred_code})", ln=1)
    
    pdf.set_font("Helvetica", "", 7.2)
    pdf.set_text_color(203, 213, 225)
    pdf.set_x(14)
    pdf.multi_cell(182, 3.5, patient_exp)
    
    # Sub-card B: Safe Next-Step Guidance
    y_next = pdf.get_y() + 3
    pdf.set_xy(14, y_next)
    pdf.set_font("Helvetica", "B", 8)
    pdf.set_text_color(112, 185, 196)
    pdf.cell(0, 4, "B. Recommended Clinical Follow-up Actions:", ln=1)
    
    next_steps = NEXT_STEPS_GUIDANCE.get(pred_code, NEXT_STEPS_GUIDANCE["NV"])
    pdf.set_font("Helvetica", "", 7.2)
    pdf.set_text_color(203, 213, 225)
    for step in next_steps:
        pdf.set_x(16)
        pdf.cell(4, 3.5, "*", ln=0)
        pdf.multi_cell(176, 3.5, step)
        
    # Sub-card C: Dermatologist Criteria
    y_crit = pdf.get_y() + 3
    pdf.set_xy(14, y_crit)
    pdf.set_font("Helvetica", "B", 8)
    pdf.set_text_color(197, 168, 120)
    pdf.cell(0, 4, "C. Standard Clinical Dermatology Evaluation Triggers:", ln=1)
    
    pdf.set_font("Helvetica", "", 7)
    pdf.set_text_color(203, 213, 225)
    for crit in DERMATOLOGIST_CRITERIA[:4]:
        pdf.set_x(16)
        pdf.cell(4, 3.3, "*", ln=0)
        pdf.multi_cell(176, 3.3, crit)

    # 8. SECTION 6: FEDERATED PRIVACY & ALGORITHMIC AUDIT TRAIL
    y_sec6 = 136
    pdf.set_fill_color(13, 27, 38)
    pdf.rect(10, y_sec6, 190, 64, "F")
    pdf.set_draw_color(30, 47, 59)
    pdf.set_line_width(0.3)
    pdf.rect(10, y_sec6, 190, 64, "D")
    
    pdf.set_xy(14, y_sec6 + 3.5)
    pdf.set_font("Helvetica", "B", 8.5)
    pdf.set_text_color(197, 168, 120)
    pdf.cell(100, 4, "6. FEDERATED PRIVACY & ALGORITHMIC AUDIT TRAIL", ln=0)
    
    # Privacy badge
    pdf.set_fill_color(18, 38, 45)
    pdf.set_draw_color(112, 185, 196)
    pdf.rect(128, y_sec6 + 3, 68, 5, "FD")
    pdf.set_xy(128, y_sec6 + 3.5)
    pdf.set_font("Helvetica", "B", 6.8)
    pdf.set_text_color(112, 185, 196)
    pdf.cell(68, 4, "ZERO RAW IMAGE TRANSMISSION", align="C")
    
    # 4 Audit Pods
    y_pods = y_sec6 + 10
    w_pod = 43
    h_pod = 20
    gap_p = 3.3
    
    # Pod 1: Nodes
    p1 = 14
    pdf.set_fill_color(20, 34, 46)
    pdf.rect(p1, y_pods, w_pod, h_pod, "F")
    pdf.set_draw_color(30, 47, 59)
    pdf.rect(p1, y_pods, w_pod, h_pod, "D")
    pdf.set_xy(p1 + 2.5, y_pods + 2)
    pdf.set_font("Helvetica", "B", 6.2)
    pdf.set_text_color(155, 170, 181)
    pdf.cell(w_pod - 5, 3, "FEDERATED NODES", ln=1)
    pdf.set_font("Helvetica", "B", 8.5)
    pdf.set_text_color(245, 239, 235)
    pdf.set_x(p1 + 2.5)
    pdf.cell(w_pod - 5, 5, "4 Simulated Nodes", ln=1)
    pdf.set_font("Courier", "", 6.5)
    pdf.set_text_color(197, 168, 120)
    pdf.set_x(p1 + 2.5)
    pdf.cell(w_pod - 5, 4, "Virtual Partitions", ln=1)
    
    # Pod 2: Privacy Guard (Honest Telemetry)
    p2 = p1 + w_pod + gap_p
    pdf.set_fill_color(20, 34, 46)
    pdf.rect(p2, y_pods, w_pod, h_pod, "F")
    pdf.rect(p2, y_pods, w_pod, h_pod, "D")
    pdf.set_xy(p2 + 2.5, y_pods + 2)
    pdf.set_font("Helvetica", "B", 6.2)
    pdf.set_text_color(155, 170, 181)
    pdf.cell(w_pod - 5, 3, "GRADIENT CLIPPING", ln=1)
    pdf.set_font("Helvetica", "B", 8.5)
    pdf.set_text_color(245, 239, 235)
    pdf.set_x(p2 + 2.5)
    pdf.cell(w_pod - 5, 5, "L2 Bound C = 1.0", ln=1)
    pdf.set_font("Courier", "", 6.5)
    pdf.set_text_color(112, 185, 196)
    pdf.set_x(p2 + 2.5)
    pdf.cell(w_pod - 5, 4, "Formal Eps: N/A", ln=1)
    
    # Pod 3: Architecture
    p3 = p2 + w_pod + gap_p
    pdf.set_fill_color(20, 34, 46)
    pdf.rect(p3, y_pods, w_pod, h_pod, "F")
    pdf.rect(p3, y_pods, w_pod, h_pod, "D")
    pdf.set_xy(p3 + 2.5, y_pods + 2)
    pdf.set_font("Helvetica", "B", 6.2)
    pdf.set_text_color(155, 170, 181)
    pdf.cell(w_pod - 5, 3, "BACKBONE MODEL", ln=1)
    pdf.set_font("Helvetica", "B", 8.0 if is_a1_dual else 8.5)
    pdf.set_text_color(245, 239, 235)
    pdf.set_x(p3 + 2.5)
    pdf.cell(w_pod - 5, 5, "Exp3 R2 + B5 OOD" if is_a1_dual else "MobileViT-XS", ln=1)
    pdf.set_font("Courier", "", 6.2 if is_a1_dual else 6.5)
    pdf.set_text_color(197, 168, 120)
    pdf.set_x(p3 + 2.5)
    pdf.cell(w_pod - 5, 4, meta.get("embedding_space_label", "320-D Normalized"), ln=1)
    
    # Pod 4: Aggregation
    p4 = p3 + w_pod + gap_p
    pdf.set_fill_color(20, 34, 46)
    pdf.rect(p4, y_pods, w_pod, h_pod, "F")
    pdf.rect(p4, y_pods, w_pod, h_pod, "D")
    pdf.set_xy(p4 + 2.5, y_pods + 2)
    pdf.set_font("Helvetica", "B", 6.2)
    pdf.set_text_color(155, 170, 181)
    pdf.cell(w_pod - 5, 3, "AGGREGATION PROTO", ln=1)
    pdf.set_font("Helvetica", "B", 8.5)
    pdf.set_text_color(245, 239, 235)
    pdf.set_x(p4 + 2.5)
    pdf.cell(w_pod - 5, 5, "FedAvg + FedProx", ln=1)
    pdf.set_font("Courier", "", 6.0 if is_a1_dual else 6.5)
    pdf.set_text_color(112, 185, 196)
    pdf.set_x(p4 + 2.5)
    pdf.cell(w_pod - 5, 4, meta.get("rounds_label", "mu=0.01 (11 Rnds)"), ln=1)
    
    # Privacy Narrative Description (Honest)
    pdf.set_xy(14, y_pods + 23)
    pdf.set_font("Helvetica", "", 7.2)
    pdf.set_text_color(155, 170, 181)
    default_audit_narrative = (
        "Decentralized Federated Learning Protocol: Patient dermoscopic scans remain strictly within each simulated partition "
        "(0 raw images transmitted during training). Local updates applied L2 gradient norm clipping (C = 1.0) under FedAvg + FedProx "
        "(mu = 0.01, selected Round 11); zero Gaussian DP noise or RDP privacy accountant is implemented, so no formal (epsilon, delta) "
        "privacy guarantee is claimed. Uploaded specimens execute ephemerally in RAM with zero temporary image files written to disk."
    )
    audit_narrative = meta.get("pdf_audit_summary") or default_audit_narrative
    pdf.multi_cell(182, 3.4, audit_narrative)

    # 9. SECTION 7: RESEARCH DISCLAIMER & HISTOPATHOLOGY NOTICE
    y_disc = 205
    pdf.set_fill_color(20, 18, 16) # Tinted charcoal
    pdf.rect(10, y_disc, 190, 74, "F")
    pdf.set_draw_color(197, 168, 120)
    pdf.set_line_width(0.35)
    pdf.rect(10, y_disc, 190, 74, "D")
    
    pdf.set_xy(14, y_disc + 3.5)
    pdf.set_font("Helvetica", "B", 8.5)
    pdf.set_text_color(197, 168, 120)
    pdf.cell(0, 4, "[!] ACADEMIC RESEARCH NOTICE & HISTOPATHOLOGICAL BIOPSY DISCLAIMER", ln=1)
    
    pdf.set_xy(14, y_disc + 9.5)
    pdf.set_font("Helvetica", "", 7.2)
    pdf.set_text_color(226, 232, 240)
    disc_text = (
        "1. ACADEMIC EVALUATION SOFTWARE ONLY: This digital dossier is generated by DERMA-FED AI for academic evaluation and peer-reviewed methodology demonstration. "
        "It has not been cleared via 510(k), approved, or certified by the FDA, EMA, or any health authority as a medical diagnostic device.\n\n"
        "2. NON-PARAMETRIC METRICS & SKIN-TONE LIMITS: Reported distances reflect L2 centroid geometry in 320-D feature space, not calibrated posterior probabilities or biopsy substitutes. "
        "HAM10000 lacks stratified Fitzpatrick IV-VI dark-skin validation; minority recall and demographic generalizability remain limited.\n\n"
        "3. HISTOPATHOLOGICAL EXAMINATION MANDATE: AI outputs can fail under OOD uploads, illumination shift, or lens vignetting. Definitive clinical diagnosis requires in-person dermatological assessment and histopathology where indicated."
    )
    pdf.multi_cell(182, 3.4, disc_text)

    # Page 2 Footer
    pdf.set_xy(10, 284)
    pdf.set_font("Courier", "", 7.2)
    pdf.set_text_color(155, 170, 181)
    pdf.cell(95, 4, f"DERMA-FED AI PLATFORM // REQUISITION: {report_id}", 0, 0, "L")
    pdf.cell(95, 4, "CONFIDENTIAL MEDICAL RESEARCH DOSSIER  |  PAGE 2 OF 2", 0, 1, "R")

    return bytes(pdf.output())
