import numpy as np


def evaluate_metrics(actual, predicted):
    a, b = np.asarray(actual, dtype=float), np.asarray(predicted, dtype=float)
    if a.shape != b.shape or not a.size or not np.isfinite([a, b]).all():
        raise ValueError("Expected matching finite readings")
    errors = np.abs(a - b)
    nz = a != 0
    return dict(
        mae=float(errors.mean()),
        rmse=float(np.sqrt(np.mean(errors**2))),
        mape=float(np.mean(errors[nz] / np.abs(a[nz])) * 100) if nz.any() else None,
        mape_samples=int(nz.sum()),
    )
