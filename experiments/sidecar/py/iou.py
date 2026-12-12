"""IoU of a predicted mask PNG against the ground-truth mask PNG (both thresholded at 128)."""
import json, sys
import numpy as np
import pngio

pairs = json.loads(sys.argv[1])  # [[pred, gt], ...]
res = []
for pred, gt in pairs:
    a = pngio.read(pred)[:, :, 0] >= 128; b = pngio.read(gt)[:, :, 0] >= 128
    res.append(round(float((a & b).sum() / max(1, (a | b).sum())), 4))
print(json.dumps(res))
