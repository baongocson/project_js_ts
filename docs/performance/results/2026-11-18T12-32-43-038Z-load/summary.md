# Kết quả k6 — load

Thời điểm UTC: 2026-11-18T12:43:05.658Z

Kết luận threshold: **KHÔNG ĐẠT**. Phạm vi môi trường xem metadata.json và hướng dẫn.

| Tác vụ | Mẫu hợp lệ | p50 ms | p95 ms | min ms | max ms | Mục tiêu p95 ms |
| --- | --- | --- | --- | --- | --- | --- |
| me | 1129 | 44.00 | 277.60 | 1.00 | 1551.00 | 1000 |
| projects | 1129 | 11.00 | 425.20 | 4.00 | 1455.00 | 1000 |
| project | 1129 | 177.00 | 1011.00 | 122.00 | 2084.00 | 1000 |
| workspace | 1129 | 264.00 | 1060.60 | 152.00 | 2312.00 | 1000 |
| history | 1128 | 51.00 | 290.30 | 4.00 | 1280.00 | 1000 |

Lỗi đo: 0.000%. Iterations hoàn tất: 5644. Dropped iterations: 357.

Threshold không đạt: perf_duration{op:workspace}: p(95)<=1000; perf_completed: count>=6000; perf_duration{op:project}: p(95)<=1000; dropped_iterations: count==0.

| HTTP status (0 = transport error) | Số request đo |
| --- | --- |
| 201 | 0 |
| 429 | 0 |
| 403 | 0 |
| 413 | 0 |
| 200 | 5644 |
| 410 | 0 |
| 409 | 0 |
| 400 | 0 |
| 401 | 0 |
| 500 | 0 |
| 0 | 0 |
| 404 | 0 |
| 503 | 0 |

Import đo end-to-end, gồm upload, không tách chính xác thời điểm backend nhận đủ file. Các p95 bao gồm cả mẫu lỗi; số mẫu hợp lệ hiển thị riêng. Không đo LCP/CLS/FPS, backup/RPO/RTO hoặc chất lượng AI.
