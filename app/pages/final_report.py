"""
Page 8: Medical Analysis Report Module — Phase 43 Spatial UI Redesign.
DERMA-FED AI — SPATIAL SKIN INTELLIGENCE
Digital Medical Report Canvas Composition & PDF Download Action.
"""

import io
import base64
import datetime
import pandas as pd
import streamlit as st
from PIL import Image

from utils.constants import CLASS_NAMES, FULL_CLASS_NAMES
from utils.pdf_generator import generate_analysis_report_pdf, generate_prototype_distance_chart
from app.components.spatial_shell import render_spatial_app_shell

def render_empty_state():
    """Renders clean empty state when no image has been analyzed yet in current session."""
    st.markdown("""
    <div class="glass-card" style="text-align: center; padding: 3.5rem 1.5rem; border: 1px dashed rgba(56, 189, 248, 0.35); margin-top: 1rem;">
        <div style="font-size: 3.8rem; margin-bottom: 0.75rem; filter: drop-shadow(0 0 14px rgba(56, 189, 248, 0.4));">📋</div>
        <h2 style="font-size: 1.75rem; font-weight: 800; color: #F8FAFC; margin-bottom: 0.5rem;">
            No Image Has Been Analyzed Yet
        </h2>
        <p style="font-size: 1.02rem; color: #CBD5E1; max-width: 550px; margin: 0 auto 1.75rem auto; line-height: 1.65;">
            Please upload and analyze a skin lesion image in the <strong>Analyze Skin Image</strong> workspace first to generate a digital medical report and PDF download.
        </p>
    </div>
    """, unsafe_allow_html=True)
    
    col_l, col_btn, col_r = st.columns([1, 1.5, 1])
    with col_btn:
        if st.button("GO TO ANALYZE SKIN IMAGE →", key="btn_empty_goto_prediction", use_container_width=True):
            st.session_state['current_page'] = "05_prediction"
            st.rerun()

def render_page():
    # Enforce Universal Spatial Shell and Floating Navigation Dock
    current_page = render_spatial_app_shell("08_final_report")
    if current_page != "08_final_report":
        if current_page == "landing":
            from app.pages import home
            home.render_page()
            return
        elif current_page == "05_prediction":
            from app.pages import prediction
            prediction.render_page()
            return
        elif current_page == "06_explainability":
            from app.pages import explainability
            explainability.render_page()
            return

    # Header Section
    st.markdown("""<div style="font-size: 0.76rem; font-weight: 800; color: #38bdf8; letter-spacing: 0.16em; text-transform: uppercase; margin-bottom: 0.35rem;">
PER-IMAGE MEDICAL REPORT
</div>
<div style="margin-bottom: 1.75rem;">
<h1 style="font-size: 2.3rem; font-weight: 800; color: #F8FAFC; margin-bottom: 0.35rem;">SKIN LESION AI-ASSISTED ANALYSIS REPORT</h1>
<p style="font-size: 1.05rem; color: #94A3B8; margin-bottom: 0;">Digital medical report summary generated for the current image analysis session.</p>
</div>""", unsafe_allow_html=True)

    # Check for session state active analysis inputs
    active_image_bytes = st.session_state.get('active_image_bytes', None)
    pred_idx = st.session_state.get('analysis_pred_idx', None)
    distances = st.session_state.get('analysis_distances', None)
    sorted_idxs = st.session_state.get('analysis_sorted_idxs', None)
    gradcam_res = st.session_state.get('analysis_gradcam', None)
    if 'analysis_timestamp' not in st.session_state:
        st.session_state['analysis_timestamp'] = datetime.datetime.now().strftime("%Y-%m-%d %H:%M:%S")
    timestamp = st.session_state['analysis_timestamp']
    img_name = st.session_state.get('active_image_name', 'Uploaded Dermoscopic Image')

    if active_image_bytes is None or pred_idx is None or distances is None:
        render_empty_state()
        return

    pred_code = CLASS_NAMES[pred_idx]
    pred_full = FULL_CLASS_NAMES.get(pred_code, pred_code)
    pred_dist = distances[pred_idx]

    # Stable cache key based on active image byte hash, predicted class, and analysis timestamp
    cache_key = (hash(active_image_bytes), pred_code, str(timestamp))
    if st.session_state.get('pdf_cache_key') != cache_key or 'cached_pdf_bytes' not in st.session_state or st.session_state.get('cached_pdf_bytes') is None:
        try:
            st.session_state['cached_pdf_bytes'] = generate_analysis_report_pdf(
                active_image_bytes=active_image_bytes,
                img_name=img_name,
                pred_code=pred_code,
                pred_full=pred_full,
                pred_dist=pred_dist,
                distances=distances,
                gradcam_res=gradcam_res,
                timestamp=timestamp
            )
            st.session_state['pdf_cache_key'] = cache_key
        except Exception as e:
            st.session_state['cached_pdf_bytes'] = None
            st.warning(f"Note on PDF generator: {e}")

    pdf_bytes = st.session_state.get('cached_pdf_bytes', None)

    # Top Action Bar with Download Button
    col_hdr_info, col_hdr_btn = st.columns([1.3, 0.9])
    with col_hdr_info:
        st.markdown(f"""
        <div style="background: rgba(11, 19, 38, 0.85); border: 1px solid rgba(56, 189, 248, 0.35); border-radius: 16px; padding: 0.95rem 1.25rem; margin-bottom: 1.75rem;">
            <div style="font-size: 0.78rem; font-weight: 800; color: #38bdf8; letter-spacing: 0.12em; text-transform: uppercase;">
                DERMA-FED AI MEDICAL REPORT CANVAS
            </div>
            <div style="font-size: 0.95rem; font-weight: 700; color: #F8FAFC; margin-top: 0.2rem;">
                Status: <span style="color: #34D399;">COMPLETED</span> &nbsp;•&nbsp; Timestamp: <span style="color: #CBD5E1;">{timestamp}</span>
            </div>
        </div>
        """, unsafe_allow_html=True)
    with col_hdr_btn:
        if pdf_bytes:
            b64_pdf = base64.b64encode(pdf_bytes).decode("utf-8")
            st.markdown(f"""
            <a href="data:application/pdf;base64,{b64_pdf}" download="derma_fed_analysis_report.pdf" target="_blank" style="display: inline-flex; align-items: center; justify-content: center; width: 100%; min-height: 50px; padding: 0.75rem 1.5rem; background: linear-gradient(135deg, rgba(2, 132, 199, 0.95) 0%, rgba(56, 189, 248, 0.75) 100%); border: 1px solid rgba(56, 189, 248, 0.85); border-radius: 14px; color: #FFFFFF !important; font-weight: 800; font-size: 0.95rem; text-decoration: none !important; box-shadow: 0 8px 24px rgba(0, 0, 0, 0.5), inset 0 1px 0 rgba(255, 255, 255, 0.2); cursor: pointer; transition: all 0.25s ease;">
                ⬇ DOWNLOAD REPORT (PDF)
            </a>
            """, unsafe_allow_html=True)

    # DIGITAL MEDICAL REPORT SHEET CANVAS
    st.markdown('<div class="medical-report-sheet">', unsafe_allow_html=True)

    # SECTION 1 & 2: UPLOADED IMAGE & AI RESULT
    col_s1, col_s2 = st.columns([1, 1.2])
    
    with col_s1:
        image = Image.open(io.BytesIO(active_image_bytes)).convert("RGB")
        st.markdown("""<div style="font-size: 0.95rem; font-weight: 800; color: #F8FAFC; margin-bottom: 0.45rem;">SECTION 1 — Uploaded Dermoscopic Image</div>""", unsafe_allow_html=True)
        st.markdown('<div class="glass-card" style="padding: 1rem; border: 1px solid rgba(56, 189, 248, 0.35);">', unsafe_allow_html=True)
        st.image(image, width="stretch")
        st.markdown(f"""
        <div style="font-size: 0.85rem; color: #CBD5E1; margin-top: 0.75rem; line-height: 1.55;">
            <div><strong>Filename:</strong> <span style="color: #F8FAFC;">{img_name}</span></div>
            <div><strong>Dimensions:</strong> <span style="color: #F8FAFC;">{image.width} × {image.height} px</span></div>
            <div><strong>Label:</strong> <span style="color: #38bdf8;">Uploaded Dermoscopic Image</span></div>
        </div>
        """, unsafe_allow_html=True)
        st.markdown('</div>', unsafe_allow_html=True)

    with col_s2:
        st.markdown("""<div style="font-size: 0.95rem; font-weight: 800; color: #F8FAFC; margin-bottom: 0.45rem;">SECTION 2 — AI Analysis Result</div>""", unsafe_allow_html=True)
        st.markdown(f"""
        <div class="glass-card" style="padding: 1.4rem; border-left: 5px solid #38bdf8; height: 100%;">
            <div style="font-size: 0.78rem; font-weight: 800; color: #38bdf8; text-transform: uppercase; letter-spacing: 0.12em; margin-bottom: 0.35rem;">
                PREDICTED LESION CLASS
            </div>
            <div style="font-size: 1.85rem; font-weight: 800; color: #F8FAFC; margin-bottom: 0.25rem;">
                Predicted Lesion:<br/><span style="color: #38bdf8;">{pred_full} ({pred_code})</span>
            </div>
            <div style="font-size: 1.2rem; font-weight: 800; color: #34D399; margin-bottom: 0.85rem;">
                Nearest Prototype Distance: {pred_dist:.8f}
            </div>
            <div style="background: rgba(11, 19, 38, 0.65); border: 1px solid rgba(148, 163, 184, 0.2); border-radius: 12px; padding: 0.95rem; font-size: 0.88rem; color: #CBD5E1; line-height: 1.65;">
                • <strong>Classification Method:</strong> Non-Parametric Federated Nearest-Centroid<br/>
                • <strong>Feature Representation:</strong> 320-D MobileViT Penultimate Embedding<br/>
                • <strong>Prototype Source:</strong> 7-Class Global Prototype Centroid Representation
            </div>
        </div>
        """, unsafe_allow_html=True)

    st.markdown("<br/>", unsafe_allow_html=True)

    # SECTION 3: PROTOTYPE DISTANCE ANALYSIS & GRAPH
    st.markdown("""<div style="font-size: 1.05rem; font-weight: 800; color: #F8FAFC; margin-bottom: 0.5rem;">SECTION 3 — Prototype Distance Analysis & Graph</div>""", unsafe_allow_html=True)
    
    col_tbl, col_chart = st.columns([1, 1.25])
    with col_tbl:
        st.markdown('<div class="glass-card" style="padding: 1rem; height: 100%;">', unsafe_allow_html=True)
        st.markdown("""<div style="font-size: 0.9rem; font-weight: 800; color: #38bdf8; margin-bottom: 0.6rem;">Class Prototype Distances</div>""", unsafe_allow_html=True)
        
        table_rows = []
        for i in range(7):
            code = CLASS_NAMES[i]
            full_name = FULL_CLASS_NAMES.get(code, code)
            dist_val = distances[i]
            is_pred = (i == pred_idx)
            table_rows.append({
                "Class": f"{'★ ' if is_pred else ''}{code}",
                "Lesion Category": full_name,
                "Euclidean Distance": f"{dist_val:.8f}"
            })
        df_dist = pd.DataFrame(table_rows)
        st.dataframe(df_dist, use_container_width=True, hide_index=True)
        st.markdown('</div>', unsafe_allow_html=True)

    with col_chart:
        st.markdown('<div class="glass-card" style="padding: 1rem; height: 100%; text-align: center;">', unsafe_allow_html=True)
        chart_buf = generate_prototype_distance_chart(distances, pred_idx)
        st.image(chart_buf, width="stretch")
        st.markdown('</div>', unsafe_allow_html=True)

    st.markdown("<br/>", unsafe_allow_html=True)

    # SECTION 4: AI ATTENTION GRAD-CAM VISUAL ATTRIBUTION
    st.markdown("""<div style="font-size: 1.05rem; font-weight: 800; color: #F8FAFC; margin-bottom: 0.5rem;">SECTION 4 — AI Explanation & Grad-CAM Visual Attribution</div>""", unsafe_allow_html=True)
    
    if gradcam_res and "orig_pil" in gradcam_res:
        col_g1, col_g2, col_g3 = st.columns(3)
        with col_g1:
            st.markdown("""<div class="glass-card" style="text-align: center; padding: 0.6rem; margin-bottom: 0.5rem; border: 1px solid rgba(148, 163, 184, 0.25);">
<div style="font-weight: 800; color: #F8FAFC; font-size: 0.85rem; letter-spacing: 0.05em; text-transform: uppercase;">ORIGINAL</div>
</div>""", unsafe_allow_html=True)
            st.image(gradcam_res["orig_pil"], width="stretch")
        with col_g2:
            st.markdown("""<div class="glass-card" style="text-align: center; padding: 0.6rem; margin-bottom: 0.5rem; border: 1px solid rgba(56, 189, 248, 0.4);">
<div style="font-weight: 800; color: #38bdf8; font-size: 0.85rem; letter-spacing: 0.05em; text-transform: uppercase;">AI HEATMAP</div>
</div>""", unsafe_allow_html=True)
            st.image(gradcam_res["heatmap_pil"], width="stretch")
        with col_g3:
            st.markdown("""<div class="glass-card" style="text-align: center; padding: 0.6rem; margin-bottom: 0.5rem; border: 1px solid rgba(52, 211, 153, 0.4);">
<div style="font-weight: 800; color: #34D399; font-size: 0.85rem; letter-spacing: 0.05em; text-transform: uppercase;">EXPLANATION OVERLAY</div>
</div>""", unsafe_allow_html=True)
            st.image(gradcam_res["overlay_pil"], width="stretch")

    st.markdown("<br/>", unsafe_allow_html=True)

    # SECTION 5 & 6: MODEL SPECIFICATIONS & AUTOMATED SAFE INTERPRETATION
    col_spec, col_interp = st.columns([1, 1.2])
    
    with col_spec:
        st.markdown("""<div style="font-size: 0.95rem; font-weight: 800; color: #F8FAFC; margin-bottom: 0.45rem;">SECTION 5 — Model Specifications</div>""", unsafe_allow_html=True)
        st.markdown("""
        <div class="glass-card" style="padding: 1.25rem; font-size: 0.88rem; color: #CBD5E1; line-height: 1.65; height: 100%;">
            • <strong>Architecture:</strong> MobileViT Vision Transformer<br/>
            • <strong>Feature Representation:</strong> 320-D Penultimate Embedding<br/>
            • <strong>Decision Mechanism:</strong> Non-Parametric Nearest-Centroid<br/>
            • <strong>Prototype Source:</strong> Global Federated Centroids [7, 320]<br/>
            • <strong>XAI Target Layer:</strong> MobileViT.conv_1x1
        </div>
        """, unsafe_allow_html=True)

    with col_interp:
        st.markdown("""<div style="font-size: 0.95rem; font-weight: 800; color: #F8FAFC; margin-bottom: 0.45rem;">SECTION 6 — Automated Safe Interpretation</div>""", unsafe_allow_html=True)
        st.markdown(f"""
        <div class="glass-card" style="padding: 1.25rem; border-left: 4px solid #38bdf8; height: 100%;">
            <div style="font-size: 0.88rem; color: #CBD5E1; line-height: 1.65;">
                Analysis indicates that the uploaded image was assigned to the <strong>{pred_full} ({pred_code})</strong> prototype based on a nearest-centroid Euclidean distance of <strong>{pred_dist:.8f}</strong> in the 320-dimensional MobileViT feature space.
                <br/><br/>
                Grad-CAM highlights image regions that contributed to the feature representation used during analysis.
            </div>
        </div>
        """, unsafe_allow_html=True)

    st.markdown("<br/>", unsafe_allow_html=True)

    # SECTION 7: SIMPLE EXPLANATION & SAFE GUIDANCE
    from utils.patient_explanations import PATIENT_EXPLANATIONS, NEXT_STEPS_GUIDANCE
    simple_exp = PATIENT_EXPLANATIONS.get(pred_code, PATIENT_EXPLANATIONS["NV"])
    next_steps = NEXT_STEPS_GUIDANCE.get(pred_code, NEXT_STEPS_GUIDANCE["NV"])
    is_concerning = pred_code in ["MEL", "BCC", "AKIEC"]

    col_exp1, col_exp2 = st.columns([1, 1])
    with col_exp1:
        st.markdown("""<div style="font-size: 0.95rem; font-weight: 800; color: #F8FAFC; margin-bottom: 0.45rem;">SECTION 7 — Simple Explanation</div>""", unsafe_allow_html=True)
        st.markdown(f"""
        <div class="glass-card" style="padding: 1.25rem; border-left: 4px solid #a78bfa; height: 100%;">
            <div style="font-size: 0.82rem; font-weight: 800; color: #c084fc; text-transform: uppercase; margin-bottom: 0.35rem;">What does this result mean?</div>
            <div style="font-size: 0.88rem; color: #CBD5E1; line-height: 1.65;">
                {simple_exp}
            </div>
        </div>
        """, unsafe_allow_html=True)

    with col_exp2:
        st.markdown("""<div style="font-size: 0.95rem; font-weight: 800; color: #F8FAFC; margin-bottom: 0.45rem;">SECTION 8 — What You Can Do Next</div>""", unsafe_allow_html=True)
        steps_list = "".join([f"<li style='margin-bottom: 0.35rem;'>{s}</li>" for s in next_steps])
        st.markdown(f"""
        <div class="glass-card" style="padding: 1.25rem; border-left: 4px solid {'#f472b6' if is_concerning else '#38bdf8'}; height: 100%;">
            <div style="font-size: 0.82rem; font-weight: 800; color: {'#f472b6' if is_concerning else '#38bdf8'}; text-transform: uppercase; margin-bottom: 0.35rem;">General Safe Guidance</div>
            <ul style="font-size: 0.85rem; color: #CBD5E1; line-height: 1.55; margin-left: -0.5rem;">
                {steps_list}
            </ul>
        </div>
        """, unsafe_allow_html=True)

    st.markdown("<br/>", unsafe_allow_html=True)

    # SECTION 9: MEDICAL SAFETY DISCLAIMER
    st.markdown("""
    <div style="background: rgba(244, 63, 94, 0.08); border: 1px solid rgba(244, 63, 94, 0.35); border-radius: 14px; padding: 1.25rem; margin-bottom: 1rem; text-align: center;">
        <div style="font-size: 0.82rem; font-weight: 800; color: #FCA5A5; text-transform: uppercase; letter-spacing: 0.08em; margin-bottom: 0.3rem;">
            SECTION 9 — AI RESEARCH RESULT DISCLAIMER
        </div>
        <div style="font-size: 0.88rem; color: #CBD5E1; line-height: 1.6;">
            This system is an academic research prototype. The predicted lesion class and Grad-CAM visualization are model outputs and are not a clinically validated diagnosis. Relative Prototype Similarity is not a medical probability, confidence score, or malignancy risk estimate. Please consult a qualified dermatologist or healthcare professional for medical evaluation.
        </div>
    </div>
    """, unsafe_allow_html=True)

    st.markdown('</div>', unsafe_allow_html=True)

if __name__ == "__main__":
    render_page()
