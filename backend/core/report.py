"""
ChandraVision – Report Generator
Produces downloadable PDF and JSON mission reports.
"""
import os
import json
import datetime
import numpy as np

from reportlab.lib import colors
from reportlab.lib.pagesizes import A4
from reportlab.lib.styles import getSampleStyleSheet, ParagraphStyle
from reportlab.lib.units import cm
from reportlab.platypus import (
    SimpleDocTemplate, Paragraph, Spacer, Table, TableStyle, HRFlowable
)

from config import REPORTS_DIR


def _ts():
    return datetime.datetime.utcnow().strftime("%Y-%m-%dT%H:%M:%SZ")


def generate_pdf_report(session: dict) -> str:
    """
    Generate a professional PDF report from session data.
    Returns the file path.
    """
    os.makedirs(REPORTS_DIR, exist_ok=True)
    fname   = f"ChandraVision_Report_{session.get('dataset_key','mission')}.pdf"
    path    = os.path.join(REPORTS_DIR, fname)

    doc    = SimpleDocTemplate(path, pagesize=A4,
                               leftMargin=2*cm, rightMargin=2*cm,
                               topMargin=2*cm, bottomMargin=2*cm)
    styles = getSampleStyleSheet()
    accent = colors.HexColor("#FF6F00")
    dark   = colors.HexColor("#1A2332")

    title_style = ParagraphStyle("Title",
        fontSize=20, textColor=dark, spaceAfter=4,
        fontName="Helvetica-Bold")
    sub_style = ParagraphStyle("Sub",
        fontSize=10, textColor=colors.grey, spaceAfter=12)
    h2_style = ParagraphStyle("H2",
        fontSize=13, textColor=accent, spaceBefore=14, spaceAfter=6,
        fontName="Helvetica-Bold")
    body = styles["Normal"]

    def row(label, value):
        return [Paragraph(f"<b>{label}</b>", body), Paragraph(str(value), body)]

    def section_table(rows, col_widths=None):
        t = Table(rows, colWidths=col_widths or [7*cm, 10*cm])
        t.setStyle(TableStyle([
            ("BACKGROUND", (0, 0), (0, -1), colors.HexColor("#F0F4F8")),
            ("GRID",       (0, 0), (-1,-1), 0.5, colors.HexColor("#DDE2E8")),
            ("FONTSIZE",   (0, 0), (-1,-1), 9),
            ("ROWBACKGROUNDS", (0,0), (-1,-1), [colors.white, colors.HexColor("#FAFAFA")]),
            ("LEFTPADDING",  (0,0), (-1,-1), 8),
            ("RIGHTPADDING", (0,0), (-1,-1), 8),
            ("TOPPADDING",   (0,0), (-1,-1), 5),
            ("BOTTOMPADDING",(0,0), (-1,-1), 5),
        ]))
        return t

    story = []

    # Header
    story.append(Paragraph("ChandraVision", title_style))
    story.append(Paragraph("AI-Based Lunar Hazard Mapping & Safe Landing Site Selection", sub_style))
    story.append(Paragraph(f"Mission Report · Generated: {_ts()}", sub_style))
    story.append(HRFlowable(width="100%", thickness=2, color=accent))
    story.append(Spacer(1, 0.4*cm))

    # 1. Mission Configuration
    story.append(Paragraph("1. Mission Configuration", h2_style))
    ds = session.get("dataset", {})
    story.append(section_table([
        row("Dataset",           ds.get("label", "–")),
        row("Terrain Type",      ds.get("terrain_type", "–")),
        row("Hazard Level",      ds.get("hazard_level", "–")),
        row("Input Resolution",  "5m / pixel"),
        row("Output Resolution", session.get("sr", {}).get("output_resolution", "1.25m / pixel")),
        row("Dimensions",        ds.get("dimensions", "512×512")),
        row("CRS",               ds.get("crs", "GCS_WGS_1984")),
    ]))

    # 2. AI Super Resolution
    story.append(Paragraph("2. AI Super Resolution", h2_style))
    sr = session.get("sr", {})
    story.append(section_table([
        row("Architecture",     "ESRGAN (8×RRDB blocks)"),
        row("Scale Factor",     sr.get("scale_factor", "4×")),
        row("Processing Time",  sr.get("processing_time", "–")),
        row("PSNR",             f"{sr.get('psnr', '–')} dB"),
        row("SSIM",             sr.get("ssim", "–")),
        row("Confidence",       f"{sr.get('confidence', '–')}%"),
        row("Inference Device", sr.get("gpu_used", "CPU")),
    ]))

    # 3. Terrain Analysis
    story.append(Paragraph("3. Terrain Analysis", h2_style))
    ta = session.get("terrain", {})
    story.append(section_table([
        row("Max Slope",         f"{ta.get('slope_max', '–')}°"),
        row("Mean Slope",        f"{ta.get('slope_mean', '–')}°"),
        row("Craters Detected",  ta.get("craters_detected", "–")),
        row("Boulders Detected", ta.get("boulders_detected", "–")),
        row("Boulder Coverage",  ta.get("boulder_coverage", "–")),
        row("Shadow Coverage",   ta.get("shadow_percentage", "–")),
        row("Elevation Min",     f"{ta.get('elevation_min', '–')} m"),
        row("Elevation Max",     f"{ta.get('elevation_max', '–')} m"),
    ]))

    # 4. Hazard Statistics
    story.append(Paragraph("4. Hazard Map Statistics", h2_style))
    hz = session.get("hazards", {})
    story.append(section_table([
        row("Fusion Formula",      "H = 0.5·S + 0.3·B + 0.2·Sh"),
        row("Safe Area",           f"{hz.get('safe_percent', '–')}%"),
        row("Moderate Area",       f"{hz.get('moderate_percent', '–')}%"),
        row("Danger Area",         f"{hz.get('danger_percent', '–')}%"),
        row("Very Dangerous Area", f"{hz.get('very_dangerous_percent', '–')}%"),
        row("Avg Confidence",      f"{hz.get('avg_confidence', '–')}%"),
        row("Mean Hazard Score",   hz.get("mean_hazard", "–")),
    ]))

    # 5. Top Landing Sites
    story.append(Paragraph("5. Top 5 Safe Landing Sites", h2_style))
    sites = session.get("sites", [])
    if sites:
        headers = ["Rank", "Hazard Score", "Confidence", "Area (m²)", "Recommendation"]
        site_rows = [
            [Paragraph(f"<b>{h}</b>", body) for h in headers]
        ]
        for i, s in enumerate(sites[:5]):
            site_rows.append([
                Paragraph(str(i+1), body),
                Paragraph(str(s.get("hazard_score", "–")), body),
                Paragraph(f"{s.get('confidence', '–')}%", body),
                Paragraph(str(s.get("area_m2", "–")), body),
                Paragraph(s.get("recommendation", "–"), body),
            ])
        t = Table(site_rows, colWidths=[2*cm, 3.5*cm, 3*cm, 3*cm, 5.5*cm])
        t.setStyle(TableStyle([
            ("BACKGROUND", (0,0), (-1,0), dark),
            ("TEXTCOLOR",  (0,0), (-1,0), colors.white),
            ("GRID",       (0,0), (-1,-1), 0.5, colors.HexColor("#DDE2E8")),
            ("FONTSIZE",   (0,0), (-1,-1), 9),
            ("ROWBACKGROUNDS",(0,1),(-1,-1),[colors.white, colors.HexColor("#FAFAFA")]),
            ("LEFTPADDING",  (0,0), (-1,-1), 6),
            ("TOPPADDING",   (0,0), (-1,-1), 5),
            ("BOTTOMPADDING",(0,0), (-1,-1), 5),
        ]))
        story.append(t)

    story.append(Spacer(1, 0.5*cm))
    story.append(HRFlowable(width="100%", thickness=1, color=colors.HexColor("#DDE2E8")))
    story.append(Spacer(1, 0.2*cm))
    story.append(Paragraph(
        "Generated by ChandraVision AI Pipeline v1.0 — "
        "Prototype for Smart India Hackathon 2026.",
        ParagraphStyle("footer", fontSize=8, textColor=colors.grey)
    ))

    doc.build(story)
    return path


def generate_json_report(session: dict) -> str:
    """Save session data as a JSON file. Returns file path."""
    os.makedirs(REPORTS_DIR, exist_ok=True)
    fname = f"ChandraVision_Report_{session.get('dataset_key','mission')}.json"
    path  = os.path.join(REPORTS_DIR, fname)
    report = {
        "generated_at":  _ts(),
        "application":   "ChandraVision v1.0",
        "hackathon":     "Smart India Hackathon 2026",
        **session
    }
    with open(path, "w") as f:
        json.dump(report, f, indent=2, default=str)
    return path
