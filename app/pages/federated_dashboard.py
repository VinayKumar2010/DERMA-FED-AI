"""
Page 3: Federated Training Dashboard Render Module.
Premium Medical AI Model & Training UX/UI Module with Prototype Aggregation Architecture.
"""

import os
import json
import streamlit as st
import pandas as pd
from utils.visualization import plot_training_curves
from app.components.spatial_shell import render_spatial_app_shell

EXPERIMENTS_FILES = {
    "MobileViT + FedProx + DP (Proposed)": os.path.join("results", "experiment_4.json"),
    "MobileViT + FedProx": os.path.join("results", "experiment_3.json"),
    "MobileViT + FedAvg": os.path.join("results", "experiment_2.json"),
    "ViT-B/16 + FedAvg (Baseline)": os.path.join("results", "experiment_1.json")
}

def render_page():
    # Enforce Universal Spatial Shell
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

    # Breadcrumb Header & Page Title
    st.markdown("""<div style="font-size: 0.75rem; font-weight: 700; color: #818cf8; letter-spacing: 0.12em; text-transform: uppercase; margin-bottom: 0.4rem;">HOME &nbsp;/&nbsp; FEDERATED DASHBOARD</div>
<div style="margin-bottom: 1.5rem;">
<h1 style="font-size: 2.2rem; font-weight: 800; color: #F8FAFC; margin-bottom: 0.35rem;">Federated Architecture & Model Training</h1>
<p style="font-size: 1.05rem; color: #A8B3C7; margin-bottom: 0;">Multi-institutional collaborative learning with Privacy-Conscious Federated Prototype Aggregation.</p>
</div>""", unsafe_allow_html=True)

    # Compact Research Disclaimer
    st.markdown("""<div class="glass-card" style="border-left: 4px solid #818cf8; padding: 1rem 1.25rem; margin-bottom: 1.75rem;">
<div style="font-size: 0.85rem; font-weight: 800; color: #818cf8; text-transform: uppercase; letter-spacing: 0.08em; margin-bottom: 0.3rem;">
🚨 Distributed Architecture Notice
</div>
<div style="font-size: 0.85rem; color: #cbd5e1; line-height: 1.5;">
Decentralized model training processes operate across local clinical hospital partitions. Raw patient skin images are never centralized or transmitted to external servers.
</div>
</div>""", unsafe_allow_html=True)

    # ----------------------------------------------------
    # SECTION: PREMIUM FEDERATED LEARNING CONCEPTUAL FLOW
    # ----------------------------------------------------
    st.markdown("""<div class="glass-card" style="border-left: 4px solid #38bdf8; padding: 1.75rem; margin-bottom: 2rem;">
<div style="font-size: 0.78rem; font-weight: 800; color: #38bdf8; letter-spacing: 0.12em; text-transform: uppercase; margin-bottom: 0.35rem;">
FEDERATED ARCHITECTURE OVERVIEW
</div>
<div style="font-size: 1.4rem; font-weight: 800; color: #F8FAFC; margin-bottom: 0.5rem;">
Privacy-Conscious Federated Prototype Aggregation
</div>
<div style="font-size: 0.95rem; color: #A8B3C7; line-height: 1.6; margin-bottom: 1.5rem;">
Local hospitals contribute aggregate prototype statistics rather than sharing raw skin images.
</div>

<div style="background: rgba(6, 10, 18, 0.7); border: 1px solid rgba(56, 189, 248, 0.2); border-radius: 16px; padding: 1.75rem; position: relative;">
<div style="display: grid; grid-template-columns: 1.1fr 0.4fr 1.2fr 0.4fr 1.1fr; align-items: center; gap: 0.5rem; text-align: center;">

<div style="display: flex; flex-direction: column; gap: 0.75rem;">
<div style="background: rgba(15, 23, 42, 0.8); border: 1px solid rgba(56, 189, 248, 0.3); border-radius: 10px; padding: 0.65rem; box-shadow: 0 4px 12px rgba(0,0,0,0.3);">
<div style="font-size: 0.85rem; font-weight: 800; color: #38bdf8;">🏥 Hospital A</div>
<div style="font-size: 0.72rem; color: #94a3b8;">Local Centroids (320-D)</div>
</div>
<div style="background: rgba(15, 23, 42, 0.8); border: 1px solid rgba(129, 140, 248, 0.3); border-radius: 10px; padding: 0.65rem; box-shadow: 0 4px 12px rgba(0,0,0,0.3);">
<div style="font-size: 0.85rem; font-weight: 800; color: #818cf8;">🏥 Hospital B</div>
<div style="font-size: 0.72rem; color: #94a3b8;">Local Centroids (320-D)</div>
</div>
<div style="background: rgba(15, 23, 42, 0.8); border: 1px solid rgba(168, 85, 247, 0.3); border-radius: 10px; padding: 0.65rem; box-shadow: 0 4px 12px rgba(0,0,0,0.3);">
<div style="font-size: 0.85rem; font-weight: 800; color: #c084fc;">🏥 Hospital C</div>
<div style="font-size: 0.72rem; color: #94a3b8;">Local Centroids (320-D)</div>
</div>
<div style="background: rgba(15, 23, 42, 0.8); border: 1px solid rgba(52, 211, 153, 0.3); border-radius: 10px; padding: 0.65rem; box-shadow: 0 4px 12px rgba(0,0,0,0.3);">
<div style="font-size: 0.85rem; font-weight: 800; color: #34D399;">🏥 Hospital D</div>
<div style="font-size: 0.72rem; color: #94a3b8;">Local Centroids (320-D)</div>
</div>
</div>

<div style="color: #38bdf8; font-size: 1.4rem; font-weight: 800;">
───►
</div>

<div style="background: linear-gradient(135deg, rgba(30, 58, 138, 0.5) 0%, rgba(15, 23, 42, 0.9) 100%); border: 1.5px solid #38bdf8; border-radius: 14px; padding: 1.25rem; box-shadow: 0 0 25px rgba(56, 189, 248, 0.25);">
<div style="font-size: 2rem; margin-bottom: 0.2rem;">🔒</div>
<div style="font-size: 0.95rem; font-weight: 800; color: #F8FAFC; margin-bottom: 0.25rem;">Secure Aggregation</div>
<div style="font-size: 0.78rem; color: #38bdf8; font-weight: 700; margin-bottom: 0.35rem;">Sample-Weighted Mean</div>
<div style="font-size: 0.72rem; color: #94a3b8; line-height: 1.3;">
Combines class centroids across participating hospital nodes
</div>
</div>

<div style="color: #34D399; font-size: 1.4rem; font-weight: 800;">
───►
</div>

<div style="background: linear-gradient(135deg, rgba(16, 185, 129, 0.15) 0%, rgba(15, 23, 42, 0.9) 100%); border: 1.5px solid #34D399; border-radius: 14px; padding: 1.25rem; box-shadow: 0 0 25px rgba(52, 211, 153, 0.25);">
<div style="font-size: 2rem; margin-bottom: 0.2rem;">🛡️</div>
<div style="font-size: 0.95rem; font-weight: 800; color: #34D399; margin-bottom: 0.25rem;">Global Prototype</div>
<div style="font-size: 0.78rem; color: #F8FAFC; font-weight: 700; margin-bottom: 0.35rem;">Matrix [7, 320]</div>
<div style="font-size: 0.72rem; color: #94a3b8; line-height: 1.3;">
Non-parametric nearest centroid classifier target
</div>
</div>

</div>
</div>

<div style="margin-top: 1.25rem; font-size: 0.82rem; color: #34D399; font-weight: 600; background: rgba(52, 211, 153, 0.08); border: 1px solid rgba(52, 211, 153, 0.25); padding: 0.65rem 1.1rem; border-radius: 10px;">
🔒 <strong>Privacy Assurance:</strong> Raw skin images remain 100% private to local hospital storage. Only 320-dimensional aggregate class centroid statistics are submitted to global aggregation.
</div>
</div>""", unsafe_allow_html=True)

if __name__ == "__main__":
    render_page()
