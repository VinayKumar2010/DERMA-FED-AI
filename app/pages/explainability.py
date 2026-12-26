"""
Page 6: Explainability Studio Module — Phase 43 Spatial UI Redesign.
DERMA-FED AI — SPATIAL SKIN INTELLIGENCE
AI Vision Studio: 3-Panel Spatial Grad-CAM Viewport, Relative Prototype Similarity (%),
Horizontal Prototype Distance Graph & Patient-Friendly Guidance.
"""

import io
import torch
import numpy as np
import pandas as pd
import matplotlib.pyplot as plt
from PIL import Image
import streamlit as st

from utils.constants import CLASS_NAMES, FULL_CLASS_NAMES
from utils.preprocessing import preprocess_uploaded_image
from utils.explainability import (
    predict_with_federated_prototypes,
    generate_gradcam
)
from utils.patient_explanations import (
    PATIENT_EXPLANATIONS,
    NEXT_STEPS_GUIDANCE,
    DERMATOLOGIST_CRITERIA,
    REPORT_GLOSSARY
)
from app.model_loader import load_final_model, load_federated_prototypes
from app.components.spatial_shell import render_spatial_app_shell

def generate_horizontal_distance_chart(distances, pred_idx):
    """
    Generates a Matplotlib horizontal bar chart of 320-D prototype Euclidean distances across all 7 classes.
    Styled cleanly to match the spatial medical theme.
    """
    fig, ax = plt.subplots(figsize=(7.5, 3.5), dpi=200)
    fig.patch.set_facecolor("#070D1B")
    ax.set_facecolor("#070D1B")
    
    classes = [CLASS_NAMES[i] for i in range(7)]
    y_vals = [float(distances[i]) for i in range(7)]
    y_pos = np.arange(len(classes))
    
    colors = ["#38BDF8" if i == pred_idx else "#1E293B" for i in range(7)]
    edge_colors = ["#34D399" if i == pred_idx else "#334155" for i in range(7)]
    
    bars = ax.barh(y_pos, y_vals, color=colors, edgecolor=edge_colors, height=0.55, align='center')
    
    ax.set_yticks(y_pos)
    ax.set_yticklabels(classes, color="#CBD5E1", fontsize=9, fontweight="bold")
    ax.invert_yaxis()
    
    ax.set_title("Prototype Distance by Lesion Class (Lower = Closer Match)", color="#F8FAFC", fontsize=10, fontweight="bold", pad=12)
    ax.set_xlabel("Euclidean Distance (320-D MobileViT Feature Space)", color="#94A3B8", fontsize=8, fontweight="bold")
    
    ax.tick_params(colors="#CBD5E1", labelsize=8)
    for spine in ax.spines.values():
        spine.set_color("#1E293B")
        spine.set_linewidth(1)
        
    ax.grid(axis="x", color="#0F172A", linestyle="--", linewidth=0.8, alpha=0.7)
    
    max_x = max(y_vals) if max(y_vals) > 0 else 1.0
    ax.set_xlim(0, max_x * 1.35)
    
    for i, bar in enumerate(bars):
        val = y_vals[i]
        ax.text(
            val + max_x * 0.02,
            bar.get_y() + bar.get_height() / 2.0,
            f"d = {val:.8f}",
            ha="left",
            va="center",
            color="#34D399" if i == pred_idx else "#94A3B8",
            fontsize=7.5,
            fontweight="bold"
        )
        
    plt.tight_layout()
    buf = io.BytesIO()
    plt.savefig(buf, format="png", facecolor=fig.get_facecolor(), edgecolor="none", bbox_inches="tight")
    plt.close(fig)
    buf.seek(0)
    return buf

def render_disclaimer():
    """Renders standardized AI Research Result Disclaimer"""
    st.markdown("""<div class="glass-card" style="border-left: 4px solid #f59e0b; padding: 1.25rem; margin-top: 2rem; background: rgba(245, 158, 11, 0.08);">
<div style="font-size: 0.82rem; font-weight: 800; color: #fbbf24; text-transform: uppercase; letter-spacing: 0.08em; margin-bottom: 0.3rem;">
⚠️ AI Research Result — Not a Medical Diagnosis
</div>
<div style="font-size: 0.88rem; color: #CBD5E1; line-height: 1.6;">
This system is an academic research prototype. The predicted lesion class and Grad-CAM visualization are model outputs and are not a clinically validated diagnosis. Relative Prototype Similarity is not a medical probability, confidence score, or malignancy risk estimate. Please consult a qualified dermatologist or healthcare professional for medical evaluation.
</div>
</div>""", unsafe_allow_html=True)

def render_page():
    # Enforce Universal Spatial Shell and Floating Navigation Dock
    current_page = render_spatial_app_shell("06_explainability")
    if current_page != "06_explainability":
        if current_page == "landing":
            from app.pages import home
            home.render_page()
            return
        elif current_page == "05_prediction":
            from app.pages import prediction
            prediction.render_page()
            return
        elif current_page == "08_final_report":
            from app.pages import final_report
            final_report.render_page()
            return

    # Header Section
    st.markdown("""<div style="font-size: 0.76rem; font-weight: 800; color: #a78bfa; letter-spacing: 0.16em; text-transform: uppercase; margin-bottom: 0.35rem;">
AI VISION STUDIO
</div>
<div style="margin-bottom: 1.75rem;">
<h1 style="font-size: 2.3rem; font-weight: 800; color: #F8FAFC; margin-bottom: 0.35rem;">WHY DID THE AI MAKE THIS PREDICTION?</h1>
<p style="font-size: 1.05rem; color: #94A3B8; margin-bottom: 0;">Patient-friendly feature attribution, 3-panel spatial Grad-CAM canvas, relative similarity (%), and safe guidance.</p>
</div>""", unsafe_allow_html=True)

    active_image_bytes = st.session_state.get('active_image_bytes', None)
    
    # EMPTY STATE: NO IMAGE ANALYZED YET
    if active_image_bytes is None:
        st.markdown("""<div class="glass-card" style="text-align: center; padding: 3.5rem 1.5rem; margin-bottom: 1.75rem; border: 1px dashed rgba(167, 139, 250, 0.45);">
<div style="font-size: 3.8rem; margin-bottom: 0.75rem; filter: drop-shadow(0 0 18px rgba(167, 139, 250, 0.6));">📷</div>
<div style="font-size: 1.65rem; font-weight: 800; color: #F8FAFC; margin-bottom: 0.4rem;">No Image Has Been Analyzed Yet</div>
<div style="font-size: 0.98rem; color: #CBD5E1; max-width: 600px; margin: 0 auto 1.75rem auto; line-height: 1.65;">
Please upload or select a dermoscopic skin image in the <strong>Analyze Skin Image</strong> workspace first to inspect prototype similarity metrics, Grad-CAM spatial heatmaps, and patient explanations.
</div>
</div>""", unsafe_allow_html=True)

        if st.button("GO TO ANALYZE SKIN IMAGE →", key="btn_goto_analyze_from_xai", use_container_width=True):
            st.session_state['current_page'] = "05_prediction"
            st.rerun()

        render_disclaimer()
        return

    # ACTIVE STATE: LOAD INFERENCE ARTIFACTS
    try:
        image = Image.open(io.BytesIO(active_image_bytes)).convert("RGB")
        img_name = st.session_state.get('active_image_name', 'Dermoscopic Image')
        
        if 'analysis_pred_idx' in st.session_state and 'analysis_distances' in st.session_state and 'analysis_gradcam' in st.session_state:
            pred_idx = st.session_state['analysis_pred_idx']
            distances = st.session_state['analysis_distances']
            sorted_idxs = st.session_state['analysis_sorted_idxs']
            gradcam_res = st.session_state['analysis_gradcam']
        else:
            model, _ = load_final_model()
            prototypes_tensor, _ = load_federated_prototypes()
            input_tensor, _ = preprocess_uploaded_image(image)
            
            pred_idx, distances, sorted_idxs = predict_with_federated_prototypes(
                model, input_tensor, prototypes_tensor
            )
            gradcam_res = generate_gradcam(
                model, input_tensor, prototypes_tensor, pred_class_idx=pred_idx
            )
            
            st.session_state['analysis_pred_idx'] = pred_idx
            st.session_state['analysis_distances'] = distances
            st.session_state['analysis_sorted_idxs'] = sorted_idxs
            st.session_state['analysis_gradcam'] = gradcam_res

        pred_code = CLASS_NAMES[pred_idx]
        pred_full = FULL_CLASS_NAMES.get(pred_code, pred_code)
        pred_dist = distances[pred_idx]

        # Calculate Relative Prototype Similarity (%)
        epsilon = 1e-12
        distances_np = np.array(distances, dtype=np.float64)
        inv_dists = 1.0 / (distances_np + epsilon)
        similarity_pcts = (inv_dists / np.sum(inv_dists)) * 100.0
        pred_sim_pct = similarity_pcts[pred_idx]

        simple_explanation = PATIENT_EXPLANATIONS.get(pred_code, PATIENT_EXPLANATIONS["NV"])
        next_steps = NEXT_STEPS_GUIDANCE.get(pred_code, NEXT_STEPS_GUIDANCE["NV"])
        is_concerning_class = pred_code in ["MEL", "BCC", "AKIEC"]

        # 1. AI VISION STUDIO — UNIFIED 3-PANEL VIEWPORT CANVAS
        st.markdown("""<div class="spatial-viewport-container" style="position: relative; padding: 1.75rem; margin-bottom: 2rem; border-color: rgba(167, 139, 250, 0.5);">
<div class="viewport-reticle reticle-tl" style="border-color: #a78bfa;"></div>
<div class="viewport-reticle reticle-tr" style="border-color: #a78bfa;"></div>
<div class="viewport-reticle reticle-bl" style="border-color: #a78bfa;"></div>
<div class="viewport-reticle reticle-br" style="border-color: #a78bfa;"></div>
<div class="viewport-scan-hud" style="background: linear-gradient(90deg, transparent 0%, #a78bfa 50%, transparent 100%); box-shadow: 0 0 18px #a78bfa;"></div>

<div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 1.25rem;">
<div>
<div style="font-size: 1.3rem; font-weight: 800; color: #F8FAFC;">AI VISION STUDIO • GRAD-CAM ATTENTION VIEWPORT</div>
<div style="font-size: 0.85rem; color: #CBD5E1;">Target Layer: MobileViT.conv_1x1 • 320-D Penultimate Feature Vector Attribution</div>
</div>
<div style="background: rgba(167, 139, 250, 0.15); border: 1px solid rgba(167, 139, 250, 0.5); color: #c084fc; font-size: 0.78rem; font-weight: 800; padding: 0.3rem 0.85rem; border-radius: 20px;">
● REAL-TIME XAI OVERLAY
</div>
</div>""", unsafe_allow_html=True)

        col_v1, col_v2, col_v3 = st.columns(3)
        with col_v1:
            st.markdown("""<div style="text-align: center; padding: 0.6rem; background: rgba(11, 19, 38, 0.7); border: 1px solid rgba(148, 163, 184, 0.25); border-radius: 14px; margin-bottom: 0.5rem;">
<div style="font-weight: 800; color: #F8FAFC; font-size: 0.85rem; letter-spacing: 0.06em; text-transform: uppercase;">01 ORIGINAL IMAGE</div>
</div>""", unsafe_allow_html=True)
            st.image(gradcam_res["orig_pil"], width="stretch")

        with col_v2:
            st.markdown("""<div style="text-align: center; padding: 0.6rem; background: rgba(11, 19, 38, 0.7); border: 1px solid rgba(56, 189, 248, 0.4); border-radius: 14px; margin-bottom: 0.5rem;">
<div style="font-weight: 800; color: #38bdf8; font-size: 0.85rem; letter-spacing: 0.06em; text-transform: uppercase;">02 AI HEATMAP</div>
</div>""", unsafe_allow_html=True)
            st.image(gradcam_res["heatmap_pil"], width="stretch")

        with col_v3:
            st.markdown("""<div style="text-align: center; padding: 0.6rem; background: rgba(11, 19, 38, 0.7); border: 1px solid rgba(52, 211, 153, 0.4); border-radius: 14px; margin-bottom: 0.5rem;">
<div style="font-weight: 800; color: #34D399; font-size: 0.85rem; letter-spacing: 0.06em; text-transform: uppercase;">03 GRAD-CAM OVERLAY</div>
</div>""", unsafe_allow_html=True)
            st.image(gradcam_res["overlay_pil"], width="stretch")

        st.markdown('</div>', unsafe_allow_html=True)

        # 2. PREDICTED LESION & METRICS BREAKDOWN
        col_res1, col_res2 = st.columns([1, 1.3])
        with col_res1:
            st.markdown('<div class="glass-card" style="padding: 1.2rem; text-align: center; border: 1px solid rgba(56, 189, 248, 0.35); height: 100%;">', unsafe_allow_html=True)
            st.image(image, width="stretch")
            st.markdown(f"""<div style="margin-top: 0.75rem; font-size: 0.85rem; color: #CBD5E1;">
<strong>File:</strong> <span style="color: #F8FAFC;">{img_name}</span> ({image.width} × {image.height} px)
</div>""", unsafe_allow_html=True)
            st.markdown('</div>', unsafe_allow_html=True)

        with col_res2:
            st.markdown(f"""<div class="glass-card" style="padding: 1.5rem; border-left: 5px solid {'#f472b6' if is_concerning_class else '#38bdf8'}; height: 100%;">
<div style="font-size: 0.78rem; font-weight: 800; color: {'#f472b6' if is_concerning_class else '#38bdf8'}; text-transform: uppercase; letter-spacing: 0.12em; margin-bottom: 0.35rem;">
PREDICTED LESION CLASS
</div>
<div style="font-size: 1.85rem; font-weight: 800; color: #F8FAFC; margin-bottom: 0.25rem;">
{pred_full} <span style="font-size: 1.15rem; color: #38bdf8;">({pred_code})</span>
</div>
<div style="font-size: 1.2rem; font-weight: 800; color: #34D399; margin-bottom: 0.6rem;">
Relative Prototype Similarity: {pred_sim_pct:.2f}%
</div>
<div style="background: rgba(11, 19, 38, 0.6); border: 1px solid rgba(148, 163, 184, 0.2); border-radius: 12px; padding: 1rem; font-size: 0.88rem; color: #CBD5E1; line-height: 1.6;">
• <strong>Euclidean Prototype Distance:</strong> d = {pred_dist:.8f}<br/>
• <strong>Embedding Space:</strong> 320-D MobileViT Penultimate Vector<br/>
• <strong>Prototype Source:</strong> Global Federated Centroid Matrix [7, 320]
</div>
</div>""", unsafe_allow_html=True)

        st.markdown("<br/>", unsafe_allow_html=True)

        # 3. RELATIVE PROTOTYPE SIMILARITY (%) VISUAL BARS
        st.markdown("""<div style="font-size: 1.2rem; font-weight: 800; color: #F8FAFC; margin-bottom: 0.5rem;">
RELATIVE PROTOTYPE SIMILARITY (%)
</div>""", unsafe_allow_html=True)
        
        st.markdown('<div class="glass-card" style="padding: 1.5rem; margin-bottom: 1.75rem;">', unsafe_allow_html=True)
        st.markdown("""<div style="font-size: 0.88rem; color: #CBD5E1; margin-bottom: 1.15rem;">
Relative Prototype Similarity (%) measures the proportional inverse-distance proximity of the image embedding to all 7 global class centroids.
</div>""", unsafe_allow_html=True)

        for i in range(7):
            code = CLASS_NAMES[i]
            full_name = FULL_CLASS_NAMES.get(code, code)
            dist_val = float(distances[i])
            pct = float(similarity_pcts[i])
            is_pred = (i == pred_idx)
            
            st.markdown(f"""<div style="margin-bottom: 0.8rem;">
<div style="display: flex; justify-content: space-between; font-size: 0.88rem; font-weight: 700; color: {'#34D399' if is_pred else '#F8FAFC'}; margin-bottom: 0.25rem;">
<span>{'★ ' if is_pred else ''}{full_name} ({code})</span>
<span>{pct:.2f}% &nbsp;<span style="font-size: 0.8rem; font-weight: 400; color: #94A3B8;">(d = {dist_val:.8f})</span></span>
</div>
<div style="background: rgba(3, 7, 18, 0.8); height: 9px; border-radius: 5px; overflow: hidden; border: 1px solid rgba(148, 163, 184, 0.18);">
<div style="background: {'linear-gradient(90deg, #38bdf8 0%, #34d399 100%)' if is_pred else '#334155'}; width: {min(100.0, max(2.0, pct))}%; height: 100%; border-radius: 5px;"></div>
</div>
</div>""", unsafe_allow_html=True)

        st.markdown("""<div style="font-size: 0.8rem; color: #94A3B8; background: rgba(3, 7, 18, 0.65); border: 1px solid rgba(148, 163, 184, 0.2); padding: 0.75rem 1rem; border-radius: 10px; margin-top: 1.1rem;">
📌 <strong>Methodology Note:</strong> Relative Prototype Similarity compares how close this image's feature representation is to each class prototype. It is not a medical probability, diagnostic confidence score, or malignancy risk estimate.
</div>""", unsafe_allow_html=True)
        st.markdown('</div>', unsafe_allow_html=True)

        # 4. PROTOTYPE DISTANCE CHART
        st.markdown("""<div style="font-size: 1.2rem; font-weight: 800; color: #F8FAFC; margin-bottom: 0.5rem;">
PROTOTYPE DISTANCE BY LESION CLASS
</div>""", unsafe_allow_html=True)
        
        col_g_chart, col_g_info = st.columns([1.3, 1])
        with col_g_chart:
            st.markdown('<div class="glass-card" style="padding: 1rem; text-align: center;">', unsafe_allow_html=True)
            chart_buf = generate_horizontal_distance_chart(distances, pred_idx)
            st.image(chart_buf, width="stretch")
            st.markdown('</div>', unsafe_allow_html=True)

        with col_g_info:
            st.markdown("""<div class="glass-card" style="padding: 1.35rem; height: 100%;">
<div style="font-size: 0.95rem; font-weight: 800; color: #38bdf8; margin-bottom: 0.5rem;">Understanding Prototype Distance</div>
<div style="font-size: 0.88rem; color: #CBD5E1; line-height: 1.65;">
• <strong>320-D Feature Vector:</strong> MobileViT extracts a 320-dimensional feature vector from the uploaded image.<br/>
• <strong>Euclidean Metric:</strong> Distance d_k = ||z(x) - p_k||_2 measures distance to each class prototype centroid.<br/>
• <strong>Lower Distance = Closer Match:</strong> The class with the smallest Euclidean distance is selected as the nearest prototype match.
</div>
</div>""", unsafe_allow_html=True)

        st.markdown("<br/>", unsafe_allow_html=True)

        # 5. WHY THIS RESULT? & PATIENT EXPLANATION
        st.markdown("""<div style="font-size: 1.2rem; font-weight: 800; color: #F8FAFC; margin-bottom: 0.5rem;">
WHY THIS RESULT?
</div>""", unsafe_allow_html=True)
        
        st.markdown(f"""<div class="glass-card" style="border-left: 5px solid #38bdf8; padding: 1.5rem; margin-bottom: 1.75rem;">
<div style="font-size: 0.92rem; font-weight: 800; color: #38bdf8; text-transform: uppercase; margin-bottom: 0.4rem;">
Patient-Friendly Explanation — {pred_full} ({pred_code})
</div>
<div style="font-size: 0.92rem; color: #CBD5E1; line-height: 1.7;">
{simple_explanation}
</div>
</div>""", unsafe_allow_html=True)

        # 6. WHAT YOU CAN DO NEXT & DERMATOLOGIST GUIDANCE
        st.markdown("""<div style="font-size: 1.2rem; font-weight: 800; color: #F8FAFC; margin-bottom: 0.5rem;">
WHAT YOU CAN DO NEXT
</div>""", unsafe_allow_html=True)
        
        steps_html = "".join([f"<li style='margin-bottom: 0.5rem;'>{step}</li>" for step in next_steps])
        st.markdown(f"""<div class="glass-card" style="border-left: 5px solid #34d399; padding: 1.5rem; margin-bottom: 1.75rem;">
<div style="font-size: 0.92rem; font-weight: 800; color: #34d399; margin-bottom: 0.65rem;">General Safe Guidance</div>
<ul style="font-size: 0.9rem; color: #CBD5E1; line-height: 1.65; margin-left: -0.5rem;">
{steps_html}
</ul>
</div>""", unsafe_allow_html=True)

        render_disclaimer()

    except Exception as e:
        st.error(f"Error rendering explainability: {e}")
        render_disclaimer()

if __name__ == "__main__":
    render_page()
