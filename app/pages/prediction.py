"""
Page 5: Skin Lesion Prediction & Analyze Workspace Module — Phase 43 Spatial UI Redesign.
DERMA-FED AI — SPATIAL SKIN INTELLIGENCE
Dermoscopic Medical Scanner Viewport (~65%), AI Scan Panel (~35%),
Non-Parametric Prototype Inference & Spatial Action Buttons.
"""

import io
import torch
import numpy as np
import pandas as pd
from PIL import Image
import streamlit as st

from utils.constants import CLASS_NAMES, FULL_CLASS_NAMES
from utils.preprocessing import preprocess_uploaded_image
from utils.explainability import (
    predict_with_federated_prototypes,
    generate_gradcam
)
from app.model_loader import load_final_model, load_federated_prototypes
from app.components.spatial_shell import render_spatial_app_shell

def render_disclaimer():
    """Renders standardized Phase 43 Medical Research Disclaimer"""
    st.markdown("""<div class="glass-card" style="border-left: 4px solid #f59e0b; padding: 1.25rem; margin-top: 2rem; background: rgba(245, 158, 11, 0.08);">
<div style="font-size: 0.82rem; font-weight: 800; color: #fbbf24; text-transform: uppercase; letter-spacing: 0.08em; margin-bottom: 0.3rem;">
⚠️ Medical Safety & Research Disclaimer
</div>
<div style="font-size: 0.88rem; color: #CBD5E1; line-height: 1.6;">
This platform is a research prototype. Predictions and Grad-CAM visualizations are strictly for academic demonstration, do not constitute a medical diagnosis or proof of malignancy/benignity, and do not provide clinically validated lesion localization.
</div>
</div>""", unsafe_allow_html=True)

def render_federated_information():
    """Renders Spatial Federated Learning Architecture Information Section"""
    st.markdown("""<div class="glass-card" style="border-left: 4px solid #818cf8; padding: 1.5rem; margin-top: 2rem;">
<div style="font-size: 0.78rem; font-weight: 800; color: #818cf8; letter-spacing: 0.14em; text-transform: uppercase; margin-bottom: 0.35rem;">
PRIVACY-CONSCIOUS FEDERATED INFERENCE
</div>
<div style="font-size: 1.35rem; font-weight: 800; color: #F8FAFC; margin-bottom: 0.5rem;">
Distributed Prototype Aggregation Architecture
</div>
<div style="font-size: 0.9rem; color: #CBD5E1; line-height: 1.65; margin-bottom: 1.25rem;">
This system executes non-parametric nearest-centroid inference using global class prototypes aggregated across 4 simulated hospital client nodes (Hospitals A, B, C, D).
</div>
<div style="display: grid; grid-template-columns: repeat(auto-fit, minmax(200px, 1fr)); gap: 1rem; margin-bottom: 1.2rem;">
<div style="background: rgba(11, 19, 38, 0.6); border: 1px solid rgba(129, 140, 248, 0.25); border-radius: 14px; padding: 1rem; text-align: center;">
<div style="font-size: 1.3rem; margin-bottom: 0.2rem;">🏥</div>
<div style="font-size: 0.85rem; font-weight: 700; color: #F8FAFC;">4 Hospital Clients</div>
<div style="font-size: 0.76rem; color: #94A3B8;">Non-IID HAM10000 Splits</div>
</div>
<div style="background: rgba(11, 19, 38, 0.6); border: 1px solid rgba(129, 140, 248, 0.25); border-radius: 14px; padding: 1rem; text-align: center;">
<div style="font-size: 1.3rem; margin-bottom: 0.2rem;">📊</div>
<div style="font-size: 0.85rem; font-weight: 700; color: #F8FAFC;">Local Prototypes</div>
<div style="font-size: 0.76rem; color: #94A3B8;">320-D Centroid Means</div>
</div>
<div style="background: rgba(11, 19, 38, 0.6); border: 1px solid rgba(129, 140, 248, 0.25); border-radius: 14px; padding: 1rem; text-align: center;">
<div style="font-size: 1.3rem; margin-bottom: 0.2rem;">⚖️</div>
<div style="font-size: 0.85rem; font-weight: 700; color: #F8FAFC;">Weighted Aggregation</div>
<div style="font-size: 0.76rem; color: #94A3B8;">Sample-Count Weighted</div>
</div>
<div style="background: rgba(11, 19, 38, 0.6); border: 1px solid rgba(129, 140, 248, 0.25); border-radius: 14px; padding: 1rem; text-align: center;">
<div style="font-size: 1.3rem; margin-bottom: 0.2rem;">🛡️</div>
<div style="font-size: 0.85rem; font-weight: 700; color: #F8FAFC;">Global Prototypes</div>
<div style="font-size: 0.76rem; color: #94A3B8;">Nearest-Centroid Matrix</div>
</div>
</div>
<div style="font-size: 0.85rem; color: #34D399; font-weight: 600; background: rgba(52, 211, 153, 0.08); border: 1px solid rgba(52, 211, 153, 0.28); padding: 0.65rem 1.1rem; border-radius: 12px;">
🔒 <strong>Privacy Statement:</strong> Local hospitals contribute aggregate prototype statistics rather than sharing raw patient images.
</div>
</div>""", unsafe_allow_html=True)

def render_page():
    # Enforce Universal Spatial Shell and Floating Navigation Dock
    current_page = render_spatial_app_shell("05_prediction")
    if current_page != "05_prediction":
        if current_page == "landing":
            from app.pages import home
            home.render_page()
            return
        elif current_page == "06_explainability":
            from app.pages import explainability
            explainability.render_page()
            return
        elif current_page == "08_final_report":
            from app.pages import final_report
            final_report.render_page()
            return

    # Header Section
    st.markdown("""<div style="font-size: 0.76rem; font-weight: 800; color: #38bdf8; letter-spacing: 0.16em; text-transform: uppercase; margin-bottom: 0.35rem;">
ANALYZE SKIN IMAGE
</div>
<div style="margin-bottom: 1.75rem;">
<h1 style="font-size: 2.3rem; font-weight: 800; color: #F8FAFC; margin-bottom: 0.35rem;">ANALYZE SKIN IMAGE</h1>
<p style="font-size: 1.05rem; color: #94A3B8; margin-bottom: 0;">AI-assisted dermatological image analysis and non-parametric prototype distance matching.</p>
</div>""", unsafe_allow_html=True)

    # Load locked Phase 35 model and global federated prototypes
    try:
        model, model_msg = load_final_model()
        prototypes_tensor, proto_msg = load_federated_prototypes()
    except Exception as e:
        st.error(f"Error initializing inference engine: {e}")
        return

    active_image_bytes = st.session_state.get('active_image_bytes', None)
    
    # MAIN MEDICAL WORKSPACE (~65% SCANNER LEFT, ~35% PANEL RIGHT)
    col_scanner, col_panel = st.columns([1.85, 1.0])

    with col_scanner:
        st.markdown("""<div style="font-size: 0.95rem; font-weight: 800; color: #F8FAFC; margin-bottom: 0.6rem; display: flex; justify-content: space-between; align-items: center;">
<span>🔬 DERMOSCOPIC IMAGE SCANNER VIEWPORT</span>
<span style="color: #38BDF8; font-size: 0.76rem; font-weight: 800; background: rgba(56,189,248,0.12); border: 1px solid rgba(56,189,248,0.35); padding: 0.2rem 0.65rem; border-radius: 14px;">● SPATIAL RETICLE SCANNER</span>
</div>""", unsafe_allow_html=True)

        if active_image_bytes is None:
            st.markdown("""<div class="spatial-viewport-container" style="padding: 2.5rem 1.75rem; text-align: center; margin-bottom: 1rem;">
<div class="viewport-reticle reticle-tl"></div>
<div class="viewport-reticle reticle-tr"></div>
<div class="viewport-reticle reticle-bl"></div>
<div class="viewport-reticle reticle-br"></div>
<div class="viewport-scan-hud"></div>

<div style="display: inline-block; background: rgba(56, 189, 248, 0.12); border: 1px solid rgba(56, 189, 248, 0.4); color: #38bdf8; font-size: 0.76rem; font-weight: 800; letter-spacing: 0.14em; text-transform: uppercase; padding: 0.35rem 1.1rem; border-radius: 20px; margin-bottom: 1.25rem;">
● DIGITAL DERMATOLOGY SCANNER
</div>
<div style="font-size: 3.5rem; margin-bottom: 0.5rem; filter: drop-shadow(0 0 16px rgba(56, 189, 248, 0.6));">📷</div>
<div style="font-size: 1.5rem; font-weight: 800; color: #F8FAFC; margin-bottom: 0.35rem;">DROP DERMOSCOPIC IMAGE HERE</div>
<div style="font-size: 0.95rem; color: #CBD5E1; margin-bottom: 1rem;">Select or drag and drop a skin lesion image for instant AI analysis.</div>
<div style="display: inline-block; background: rgba(255,255,255,0.06); border: 1px solid rgba(148, 163, 184, 0.25); color: #94A3B8; font-size: 0.78rem; font-weight: 700; padding: 0.3rem 0.95rem; border-radius: 20px;">
PNG • JPG • JPEG
</div>
</div>""", unsafe_allow_html=True)

            uploaded_file = st.file_uploader(
                "Choose Dermoscopic File",
                type=["jpg", "jpeg", "png"],
                key="prediction_file_uploader",
                label_visibility="collapsed"
            )

            if uploaded_file is not None:
                try:
                    file_bytes = uploaded_file.getvalue()
                    st.session_state['active_image_bytes'] = file_bytes
                    st.session_state['active_image_name'] = uploaded_file.name
                    st.session_state['trigger_analysis'] = True
                    st.rerun()
                except Exception as e:
                    st.error(f"Error processing uploaded image: {e}")

            st.markdown('<div style="text-align: center; margin: 1rem 0; font-size: 0.82rem; font-weight: 800; color: #94A3B8;">— OR SELECT DEMO SAMPLE IMAGE —</div>', unsafe_allow_html=True)
            col_s1, col_s2 = st.columns(2)
            with col_s1:
                if st.button("📷 Load Demo Image #1 (bg_home.jpg)", key="btn_load_sample_1", use_container_width=True):
                    try:
                        with open("assets/bg_home.jpg", "rb") as f:
                            s_bytes = f.read()
                        st.session_state['active_image_bytes'] = s_bytes
                        st.session_state['active_image_name'] = "bg_home.jpg"
                        st.session_state['trigger_analysis'] = True
                        st.rerun()
                    except Exception as ex:
                        st.error(f"Failed to load sample image: {ex}")
            with col_s2:
                if st.button("📷 Load Demo Image #2 (bg_explainability.jpg)", key="btn_load_sample_2", use_container_width=True):
                    try:
                        with open("assets/bg_explainability.jpg", "rb") as f:
                            s_bytes = f.read()
                        st.session_state['active_image_bytes'] = s_bytes
                        st.session_state['active_image_name'] = "bg_explainability.jpg"
                        st.session_state['trigger_analysis'] = True
                        st.rerun()
                    except Exception as ex:
                        st.error(f"Failed to load sample image: {ex}")

        else:
            image = Image.open(io.BytesIO(active_image_bytes)).convert("RGB")
            img_name = st.session_state.get('active_image_name', 'Dermoscopic Image')

            st.markdown("""<div class="spatial-viewport-container" style="position: relative; margin-bottom: 1rem;">
<div class="viewport-reticle reticle-tl"></div>
<div class="viewport-reticle reticle-tr"></div>
<div class="viewport-reticle reticle-bl"></div>
<div class="viewport-reticle reticle-br"></div>
<div class="viewport-scan-hud"></div>""", unsafe_allow_html=True)
            st.image(image, width="stretch")
            st.markdown(f"""<div style="margin-top: 0.85rem; font-size: 0.85rem; color: #CBD5E1;">
<strong>File:</strong> <span style="color: #F8FAFC;">{img_name}</span> &nbsp;•&nbsp; 
<strong>Dimensions:</strong> <span style="color: #F8FAFC;">{image.width} × {image.height} px</span>
</div>
</div>""", unsafe_allow_html=True)

            col_change, col_reset = st.columns(2)
            with col_change:
                if st.button("Change Image", key="btn_change_image_action", use_container_width=True):
                    st.session_state.pop('active_image_bytes', None)
                    st.session_state.pop('active_image_name', None)
                    st.session_state.pop('trigger_analysis', None)
                    st.session_state.pop('analysis_pred_idx', None)
                    st.session_state.pop('analysis_distances', None)
                    st.session_state.pop('analysis_sorted_idxs', None)
                    st.session_state.pop('analysis_gradcam', None)
                    st.session_state.pop('analysis_timestamp', None)
                    st.session_state.pop('pdf_cache_key', None)
                    st.session_state.pop('cached_pdf_bytes', None)
                    st.rerun()
            with col_reset:
                if st.button("Clear / Reset", key="btn_reset_image_action", use_container_width=True):
                    st.session_state.pop('active_image_bytes', None)
                    st.session_state.pop('active_image_name', None)
                    st.session_state.pop('trigger_analysis', None)
                    st.session_state.pop('analysis_pred_idx', None)
                    st.session_state.pop('analysis_distances', None)
                    st.session_state.pop('analysis_sorted_idxs', None)
                    st.session_state.pop('analysis_gradcam', None)
                    st.session_state.pop('analysis_timestamp', None)
                    st.session_state.pop('pdf_cache_key', None)
                    st.session_state.pop('cached_pdf_bytes', None)
                    st.rerun()

    with col_panel:
        st.markdown("""<div style="font-size: 0.95rem; font-weight: 800; color: #F8FAFC; margin-bottom: 0.6rem;">⚡ AI SCAN PANEL</div>""", unsafe_allow_html=True)

        if active_image_bytes is None:
            st.markdown("""<div class="glass-card" style="padding: 1.5rem; text-align: center; height: 100%; border-left: 4px solid #38BDF8;">
<div style="font-size: 0.78rem; font-weight: 800; color: #38BDF8; letter-spacing: 0.12em; text-transform: uppercase; margin-bottom: 0.5rem;">
SYSTEM STATUS
</div>
<div style="font-size: 1.4rem; font-weight: 800; color: #F8FAFC; margin-bottom: 0.5rem;">
READY TO ANALYZE
</div>
<div style="font-size: 0.88rem; color: #CBD5E1; line-height: 1.6; margin-bottom: 1.5rem;">
Upload or select a dermoscopic lesion image in the viewport scanner to trigger 320-D feature embedding extraction and prototype distance prediction.
</div>
<div style="background: rgba(11, 19, 38, 0.6); border: 1px solid rgba(148, 163, 184, 0.2); border-radius: 12px; padding: 1rem; font-size: 0.82rem; color: #94A3B8; text-align: left;">
• Model: MobileViT Penultimate<br/>
• Prototype Matrix: [7, 320]<br/>
• Distance Metric: L2 Euclidean
</div>
</div>""", unsafe_allow_html=True)

        else:
            with st.spinner("Extracting 320-D feature vector & computing Euclidean prototype distances..."):
                image = Image.open(io.BytesIO(active_image_bytes)).convert("RGB")
                input_tensor, _ = preprocess_uploaded_image(image)
                
                pred_idx, distances, sorted_idxs = predict_with_federated_prototypes(
                    model, input_tensor, prototypes_tensor
                )
                
                gradcam_res = generate_gradcam(
                    model, input_tensor, prototypes_tensor, pred_class_idx=pred_idx
                )

                import datetime
                st.session_state['analysis_pred_idx'] = pred_idx
                st.session_state['analysis_distances'] = distances
                st.session_state['analysis_sorted_idxs'] = sorted_idxs
                st.session_state['analysis_gradcam'] = gradcam_res
                if 'analysis_timestamp' not in st.session_state:
                    st.session_state['analysis_timestamp'] = datetime.datetime.now().strftime("%Y-%m-%d %H:%M:%S")

                pred_code = CLASS_NAMES[pred_idx]
                pred_full = FULL_CLASS_NAMES.get(pred_code, pred_code)
                pred_dist = distances[pred_idx]

            st.markdown(f"""<div class="glass-card" style="padding: 1.5rem; border-left: 4px solid #34D399; margin-bottom: 1.25rem;">
<div style="display: flex; align-items: center; justify-content: space-between; margin-bottom: 0.5rem;">
<span style="color: #34D399; font-size: 0.78rem; font-weight: 800; background: rgba(52,211,153,0.12); border: 1px solid rgba(52,211,153,0.35); padding: 0.25rem 0.75rem; border-radius: 20px;">✓ ANALYSIS COMPLETE</span>
</div>

<div style="font-size: 0.78rem; font-weight: 800; color: #94A3B8; text-transform: uppercase; margin-top: 0.75rem;">Predicted Lesion</div>
<div style="font-size: 1.6rem; font-weight: 800; color: #F8FAFC; margin: 0.2rem 0;">
<span style="color: #38bdf8;">{pred_full} ({pred_code})</span>
</div>

<div style="font-size: 0.78rem; font-weight: 800; color: #94A3B8; text-transform: uppercase; margin-top: 0.75rem;">Nearest Prototype Distance</div>
<div style="font-size: 1.25rem; font-weight: 800; color: #34D399; margin-bottom: 0.5rem;">
d = {pred_dist:.8f}
</div>
<div style="font-size: 0.8rem; color: #CBD5E1; line-height: 1.5;">
Euclidean distance ||z(x) - p_k||_2 in 320-D feature space to global centroid.
</div>
</div>""", unsafe_allow_html=True)

            st.markdown("""<div style="font-size: 0.9rem; font-weight: 800; color: #F8FAFC; margin-bottom: 0.5rem;">📊 Prototype Distance Ranking</div>""", unsafe_allow_html=True)
            for rank, idx in enumerate(sorted_idxs[:4], 1):
                code = CLASS_NAMES[idx]
                dist_val = distances[idx]
                st.markdown(f"""<div class="spatial-ranking-pill {'top-match' if rank==1 else ''}">
<div>
<span style="font-weight: 800; color: #38bdf8; margin-right: 0.35rem;">#{rank}</span>
<span style="font-weight: 700; color: #F8FAFC;">{FULL_CLASS_NAMES.get(code, code)}</span>
<span style="font-size: 0.76rem; color: #94A3B8;"> ({code})</span>
</div>
<div style="font-weight: 800; color: {'#34D399' if rank==1 else '#CBD5E1'}; font-size: 0.86rem;">
d = {dist_val:.8f}
</div>
</div>""", unsafe_allow_html=True)

    if active_image_bytes is not None:
        st.markdown("<br/>", unsafe_allow_html=True)
        if st.button("EXPLORE EXPLAINABILITY AI STUDIO →", key="btn_goto_explainability_action", use_container_width=True):
            st.session_state['current_page'] = "06_explainability"
            st.rerun()

    render_federated_information()
    render_disclaimer()

if __name__ == "__main__":
    render_page()
