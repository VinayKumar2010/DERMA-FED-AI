"""
Page 7: Research Results & Model Comparison Render Module.
Premium Medical AI Empirical Research Benchmark Lab UX/UI Module.
"""

import os
import json
import pandas as pd
import streamlit as st
import matplotlib.pyplot as plt
import seaborn as sns
from app.components.spatial_shell import render_spatial_app_shell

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
    st.markdown("""<div style="font-size: 0.75rem; font-weight: 700; color: #34D399; letter-spacing: 0.12em; text-transform: uppercase; margin-bottom: 0.4rem;">HOME &nbsp;/&nbsp; MODEL COMPARISON</div>
<div style="margin-bottom: 1.5rem;">
<h1 style="font-size: 2.2rem; font-weight: 800; color: #F8FAFC; margin-bottom: 0.35rem;">Empirical Research Benchmarks</h1>
<p style="font-size: 1.05rem; color: #A8B3C7; margin-bottom: 0;">Quantitative baseline comparisons across ViT-B/16, MobileViT, FedProx, and Differential Privacy.</p>
</div>""", unsafe_allow_html=True)

    csv_path = os.path.join("results", "experiment_summary.csv")
    if not os.path.exists(csv_path):
        st.warning(f"⚠️ Missing summary file '{csv_path}'.")
        return

    try:
        df_summary = pd.read_csv(csv_path)
        st.dataframe(df_summary, use_container_width=True, hide_index=True)
    except Exception as e:
        st.error(f"Error loading summary: {e}")

if __name__ == "__main__":
    render_page()
