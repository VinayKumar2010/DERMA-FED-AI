"""
Page 2: Client Data Distribution Render Module.
Premium Medical AI Collaborative Healthcare UX/UI Module.
"""

import os
import json
import pandas as pd
import streamlit as st
from app.components.spatial_shell import render_spatial_app_shell

CLASS_NAMES = ["MEL", "NV", "BCC", "AKIEC", "BKL", "DF", "VASC"]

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
    st.markdown("""<div style="font-size: 0.75rem; font-weight: 700; color: #38bdf8; letter-spacing: 0.12em; text-transform: uppercase; margin-bottom: 0.4rem;">HOME &nbsp;/&nbsp; DATA DISTRIBUTION</div>
<div style="margin-bottom: 1.5rem;">
<h1 style="font-size: 2.2rem; font-weight: 800; color: #F8FAFC; margin-bottom: 0.35rem;">Multi-Institutional Data Distribution</h1>
<p style="font-size: 1.05rem; color: #A8B3C7; margin-bottom: 0;">Decentralized hospital client node partitions demonstrating non-IID class distributions.</p>
</div>""", unsafe_allow_html=True)

    # Compact Disclaimer
    st.markdown("""<div class="glass-card" style="border-left: 4px solid #38bdf8; padding: 1rem 1.25rem; margin-bottom: 1.75rem;">
<div style="font-size: 0.85rem; font-weight: 800; color: #38bdf8; text-transform: uppercase; letter-spacing: 0.08em; margin-bottom: 0.3rem;">
🚨 Clinical Simulation Partition Notice
</div>
<div style="font-size: 0.85rem; color: #cbd5e1; line-height: 1.5;">
Virtual node data distributions represent non-IID partitions of the HAM10000 dataset created to evaluate federated learning under real-world clinical heterogeneity.
</div>
</div>""", unsafe_allow_html=True)

    # Technical Details & Breakdown
    dist_path = os.path.join("results", "client_distribution.json")
    if os.path.exists(dist_path):
        st.markdown("""<div style="font-size: 1.15rem; font-weight: 800; color: #F8FAFC; margin-bottom: 0.75rem;">📊 Hospital Client Data Breakdown</div>""", unsafe_allow_html=True)
        try:
            with open(dist_path, "r") as f:
                dist_data = json.load(f)

            h_keys = ["hospital_A", "hospital_B", "hospital_C", "hospital_D"]
            table_rows = []
            for h_name in h_keys:
                if h_name in dist_data:
                    h_info = dist_data[h_name]
                    num_samples = h_info.get('training_images', h_info.get('total_images', 0))
                    row = {"Clinical Node": f"Hospital Node {h_name[-1].upper()}", "Total Training Samples": num_samples}
                    for cls in CLASS_NAMES:
                        cnt = h_info["class_breakdown"][cls]["count"]
                        row[cls] = cnt
                    table_rows.append(row)
            st.dataframe(pd.DataFrame(table_rows), use_container_width=True, hide_index=True)
        except Exception as e:
            st.error(f"Error loading distribution data: {e}")

if __name__ == "__main__":
    render_page()
