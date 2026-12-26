"""
Spatial UI Component Library — DERMA-FED AI: SPATIAL SKIN INTELLIGENCE
Apple Vision Pro-inspired Spatial Healthcare & Biotech AI Design System.
"""

import base64
import io
import streamlit as st
from PIL import Image

def get_spatial_css():
    """Returns CSS definitions for spatial UI components."""
    return """<style>
    /* ----------------------------------------------------
       SPATIAL HEALTHCARE DESIGN SYSTEM TOKENS
       ---------------------------------------------------- */
    :root {
        --spatial-bg-navy: #030712;
        --spatial-bg-charcoal: #070D1B;
        --spatial-bg-card: rgba(11, 19, 38, 0.82);
        --spatial-border-cyan: rgba(56, 189, 248, 0.35);
        --spatial-glow-cyan: rgba(56, 189, 248, 0.25);
        --spatial-cyan: #38BDF8;
        --spatial-emerald: #34D399;
        --spatial-indigo: #818CF8;
        --spatial-purple: #C084FC;
        --spatial-rose: #F43F5E;
        --spatial-amber: #F59E0B;
        --spatial-text-main: #F8FAFC;
        --spatial-text-muted: #94A3B8;
        --spatial-text-subtle: #CBD5E1;
    }

    /* Floating Navigation Dock System */
    .spatial-top-dock-container {
        position: sticky;
        top: 0.75rem;
        z-index: 9999;
        margin-bottom: 2rem;
        width: 100%;
        display: flex;
        justify-content: center;
    }
    .spatial-top-dock {
        width: 100%;
        max-width: 1400px;
        background: rgba(7, 13, 27, 0.78) !important;
        border: 1px solid rgba(56, 189, 248, 0.35) !important;
        border-radius: 9999px !important;
        padding: 0.5rem 1.25rem !important;
        backdrop-filter: blur(24px) !important;
        -webkit-backdrop-filter: blur(24px) !important;
        box-shadow: 0 16px 40px rgba(0, 0, 0, 0.65), inset 0 1px 0 rgba(255, 255, 255, 0.12), 0 0 20px rgba(56, 189, 248, 0.15) !important;
        display: flex;
        align-items: center;
        justify-content: space-between;
        transition: all 0.3s cubic-bezier(0.16, 1, 0.3, 1);
    }
    .spatial-top-dock:hover {
        border-color: rgba(56, 189, 248, 0.6) !important;
        box-shadow: 0 20px 50px rgba(0, 0, 0, 0.75), 0 0 30px rgba(56, 189, 248, 0.25) !important;
    }

    /* Dock Brand Area */
    .dock-brand-wrapper {
        display: flex;
        align-items: center;
        gap: 0.75rem;
        padding-left: 0.5rem;
    }
    .dock-brand-icon-orb {
        width: 38px;
        height: 38px;
        border-radius: 50%;
        background: radial-gradient(circle, rgba(56, 189, 248, 0.3) 0%, rgba(7, 13, 27, 0.8) 100%);
        border: 1px solid rgba(56, 189, 248, 0.5);
        display: flex;
        align-items: center;
        justify-content: center;
        font-size: 1.25rem;
        box-shadow: 0 0 12px rgba(56, 189, 248, 0.4);
    }
    .dock-brand-text-block {
        display: flex;
        flex-direction: column;
    }
    .dock-brand-title {
        font-size: 1.05rem;
        font-weight: 800;
        color: #FFFFFF;
        letter-spacing: 0.04em;
        line-height: 1.1;
    }
    .dock-brand-subtitle {
        font-size: 0.65rem;
        font-weight: 800;
        color: #38BDF8;
        letter-spacing: 0.14em;
        text-transform: uppercase;
    }
    .dock-brand-tag {
        font-size: 0.62rem;
        color: #94A3B8;
        font-weight: 500;
    }

    /* Spatial Image Viewport with Corner Scanning Reticles */
    .spatial-viewport-container {
        position: relative;
        background: rgba(7, 13, 27, 0.88);
        border: 1px solid rgba(56, 189, 248, 0.35);
        border-radius: 20px;
        padding: 1.25rem;
        backdrop-filter: blur(24px);
        -webkit-backdrop-filter: blur(24px);
        box-shadow: 0 20px 50px rgba(0, 0, 0, 0.65), inset 0 1px 0 rgba(255, 255, 255, 0.1);
        overflow: hidden;
        transition: all 0.3s cubic-bezier(0.16, 1, 0.3, 1);
    }
    .spatial-viewport-container:hover {
        border-color: rgba(56, 189, 248, 0.65);
        box-shadow: 0 24px 60px rgba(0, 0, 0, 0.75), 0 0 35px rgba(56, 189, 248, 0.2);
    }

    /* Reticle Corner Markers */
    .viewport-reticle {
        position: absolute;
        width: 16px;
        height: 16px;
        border-color: #38bdf8;
        border-style: solid;
        pointer-events: none;
        z-index: 10;
        filter: drop-shadow(0 0 6px #38bdf8);
    }
    .reticle-tl { top: 12px; left: 12px; border-width: 2.5px 0 0 2.5px; }
    .reticle-tr { top: 12px; right: 12px; border-width: 2.5px 2.5px 0 0; }
    .reticle-bl { bottom: 12px; left: 12px; border-width: 0 0 2.5px 2.5px; }
    .reticle-br { bottom: 12px; right: 12px; border-width: 0 2.5px 2.5px 0; }

    /* Animated Scanning HUD Overlay */
    .viewport-scan-hud {
        position: absolute;
        top: 0; left: 0; right: 0;
        height: 2px;
        background: linear-gradient(90deg, transparent 0%, #38BDF8 50%, transparent 100%);
        box-shadow: 0 0 16px #38BDF8;
        animation: hudScanLoop 3.5s ease-in-out infinite alternate;
        pointer-events: none;
        z-index: 9;
    }
    @keyframes hudScanLoop {
        0% { transform: translateY(0px); opacity: 0.2; }
        50% { opacity: 0.9; }
        100% { transform: translateY(320px); opacity: 0.2; }
    }

    /* Spatial Illuminated Metric Capsule */
    .spatial-metric-capsule {
        background: linear-gradient(135deg, rgba(11, 19, 38, 0.9) 0%, rgba(15, 28, 54, 0.85) 100%);
        border: 1px solid rgba(56, 189, 248, 0.3);
        border-radius: 16px;
        padding: 1.1rem 1.25rem;
        backdrop-filter: blur(16px);
        box-shadow: 0 12px 32px rgba(0, 0, 0, 0.45);
        transition: all 0.28s ease;
    }
    .spatial-metric-capsule:hover {
        border-color: rgba(56, 189, 248, 0.55);
        transform: translateY(-2px);
        box-shadow: 0 16px 40px rgba(0, 0, 0, 0.55), 0 0 22px rgba(56, 189, 248, 0.18);
    }
    .capsule-label {
        font-size: 0.76rem;
        font-weight: 800;
        color: #38BDF8;
        letter-spacing: 0.12em;
        text-transform: uppercase;
        margin-bottom: 0.35rem;
    }
    .capsule-value {
        font-size: 1.6rem;
        font-weight: 800;
        color: #F8FAFC;
        line-height: 1.2;
    }

    /* Spatial Ranking Pill Horizontal Bar */
    .spatial-ranking-pill {
        background: rgba(11, 19, 38, 0.75);
        border: 1px solid rgba(148, 163, 184, 0.2);
        border-radius: 14px;
        padding: 0.75rem 1rem;
        margin-bottom: 0.5rem;
        display: flex;
        align-items: center;
        justify-content: space-between;
        transition: all 0.22s ease;
    }
    .spatial-ranking-pill:hover {
        background: rgba(15, 28, 54, 0.85);
        border-color: rgba(56, 189, 248, 0.45);
        transform: translateX(4px);
    }
    .spatial-ranking-pill.top-match {
        background: linear-gradient(90deg, rgba(2, 132, 199, 0.25) 0%, rgba(11, 19, 38, 0.85) 100%);
        border: 1px solid rgba(56, 189, 248, 0.7);
        box-shadow: 0 0 20px rgba(56, 189, 248, 0.2);
    }

    /* Elevated Result Panel */
    .elevated-result-panel {
        background: linear-gradient(145deg, rgba(15, 28, 54, 0.92) 0%, rgba(7, 13, 27, 0.95) 100%);
        border: 1px solid rgba(56, 189, 248, 0.4);
        border-left: 5px solid #38BDF8;
        border-radius: 20px;
        padding: 1.5rem;
        backdrop-filter: blur(24px);
        box-shadow: 0 20px 48px rgba(0, 0, 0, 0.6), inset 0 1px 0 rgba(255, 255, 255, 0.1);
    }

    /* Digital Medical Report Document Viewport */
    .medical-report-sheet {
        background: linear-gradient(180deg, rgba(11, 19, 38, 0.95) 0%, rgba(7, 13, 27, 0.98) 100%);
        border: 1px solid rgba(56, 189, 248, 0.3);
        border-radius: 24px;
        padding: 2rem;
        box-shadow: 0 24px 60px rgba(0, 0, 0, 0.7);
        position: relative;
    }
</style>"""

def render_spatial_header(title, subtitle="", badge_text="● Active Workspace", badge_color="#34D399"):
    """Renders standard top header bar for spatial pages."""
    st.markdown(f"""
    <div class="glass-card" style="padding: 0.95rem 1.35rem; margin-bottom: 1.5rem; display: flex; justify-content: space-between; align-items: center; border-color: rgba(56, 189, 248, 0.3);">
        <div>
            <div style="font-size: 1.25rem; font-weight: 800; color: #F8FAFC; letter-spacing: -0.01em;">{title}</div>
            {f'<div style="font-size: 0.82rem; color: #94A3B8; margin-top: 0.15rem;">{subtitle}</div>' if subtitle else ''}
        </div>
        <div style="color: {badge_color}; font-size: 0.78rem; font-weight: 800; background: rgba(52,211,153,0.12); border: 1px solid {badge_color}55; padding: 0.3rem 0.85rem; border-radius: 20px; letter-spacing: 0.05em; text-transform: uppercase;">
            {badge_text}
        </div>
    </div>
    """, unsafe_allow_html=True)
