"""
Page 4: Privacy Protection Render Module.
Premium Medical AI Privacy UX/UI Module.
"""

import streamlit as st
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
    st.markdown("""<div style="font-size: 0.75rem; font-weight: 700; color: #34D399; letter-spacing: 0.12em; text-transform: uppercase; margin-bottom: 0.4rem;">HOME &nbsp;/&nbsp; PRIVACY PROTECTION</div>
<div style="margin-bottom: 1.5rem;">
<h1 style="font-size: 2.2rem; font-weight: 800; color: #F8FAFC; margin-bottom: 0.35rem;">Differential Privacy & Security</h1>
<p style="font-size: 1.05rem; color: #A8B3C7; margin-bottom: 0;">Mathematical privacy guarantees protecting client parameter updates across distributed hospital nodes.</p>
</div>""", unsafe_allow_html=True)

    # Compact Disclaimer
    st.markdown("""<div class="glass-card" style="border-left: 4px solid #34D399; padding: 1rem 1.25rem; margin-bottom: 1.75rem;">
<div style="font-size: 0.85rem; font-weight: 800; color: #34D399; text-transform: uppercase; letter-spacing: 0.08em; margin-bottom: 0.3rem;">
🔒 Differential Privacy Guarantee
</div>
<div style="font-size: 0.85rem; color: #cbd5e1; line-height: 1.5;">
Client-Side Differential Privacy applies L2 norm clipping and Gaussian noise injection to outgoing parameter updates, mathematically bounding privacy leakage.
</div>
</div>""", unsafe_allow_html=True)

if __name__ == "__main__":
    render_page()
