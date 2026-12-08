import pandas as pd
from fastapi.responses import StreamingResponse
import io

def generate_csv_response(df: pd.DataFrame, filename="report.csv"):
    stream = io.StringIO()
    df.to_csv(stream, index=False)
    stream.seek(0)
    return StreamingResponse(iter([stream.getvalue()]), media_type="text/csv", headers={"Content-Disposition": f"attachment; filename={filename}"})
