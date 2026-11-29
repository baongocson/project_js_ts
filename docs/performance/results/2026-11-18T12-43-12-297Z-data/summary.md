# Kết quả k6 — data

Thời điểm UTC: 2026-11-18T12:45:07.544Z

Kết luận threshold: **ĐẠT**. Phạm vi môi trường xem metadata.json và hướng dẫn.

| Tác vụ | Mẫu hợp lệ | p50 ms | p95 ms | min ms | max ms | Mục tiêu p95 ms |
| --- | --- | --- | --- | --- | --- | --- |
| import_e2e | 20 | 1478.00 | 3611.20 | 763.00 | 3615.00 | 10000 |
| rows | 20 | 650.00 | 1460.25 | 199.00 | 1636.00 | 2000 |
| rows_filter | 20 | 780.00 | 1472.00 | 195.00 | 1510.00 | 2000 |
| summary | 20 | 886.50 | 2361.50 | 252.00 | 2542.00 | 3000 |
| distribution | 20 | 742.50 | 2206.85 | 184.00 | 2793.00 | 3000 |
| correlation | 20 | 1160.00 | 2950.80 | 339.00 | 3023.00 | 3000 |
| points3d | 20 | 879.50 | 2651.35 | 319.00 | 2848.00 | 3000 |
| preview | 20 | 1644.50 | 2007.65 | 1216.00 | 2248.00 | 10000 |
| tfidf | 20 | 3330.00 | 6280.75 | 2196.00 | 6390.00 | 30000 |
| one_hot | 20 | 2238.50 | 2689.65 | 1857.00 | 2968.00 | 30000 |
| apply | 20 | 86.50 | 845.15 | 55.00 | 1019.00 | 5000 |
| restore | 20 | 1942.00 | 2235.00 | 675.00 | 2235.00 | 5000 |

Lỗi đo: 0.000%. Iterations hoàn tất: 20. Dropped iterations: 0.

Threshold không đạt: không có.

| HTTP status (0 = transport error) | Số request đo |
| --- | --- |
| 429 | 0 |
| 409 | 0 |
| 201 | 120 |
| 413 | 0 |
| 404 | 0 |
| 400 | 0 |
| 0 | 0 |
| 403 | 0 |
| 503 | 0 |
| 500 | 0 |
| 410 | 0 |
| 401 | 0 |
| 200 | 120 |

Import đo end-to-end, gồm upload, không tách chính xác thời điểm backend nhận đủ file. Các p95 bao gồm cả mẫu lỗi; số mẫu hợp lệ hiển thị riêng. Không đo LCP/CLS/FPS, backup/RPO/RTO hoặc chất lượng AI.
