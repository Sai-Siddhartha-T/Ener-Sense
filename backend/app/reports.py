import csv
import time
from io import BytesIO, StringIO
from typing import Literal

from fastapi import APIRouter, Depends, HTTPException, Query, Request, Response
from openpyxl import Workbook
from reportlab.lib import colors
from reportlab.lib.pagesizes import A3, landscape
from reportlab.lib.styles import getSampleStyleSheet
from reportlab.platypus import Paragraph, SimpleDocTemplate, Table, TableStyle

from app.auth import staff
from app.data_loader import CO2, GEN, REN, SHARE, USE
from app.db import database, m
from app.routes.analytics import aggregate, grouped, selection, timeline
from app.routes.anomaly import events_for
from app.routes.forecast import get_forecast

router = APIRouter()
MIME = {
    "csv": "text/csv",
    "xlsx": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
    "pdf": "application/pdf",
}


def export(rows, fmt, title):
    def cell(x):
        if isinstance(x, list):
            x = ", ".join(map(str, x))
        if isinstance(x, str) and x.lstrip().startswith(("=", "+", "-", "@")):
            return "'" + x
        return x

    keys = list(rows[0])
    table = [keys] + [[cell(r.get(k)) for k in keys] for r in rows]
    if fmt == "csv":
        out = StringIO()
        csv.writer(out).writerows(table)
        return out.getvalue().encode("utf-8-sig")
    buf = BytesIO()
    if fmt == "xlsx":
        book = Workbook()
        sheet = book.active
        sheet.freeze_panes = "A2"
        for row in table:
            sheet.append(row)
        for col in sheet.columns:
            sheet.column_dimensions[col[0].column_letter].width = min(
                70, max(len(str(c.value)) for c in col) + 3
            )
        sheet.auto_filter.ref = sheet.dimensions
        book.save(buf)
    else:
        from xml.sax.saxutils import escape

        doc = SimpleDocTemplate(
            buf, pagesize=landscape(A3), leftMargin=32, rightMargin=32
        )
        styles = getSampleStyleSheet()
        small = styles["BodyText"]
        small.fontSize = 9
        data = [
            [
                Paragraph(
                    escape(str(v if v is not None else "Unavailable")).replace(
                        "_", " "
                    ),
                    small,
                )
                for v in line
            ]
            for line in table
        ]
        t = Table(
            data, colWidths=[(doc.width - 14) / len(keys)] * len(keys), repeatRows=1
        )
        t.setStyle(
            TableStyle(
                [
                    ("BACKGROUND", (0, 0), (-1, 0), colors.HexColor("#adcffb")),
                    (
                        "ROWBACKGROUNDS",
                        (0, 1),
                        (-1, -1),
                        [colors.white, colors.aliceblue],
                    ),
                    ("VALIGN", (0, 0), (-1, -1), "TOP"),
                ]
            )
        )
        doc.build([Paragraph(escape(title), styles["Title"]), t])
    return buf.getvalue()


@router.get("/reports/{kind}.{fmt}")
def download(
    kind: Literal[
        "cities", "stations", "daily", "anomalies", "sustainability", "forecast"
    ],
    fmt: Literal["csv", "xlsx", "pdf"],
    request: Request,
    df=Depends(selection),
    db=Depends(database),
    user=Depends(staff),
):
    if kind == "anomalies":
        rows = events_for(df, db)
    elif kind == "forecast":
        comparison = get_forecast(model="Compare", horizon=7, df=df, db=db)
        rows = [
            dict(
                model=r["model"],
                target=USE,
                train_start=r.get("training", [None])[0],
                validation_start=r["validation"][0]["date"]
                if "validation" in r
                else None,
                validation_end=r["validation"][-1]["date"]
                if "validation" in r
                else None,
                mae=r.get("metrics", {}).get("mae"),
                rmse=r.get("metrics", {}).get("rmse"),
                mape=r.get("metrics", {}).get("mape"),
                status=r.get("unavailable", comparison["warning"] or "Evaluated"),
            )
            for r in comparison["results"]
        ]
    else:
        rows = (
            timeline(df)
            if kind == "daily"
            else grouped(df, "station_id" if kind == "stations" else "city")
        )
        fields = [
            GEN,
            USE,
            REN,
            SHARE,
            "renewable_rows",
            CO2,
            "carbon_rows",
            "rows",
            "kg_per_mwh",
        ]
        if kind != "sustainability":
            fields += ["peak_load_mw", "loss_percent", "reliability"]
        rows = [{k: r[k] for k in [next(iter(r)), *fields]} for r in rows]
    if not rows:
        raise HTTPException(404, "No matching records to export")
    start, end = df.date.min().date(), df.date.max().date()
    title = f"EnerSense / {kind} / {start} to {end}"
    content = export(rows, fmt, title)
    db.add(
        m.Report(
            actor=user.name,
            created=time.time(),
            filters=dict(kind=kind, format=fmt, selection=dict(request.query_params)),
        )
    )
    db.commit()
    return Response(
        content,
        media_type=MIME[fmt],
        headers={
            "Content-Disposition": f'attachment; filename="enersense-{kind}-{start}-{end}.{fmt}"'
        },
    )


@router.get("/sustainability")
def sustainability(
    df=Depends(selection), factor: float | None = Query(None, gt=0, le=5000)
):
    stats = aggregate(df)
    return dict(
        summary=stats,
        cities=grouped(df, "city"),
        timeline=timeline(df),
        avoided_kg=stats[REN] * factor if factor and stats[REN] is not None else None,
        factor=factor,
        source="User scenario, kg CO2 displaced per renewable MWh"
        if factor
        else "No displacement factor supplied",
    )
