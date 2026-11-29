# Chạy Dashboard 3D bằng Docker

Yêu cầu Docker Desktop đang chạy Linux containers. Các lệnh dưới đây chạy tại thư mục gốc dự án. Không cần cài Node.js hoặc MongoDB trên máy host.

## Khởi động

```powershell
powershell -NoProfile -ExecutionPolicy Bypass -File scripts/init-docker.ps1
docker compose up -d --build --wait --wait-timeout 180
```

Mở **https://localhost:8443**. HTTP http://localhost:18080 chuyển sang địa chỉ HTTPS này. Nginx tiếp nhận HTTPS, phục vụ React và proxy API về backend. Container tự tạo chứng chỉ tự ký cho localhost; trình duyệt sẽ cảnh báo cho đến khi máy tin cậy chứng chỉ này. Chứng chỉ Nginx mới độc lập với CA Caddy cũ. Chỉ tiếp tục cảnh báo khi đang truy cập localhost của chính bạn. Cookie đăng nhập vẫn giữ Secure/HttpOnly. Để dùng service worker/offline đầy đủ, cần tin cậy chứng chỉ local trong hệ điều hành và khởi động lại trình duyệt.

Xuất chứng chỉ localhost để kiểm tra và cài thủ công vào kho Trusted Root Certification Authorities của người dùng Windows nếu muốn:

```powershell
docker compose cp web:/etc/nginx/tls/fullchain.pem ./docker/local-nginx.crt
```

Đây là chứng chỉ phát triển cục bộ, hạn 365 ngày; không dùng cho website Internet. Chứng chỉ/khóa nằm trong volume `nginx-certs`, được giữ nguyên khi restart. Không commit khóa riêng hoặc secret. CA và volume Caddy cũ được giữ lại nhưng Nginx không sử dụng. Khi chứng chỉ local hết hạn, tạo cặp mới cho localhost và thay hai file trong volume (không xóa volume dữ liệu), chạy `nginx -t` rồi reload, sau đó tin cậy lại chứng chỉ mới.

Lần đầu MongoDB tự tạo replica set `rs0`; dịch vụ `db-init` tạo và kiểm tra 12 collection/validator cùng index trước khi backend chạy. `db-init` kết thúc với mã 0 là bình thường. Database này **mới và độc lập với Atlas**: hãy đăng ký tài khoản mới. Không nhập credentials từ `backend/.env` hoặc `atlas-credentials.env` vào image.

`.env.docker` chứa khóa xác thực ngẫu nhiên, do script tạo và Git/Docker bỏ qua. Script giữ nguyên file nếu đã có. Giữ file này khi restart để không làm mất hiệu lực phiên đăng nhập. Không gửi file này cho người khác.

## AI Ollama tùy chọn

Bản mặc định tắt gợi ý AI; các chức năng xử lý thủ công vẫn hoạt động. Muốn chạy cả Ollama và tự tải `qwen3:4b`:

```powershell
docker compose --profile ai -f compose.yaml -f compose.ai.yaml up -d --build --wait --wait-timeout 1800
```

Lần đầu tải model vài GB, cần Internet và đủ RAM/dung lượng. Backend chỉ bật AI sau khi `ollama-init` tải thành công; nếu tải lỗi, xem `docker compose --profile ai logs ollama-init`. Đây là cấu hình CPU; chưa cấu hình GPU. Kho model giữ trong volume `ollama-data`. Khi quản lý bản AI, tiếp tục dùng cùng `--profile ai -f compose.yaml -f compose.ai.yaml` trong các lệnh Compose. Bộ mặc định đã chạy thử riêng; việc tải model và tốc độ inference phải kiểm tra trên máy triển khai.

`AI_OLLAMA_ALLOWED_HOSTS=ollama` cho phép đúng hostname nội bộ này. URL/model chỉ lấy từ cấu hình backend, không từ request của trình duyệt. Ollama và MongoDB không có cổng public.

## Quản lý

Kiểm tra trình duyệt sau khi khởi động (cần dependency npm và Chromium của Playwright hoặc Chrome/Edge đã cài):

```powershell
$env:DOCKER_SMOKE_CHANNEL = 'msedge' # hoặc chrome; bỏ biến để dùng Chromium của Playwright
node scripts/smoke-docker.mjs
```

Script chỉ truy cập localhost:8443, bỏ qua chứng chỉ tự ký trong context kiểm thử, tạo tài khoản/project/CSV tạm và xóa qua API sau khi kiểm tra.

```powershell
docker compose ps -a
docker compose logs --tail 100 backend web db-init
docker compose stop
docker compose start
# Khi cập nhật source:
docker compose up -d --build --wait --wait-timeout 180
# Gỡ container nhưng giữ dữ liệu:
docker compose down
```

Volume `mongo-data` lưu database; `originals` lưu CSV gốc; `nginx-certs` lưu chứng chỉ Nginx local; `caddy-data`/`caddy-config` giữ dữ liệu Caddy cũ; `ollama-data` lưu model. `docker compose down -v` sẽ xóa dữ liệu trong các volume của cấu hình đang dùng; không dùng nếu muốn giữ dữ liệu. Cần backup cả MongoDB và CSV gốc trước khi di chuyển máy.

## Triển khai Internet bằng Nginx

Dùng `compose.yaml` cùng `compose.production.yaml` (Docker Compose >= 2.24.4). Production chỉ publish `443:443`, bỏ toàn bộ binding local `8443`/`18080`; backend, MongoDB và Ollama không publish. `APP_DOMAIN` cấu hình hostname và origin, `TLS_CERT_DIR` trỏ tới thư mục chứng chỉ CA công khai gồm `fullchain.pem` và `privkey.pem`. Production không tự tạo chứng chỉ.

Xem [báo cáo và quy trình triển khai Nginx](nginx-deployment-report.md) để cấu hình DNS, chứng chỉ DNS-01, firewall, gia hạn TLS và kiểm tra. Chưa triển khai Internet. MongoDB hiện không có authentication, chỉ dùng mạng Docker riêng; trước vận hành thực tế cần đánh giá thêm xác thực DB, backup, rate limit và tài nguyên.
