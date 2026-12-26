"""
Page 1: Home Landing Experience Module — Phase 43 Spatial UI Transformation.
DERMA-FED AI — SPATIAL SKIN INTELLIGENCE
Hero Section, 2.5D Biological AI Centerpiece Orb, Floating Spatial Feature Panels,
Connected Glowing Circular Workflow Nodes & Full-Width Skin Insights Canvas.
"""

import base64
import os
import streamlit as st
from app.components.spatial_shell import render_spatial_app_shell

def get_image_b64(image_filename):
    possible_paths = [
        os.path.join("assets", image_filename),
        os.path.join("app", "assets", image_filename),
        os.path.abspath(os.path.join(os.path.dirname(__file__), "..", "..", "assets", image_filename))
    ]
    for path in possible_paths:
        if os.path.exists(path):
            try:
                with open(path, "rb") as img_file:
                    return base64.b64encode(img_file.read()).decode("utf-8")
            except Exception:
                pass
    return ""

def render_page():
    # Enforce Universal Spatial Shell and Floating Navigation Dock
    current_page = render_spatial_app_shell("landing")
    if current_page != "landing":
        if current_page == "05_prediction":
            from app.pages import prediction
            prediction.render_page()
            return
        elif current_page == "06_explainability":
            from app.pages import explainability
            explainability.render_page()
            return
        elif current_page == "08_final_report":
            from app.pages import final_report
            final_report.render_page()
            return

    # Spatial Ambient CSS Layer for Home Page
    st.markdown("""<style>
        /* Hero Spatial Container */
        .hero-spatial-container {
            position: relative;
            padding: 3rem 2.5rem;
            margin-bottom: 2.5rem;
            border-radius: 28px;
            background: linear-gradient(135deg, rgba(11, 19, 38, 0.88) 0%, rgba(7, 13, 27, 0.94) 100%);
            border: 1px solid rgba(56, 189, 248, 0.35);
            backdrop-filter: blur(28px);
            box-shadow: 0 24px 60px rgba(0, 0, 0, 0.65), inset 0 1px 0 rgba(255, 255, 255, 0.12);
            overflow: hidden;
        }

        .hero-spatial-container::before {
            content: "";
            position: absolute;
            top: -30%; left: -15%;
            width: 450px; height: 450px;
            border-radius: 50%;
            background: radial-gradient(circle, rgba(56, 189, 248, 0.16) 0%, transparent 70%);
            pointer-events: none;
        }

        .hero-eyebrow {
            display: inline-flex;
            align-items: center;
            gap: 0.5rem;
            background: rgba(56, 189, 248, 0.12);
            border: 1px solid rgba(56, 189, 248, 0.45);
            color: #38BDF8;
            font-size: 0.78rem;
            font-weight: 800;
            letter-spacing: 0.16em;
            text-transform: uppercase;
            padding: 0.4rem 1.25rem;
            border-radius: 30px;
            margin-bottom: 1.25rem;
            box-shadow: 0 0 20px rgba(56, 189, 248, 0.25);
        }

        .hero-brand-title {
            font-size: 3.5rem;
            font-weight: 900;
            line-height: 1.08;
            letter-spacing: -0.03em;
            background: linear-gradient(135deg, #FFFFFF 0%, #E2E8F0 40%, #38BDF8 80%, #818CF8 100%);
            -webkit-background-clip: text;
            -webkit-text-fill-color: transparent;
            margin-bottom: 0.5rem;
        }

        .hero-headline {
            font-size: 1.4rem;
            font-weight: 700;
            color: #38BDF8;
            margin-bottom: 0.85rem;
            letter-spacing: -0.01em;
        }

        .hero-description {
            font-size: 1.02rem;
            color: #CBD5E1;
            line-height: 1.65;
            max-width: 650px;
            margin-bottom: 2rem;
        }

        /* 2.5D Spatial Biological Centerpiece Orb */
        .centerpiece-spatial-viewport {
            display: flex;
            justify-content: center;
            align-items: center;
            height: 380px;
            position: relative;
            perspective: 1000px;
        }

        .bio-spatial-orb-25d {
            position: relative;
            width: 290px;
            height: 290px;
            display: flex;
            justify-content: center;
            align-items: center;
        }

        .orb-ring-outer {
            position: absolute;
            width: 290px;
            height: 290px;
            border-radius: 50%;
            border: 1.5px dashed rgba(56, 189, 248, 0.5);
            animation: ringSpin 22s linear infinite;
        }

        .orb-ring-middle {
            position: absolute;
            width: 230px;
            height: 230px;
            border-radius: 50%;
            border: 2px solid rgba(129, 140, 248, 0.6);
            transform: rotateX(65deg) rotateY(20deg);
            animation: ringAxisSpin 16s linear infinite reverse;
        }

        .orb-ring-inner {
            position: absolute;
            width: 170px;
            height: 170px;
            border-radius: 50%;
            border: 1px dotted rgba(52, 211, 153, 0.65);
            transform: rotateX(-45deg) rotateY(45deg);
            animation: ringAxisSpin 12s linear infinite;
        }

        .orb-core-matrix {
            position: absolute;
            width: 135px;
            height: 135px;
            border-radius: 50%;
            background: radial-gradient(circle at 35% 35%, rgba(56, 189, 248, 0.9) 0%, rgba(129, 140, 248, 0.5) 45%, rgba(3, 7, 18, 0.95) 100%);
            box-shadow: 0 0 60px rgba(56, 189, 248, 0.65), inset 0 0 30px rgba(52, 211, 153, 0.4);
            display: flex;
            justify-content: center;
            align-items: center;
            animation: corePulse 4s ease-in-out infinite alternate;
        }

        .orb-beam-scanner {
            position: absolute;
            width: 250px;
            height: 2.5px;
            background: linear-gradient(90deg, transparent 0%, #38BDF8 50%, transparent 100%);
            box-shadow: 0 0 18px #38BDF8;
            animation: beamScanVert 3.5s ease-in-out infinite alternate;
        }

        @keyframes ringSpin {
            0% { transform: rotate(0deg); }
            100% { transform: rotate(360deg); }
        }
        @keyframes ringAxisSpin {
            0% { transform: rotateX(65deg) rotateY(20deg) rotate(0deg); }
            100% { transform: rotateX(65deg) rotateY(20deg) rotate(360deg); }
        }
        @keyframes corePulse {
            0% { transform: scale(0.92); box-shadow: 0 0 40px rgba(56, 189, 248, 0.4); }
            100% { transform: scale(1.08); box-shadow: 0 0 75px rgba(56, 189, 248, 0.8); }
        }
        @keyframes beamScanVert {
            0% { transform: translateY(-100px); opacity: 0.25; }
            50% { opacity: 1.0; }
            100% { transform: translateY(100px); opacity: 0.25; }
        }

        /* Floating Feature Panels System */
        .feature-spatial-panel {
            background: rgba(11, 19, 38, 0.78);
            border: 1px solid rgba(56, 189, 248, 0.22);
            border-radius: 20px;
            padding: 1.5rem;
            backdrop-filter: blur(20px);
            box-shadow: 0 14px 36px rgba(0, 0, 0, 0.5);
            transition: all 0.3s cubic-bezier(0.16, 1, 0.3, 1);
            position: relative;
        }
        .feature-spatial-panel:hover {
            border-color: rgba(56, 189, 248, 0.55);
            transform: translateY(-5px);
            box-shadow: 0 20px 48px rgba(0, 0, 0, 0.65), 0 0 25px rgba(56, 189, 248, 0.18);
        }
        .panel-elevation-1 { transform: translateY(0px); border-top: 3px solid #38BDF8; }
        .panel-elevation-2 { transform: translateY(-6px); border-top: 3px solid #818CF8; }
        .panel-elevation-3 { transform: translateY(-12px); border-top: 3px solid #34D399; }
        .panel-elevation-4 { transform: translateY(-4px); border-top: 3px solid #C084FC; }

        /* Glowing Circular Neural Workflow System */
        .workflow-nodes-container {
            display: flex;
            align-items: center;
            justify-content: space-between;
            position: relative;
            padding: 2rem 1.5rem;
            background: rgba(11, 19, 38, 0.65);
            border: 1px solid rgba(56, 189, 248, 0.25);
            border-radius: 24px;
            backdrop-filter: blur(20px);
            margin-bottom: 2.5rem;
        }

        .workflow-beam-path {
            position: absolute;
            top: 50%; left: 10%; right: 10%;
            height: 3px;
            background: linear-gradient(90deg, #38BDF8 0%, #818CF8 50%, #34D399 100%);
            box-shadow: 0 0 15px #38BDF8;
            z-index: 1;
        }

        .workflow-circle-node {
            position: relative;
            z-index: 2;
            width: 140px;
            height: 140px;
            border-radius: 50%;
            background: rgba(7, 13, 27, 0.95);
            border: 2px solid rgba(56, 189, 248, 0.5);
            box-shadow: 0 0 25px rgba(56, 189, 248, 0.3), inset 0 0 15px rgba(56, 189, 248, 0.2);
            display: flex;
            flex-direction: column;
            align-items: center;
            justify-content: center;
            text-align: center;
            padding: 0.75rem;
            transition: all 0.3s ease;
        }
        .workflow-circle-node:hover {
            border-color: #38BDF8;
            transform: scale(1.08);
            box-shadow: 0 0 40px rgba(56, 189, 248, 0.6);
        }

        /* Full-Width AI-Powered Skin Insights Section */
        .insights-fullwidth-canvas {
            background: linear-gradient(135deg, rgba(11, 19, 38, 0.92) 0%, rgba(7, 13, 27, 0.96) 100%);
            border: 1px solid rgba(56, 189, 248, 0.32);
            border-radius: 24px;
            padding: 2.2rem 2.5rem;
            margin-bottom: 2.5rem;
            backdrop-filter: blur(24px);
            box-shadow: 0 20px 50px rgba(0, 0, 0, 0.6);
            display: flex;
            align-items: center;
            gap: 2.5rem;
        }
    </style>""", unsafe_allow_html=True)

    # HERO SECTION
    st.markdown('<div class="hero-spatial-container">', unsafe_allow_html=True)
    col_text, col_orb = st.columns([1.3, 0.95])

    with col_text:
        st.markdown("""<div class="hero-eyebrow">🧬 SPATIAL HEALTHCARE • BIOTECH INTELLIGENCE</div>
<div class="hero-brand-title">DERMA-FED AI</div>
<div class="hero-headline">Spatial Intelligence for Skin Lesion Analysis</div>
<div class="hero-description">
A purpose-built digital dermatology scanner and spatial AI workstation integrating MobileViT vision transformers, client-side Differential Privacy, and Non-Parametric Federated Nearest-Centroid prototype inference on the HAM10000 dataset.
</div>""", unsafe_allow_html=True)

        col_cta1, col_cta2 = st.columns([1.15, 1.15])
        with col_cta1:
            if st.button("ANALYZE SKIN IMAGE →", key="landing_hero_primary_btn", use_container_width=True):
                st.session_state['current_page'] = "05_prediction"
                st.rerun()
        with col_cta2:
            if st.button("EXPLORE EXPLAINABILITY →", key="landing_hero_secondary_btn", use_container_width=True):
                st.session_state['current_page'] = "06_explainability"
                st.rerun()

        st.markdown("""<div style="margin-top: 1.25rem; font-size: 0.8rem; color: #94A3B8;">🔒 Privacy-Conscious Research Workspace • Empirical Federated Inference Engine</div>""", unsafe_allow_html=True)

    with col_orb:
        st.markdown("""<div class="centerpiece-spatial-viewport">
<div class="bio-spatial-orb-25d">
<div class="orb-ring-outer"></div>
<div class="orb-ring-middle"></div>
<div class="orb-ring-inner"></div>
<div class="orb-core-matrix">
<span style="font-size: 2.8rem; filter: drop-shadow(0 0 16px #38bdf8);">🔬</span>
</div>
<div class="orb-beam-scanner"></div>
</div>
</div>""", unsafe_allow_html=True)

    st.markdown('</div>', unsafe_allow_html=True)

    # FLOATING SPATIAL FEATURE PANELS
    st.markdown("""<div style="font-size: 1.2rem; font-weight: 800; color: #F8FAFC; margin-bottom: 1.2rem; letter-spacing: -0.01em;">
SPATIAL INTELLIGENCE PLATFORM PILLARS
</div>""", unsafe_allow_html=True)

    col_f1, col_f2, col_f3, col_f4 = st.columns(4)

    with col_f1:
        st.markdown("""<div class="feature-spatial-panel panel-elevation-1">
<div style="font-size: 1.8rem; margin-bottom: 0.6rem; filter: drop-shadow(0 0 10px #38bdf8);">📷</div>
<div style="font-size: 1.05rem; font-weight: 800; color: #F8FAFC; margin-bottom: 0.35rem;">AI ANALYSIS</div>
<div style="font-size: 0.84rem; color: #CBD5E1; line-height: 1.55;">Non-parametric 320-D MobileViT feature vector prototype matching engine.</div>
</div>""", unsafe_allow_html=True)

    with col_f2:
        st.markdown("""<div class="feature-spatial-panel panel-elevation-2">
<div style="font-size: 1.8rem; margin-bottom: 0.6rem; filter: drop-shadow(0 0 10px #818cf8);">🧠</div>
<div style="font-size: 1.05rem; font-weight: 800; color: #F8FAFC; margin-bottom: 0.35rem;">EXPLAINABLE AI</div>
<div style="font-size: 0.84rem; color: #CBD5E1; line-height: 1.55;">Grad-CAM spatial visual attribution maps pinpointing critical lesion regions.</div>
</div>""", unsafe_allow_html=True)

    with col_f3:
        st.markdown("""<div class="feature-spatial-panel panel-elevation-3">
<div style="font-size: 1.8rem; margin-bottom: 0.6rem; filter: drop-shadow(0 0 10px #34d399);">🛡️</div>
<div style="font-size: 1.05rem; font-weight: 800; color: #F8FAFC; margin-bottom: 0.35rem;">PRIVACY-CONSCIOUS</div>
<div style="font-size: 0.84rem; color: #CBD5E1; line-height: 1.55;">Patient dermoscopic images remain strictly on local node environments.</div>
</div>""", unsafe_allow_html=True)

    with col_f4:
        st.markdown("""<div class="feature-spatial-panel panel-elevation-4">
<div style="font-size: 1.8rem; margin-bottom: 0.6rem; filter: drop-shadow(0 0 10px #c084fc);">🏥</div>
<div style="font-size: 1.05rem; font-weight: 800; color: #F8FAFC; margin-bottom: 0.35rem;">FEDERATED AI</div>
<div style="font-size: 0.84rem; color: #CBD5E1; line-height: 1.55;">Multi-institutional sample-count weighted global prototype aggregation.</div>
</div>""", unsafe_allow_html=True)

    st.markdown("<br/>", unsafe_allow_html=True)

    # CONNECTED WORKFLOW STAGES
    st.markdown("""<div style="font-size: 1.2rem; font-weight: 800; color: #F8FAFC; margin-bottom: 1.2rem; letter-spacing: -0.01em;">
CLINICAL ANALYSIS WORKFLOW
</div>""", unsafe_allow_html=True)

    st.markdown("""<div class="workflow-nodes-container">
<div class="workflow-beam-path"></div>

<div class="workflow-circle-node">
<div style="font-size: 0.68rem; font-weight: 800; color: #38BDF8; letter-spacing: 0.12em;">STAGE 01</div>
<div style="font-size: 1.25rem; margin: 0.2rem 0;">📷</div>
<div style="font-size: 0.85rem; font-weight: 800; color: #F8FAFC;">UPLOAD</div>
</div>

<div class="workflow-circle-node">
<div style="font-size: 0.68rem; font-weight: 800; color: #38BDF8; letter-spacing: 0.12em;">STAGE 02</div>
<div style="font-size: 1.25rem; margin: 0.2rem 0;">⚙️</div>
<div style="font-size: 0.85rem; font-weight: 800; color: #F8FAFC;">ANALYZE</div>
</div>

<div class="workflow-circle-node">
<div style="font-size: 0.68rem; font-weight: 800; color: #818CF8; letter-spacing: 0.12em;">STAGE 03</div>
<div style="font-size: 1.25rem; margin: 0.2rem 0;">🧠</div>
<div style="font-size: 0.85rem; font-weight: 800; color: #F8FAFC;">EXPLAIN</div>
</div>

<div class="workflow-circle-node">
<div style="font-size: 0.68rem; font-weight: 800; color: #34D399; letter-spacing: 0.12em;">STAGE 04</div>
<div style="font-size: 1.25rem; margin: 0.2rem 0;">📋</div>
<div style="font-size: 0.85rem; font-weight: 800; color: #F8FAFC;">REPORT</div>
</div>

</div>""", unsafe_allow_html=True)

    # FULL-WIDTH SKIN INSIGHTS SECTION
    b64_img = get_image_b64("sidebar_medical_illustration.jpg")
    img_html = f'<img src="data:image/jpeg;base64,{b64_img}" style="width: 280px; height: 160px; object-fit: cover; border-radius: 16px; border: 1px solid rgba(56, 189, 248, 0.4); box-shadow: 0 10px 30px rgba(0,0,0,0.5);" />' if b64_img else '<div style="width: 220px; height: 140px; background: rgba(56,189,248,0.1); border-radius: 16px; display: flex; align-items: center; justify-content: center; font-size: 3rem;">🔬</div>'

    st.markdown(f"""<div class="insights-fullwidth-canvas">
{img_html}
<div>
<div style="font-size: 0.78rem; font-weight: 800; color: #38BDF8; letter-spacing: 0.14em; text-transform: uppercase; margin-bottom: 0.3rem;">
BIOTECHNOLOGY VISUALIZATION & RESEARCH
</div>
<div style="font-size: 1.7rem; font-weight: 800; color: #F8FAFC; margin-bottom: 0.5rem;">
AI-POWERED SKIN INSIGHTS
</div>
<div style="font-size: 1.05rem; font-style: italic; color: #34D399; margin-bottom: 0.75rem;">
"Responsible AI for smarter skin-health research."
</div>
<div style="font-size: 0.92rem; color: #CBD5E1; line-height: 1.6;">
By decoupling feature representation from classification parameters, DERMA-FED AI ensures transparent nearest-prototype Euclidean distance matching across global hospital centroids while maintaining zero parameter weight mutation.
</div>
</div>
</div>""", unsafe_allow_html=True)

    # RESEARCH DISCLAIMER
    st.markdown("""<div class="glass-card" style="border-left: 4px solid #f59e0b; padding: 1.25rem; margin-top: 1.5rem; background: rgba(245, 158, 11, 0.08);">
<div style="font-size: 0.82rem; font-weight: 800; color: #fbbf24; text-transform: uppercase; letter-spacing: 0.08em; margin-bottom: 0.3rem;">
⚠️ Academic Research & Medical Disclaimer
</div>
<div style="font-size: 0.88rem; color: #CBD5E1; line-height: 1.6;">
This platform is a research prototype evaluating privacy-preserving computer vision on the HAM10000 dataset. All predictions and visualizations are model outputs for academic evaluation only and do not constitute a medical diagnosis.
</div>
</div>""", unsafe_allow_html=True)

if __name__ == "__main__":
    render_page()
