# Báo cáo kiểm tra và triển khai Nginx — Dashboard 3D

Ngày kiểm tra: 18/11/2026 (Asia/Saigon). Phạm vi thực tế: Docker Desktop Linux containers trên máy local. Chưa triển khai Internet, chưa cấu hình domain/VPS/chứng chỉ công khai và chưa mở firewall/router.

## 1. Khảo sát ban đầu

Đã đọc README, `docs/docker.md`, Dockerfile, hai file Compose hiện có, `scripts/init-docker.ps1`, Caddyfile, cấu hình môi trường backend, router React và smoke script.

- Ban đầu **chưa có Nginx**: target `web` dùng `caddy:2-alpine`, chạy Caddy trong Docker. HTTPS local do Caddy cấp từ CA nội bộ.
- Host `127.0.0.1:8443` ánh xạ tới HTTPS `443` trong container; `127.0.0.1:18080` tới HTTP `80` để redirect. Không có host binding cổng 80 hoặc binding Internet trong Compose.
- Backend NestJS nghe `0.0.0.0:3000` bên trong Docker, prefix `/api/v1`. MongoDB `27017`, replica set `rs0`; cả hai không publish cổng host. Ollama tùy chọn cũng không publish.
- Backend dùng `mongodb://mongo:27017/dashboard_3d?replicaSet=rs0`, không dùng Atlas. `db-init` provision/verify schema trước khi backend phục vụ. Không đọc hoặc đưa credentials Atlas vào báo cáo/image.
- React build với `VITE_API_BASE_URL=/api/v1`, cùng origin với API; Node development vẫn dùng Vite `5173` và backend `3000` trên loopback.
- Chưa có cấu hình production riêng. Khi khảo sát, backend/web/mongo đều dừng; `db-init` đã kết thúc mã 0.

## 2. Kiến trúc sau thay đổi

Tái sử dụng service `web`, thay Caddy bằng Nginx. Không tạo thêm web server song song, không sửa chức năng Frontend/Backend.

```mermaid
flowchart LR
    U[Người dùng] -->|HTTPS TCP 443 production / localhost 8443 local| N[Nginx trong service web:443]
    N -->|GET trang và assets| F[React build tĩnh trong cùng container web]
    N -->|/api/* giữ nguyên URI, HTTP nội bộ| B[NestJS backend:3000]
    B -->|MongoDB driver, replica set rs0| M[(MongoDB mongo:27017)]
    M -->|Kết quả truy vấn| B
    B -->|JSON / cookie Secure| N
    F -->|HTML / JS / CSS| N
    N -->|HTTPS response| U
```

Frontend là file tĩnh **trong container Nginx**, không có container frontend riêng. TLS kết thúc tại Nginx; chặng Nginx–backend–MongoDB chạy trong mạng Compose. Client không kết nối MongoDB trực tiếp.

Nginx dùng `try_files $uri $uri/ /index.html` để React Router xử lý URL khi truy cập trực tiếp/refresh. `location /api/` proxy sang `http://backend:3000` không có dấu `/` cuối nên giữ nguyên `/api/v1/...`. API 404 vẫn là phản hồi backend, không bị chuyển thành HTML. Giữ Host có cổng local, gửi thông tin proxy, timeout đọc 180 giây cho xử lý/AI và giới hạn body 20 MiB, lớn hơn giới hạn CSV 16.000.000 byte của backend.

Backend hiện không trust proxy headers; không thay đổi chính sách này. Rate limit auth theo IP có thể gom các client vào IP Nginx; cần đánh giá cấu hình trusted proxy chính xác khi vận hành nhiều người dùng. Không tự bật trust proxy toàn cục.

## 3. Cấu hình và khởi chạy local

```powershell
powershell -NoProfile -ExecutionPolicy Bypass -File scripts/init-docker.ps1
docker compose up -d --build --wait --wait-timeout 180
```

Mở **https://localhost:8443**. Script init giữ nguyên `.env.docker` nếu đã có; không thay khóa hoặc tài khoản. Nginx chạy từ target `web` của Dockerfile, entrypoint image chính thức render template bằng envsubst. `NGINX_ENVSUBST_FILTER` chỉ cho thay biến `NGINX_*`, giữ các biến runtime Nginx như `$uri`, `$http_host`.

| Thành phần | Local | Production |
| --- | --- | --- |
| HTTPS Nginx | `127.0.0.1:8443 → 443/tcp` | `443 → 443/tcp` |
| HTTP redirect Nginx | `127.0.0.1:18080 → 80/tcp` | Không publish |
| Backend | Chỉ `backend:3000` nội bộ | Như local |
| MongoDB | Chỉ `mongo:27017` nội bộ | Như local |
| Ollama tùy chọn | Chỉ `ollama:11434` nội bộ | Như local |

Cổng 8443 là lựa chọn host cho local, vẫn chuyển vào cổng HTTPS chuẩn 443 của Nginx. Production dùng cổng 443 chuẩn, không cần thêm cổng vào URL. Cổng 80 trong container chỉ redirect cho local; production không có binding host 80 hay 18080. `EXPOSE` trong image không tự publish cổng.

Local tạo chứng chỉ tự ký SAN `localhost`, `127.0.0.1`, `::1`, hạn 365 ngày, chỉ khi cả certificate và key chưa tồn tại. Cặp có sẵn không bị ghi đè; thiếu một file sẽ báo lỗi. Chứng chỉ mới nằm trong `nginx-certs`, khác CA Caddy cũ nên có thể cần tin cậy lại trong Windows để browser/service worker không cảnh báo.

```powershell
docker compose cp web:/etc/nginx/tls/fullchain.pem ./docker/local-nginx.crt
# Tùy chọn: xem kỹ rồi import chứng chỉ localhost này vào Trusted Root
# của current user qua giao diện quản lý certificate Windows.
node scripts/check-nginx.mjs
```

Script kiểm tra chỉ đọc: xác minh TLS/hostname bằng chứng chỉ xuất ra, kiểm health/DB/API, render login/assets và reload. Browser test dùng context riêng bỏ cảnh báo TLS, sau bước TLS nghiêm ngặt của Node; không thay trust store của hệ thống. Có thể đặt `DOCKER_SMOKE_CHANNEL=msedge` hoặc `chrome` nếu không có Chromium Playwright. Không chạy smoke script tạo tài khoản để đối chiếu dữ liệu cũ trong lần nghiệm thu này.

Các volume `mongo-data`, `originals`, `caddy-data`, `caddy-config` vẫn được giữ; Caddy volumes không còn được web mount. Không xóa volume, không reset DB, không thay `.env.docker`. Giữ project name `dashboard-3d` và volume name khi cập nhật; đổi project name sẽ chọn bộ volume khác. Khi khởi động backend, Compose đã chạy lại dependency `db-init` thành công; hash dữ liệu sau đó không đổi.

## 4. Chuẩn bị production trên server

Chỉ là quy trình triển khai, chưa thực hiện trên Internet. Cần server Docker/Compose >= 2.24.4, domain do người triển khai quản lý, DNS đúng IP và certificate hợp lệ. Không dùng certificate localhost cho domain công khai.

1. Sao lưu MongoDB bằng công cụ phù hợp replica set và sao lưu volume CSV `originals` trước khi chuyển server. Bảo vệ bản sao `.env.docker`; không chạy init để thay secret đang dùng. Không đổi volume khi cập nhật máy đang có dữ liệu.
2. Cấu hình DNS A (và AAAA nếu dùng IPv6) tới server. Đặt `APP_DOMAIN` thành hostname thuần, không có scheme, path hoặc port. Không đưa mật khẩu/token vào biến frontend.
3. Lấy certificate từ CA công khai. Chọn **DNS-01** vì không cần mở 80: dùng ACME client với plugin của nhà cung cấp DNS, giữ credentials ngoài repo với quyền tối thiểu. Có thể cấp thủ công trên server bằng `certbot certonly --manual --preferred-challenges dns -d "$APP_DOMAIN"`; làm theo TXT challenge. Chế độ manual cần thao tác lại khi gia hạn trừ khi cấu hình auth hook; để tự động nên dùng DNS plugin.
4. `TLS_CERT_DIR` là đường dẫn tuyệt đối tới thư mục chứa `fullchain.pem` và `privkey.pem` thật (không phải symlink tới file ngoài thư mục mount). Bảo vệ thư mục/key, chỉ root/người vận hành được đọc. Mount cả thư mục read-only để lần đổi file certificate có hiệu lực khi reload. Không copy certificate/key vào image hoặc Git.
5. Giữ nguyên `.env.docker` khi chuyển hệ thống có dữ liệu. Với server Linux hoàn toàn mới có thể tạo secret một lần: `umask 077; printf 'AUTH_ACCESS_TOKEN_SECRET=%s\n' "$(openssl rand -hex 48)" > .env.docker` **chỉ khi file chưa tồn tại**. Không chạy lệnh này để ghi đè cấu hình đang có.
6. Xuất hai biến rồi kiểm tra và khởi chạy trên server:

```bash
# Giá trị lấy từ domain và đường dẫn thực tế của người triển khai.
export APP_DOMAIN="$YOUR_PUBLIC_HOSTNAME"
export TLS_CERT_DIR="$YOUR_ABSOLUTE_CERTIFICATE_DIRECTORY"
docker compose -f compose.yaml -f compose.production.yaml config --quiet
docker compose -f compose.yaml -f compose.production.yaml up -d --build --wait --wait-timeout 180
docker compose -f compose.yaml -f compose.production.yaml exec -T web nginx -t
docker compose -f compose.yaml -f compose.production.yaml ps -a
curl --fail "https://$APP_DOMAIN/api/v1/health"
```

Không dùng `curl -k` khi nghiệm thu certificate production. Luôn dùng cùng hai file và biến môi trường khi quản lý production; dùng `compose.yaml` đơn lẻ sẽ quay về cấu hình local. Nếu cần AI thêm `--profile ai` và `-f compose.ai.yaml` sau hai file trên; tăng wait timeout khi tải model.

`compose.production.yaml` dùng `ports: !override` thay toàn bộ binding local bằng đúng `443:443`; volume chứng chỉ cũng được thay bằng bind mount read-only. `TLS_MODE=production` không tạo certificate, thiếu certificate/key sẽ dừng. Cần tự xác minh chain CA, hostname và hạn dùng của certificate thật; startup không phải bằng chứng certificate được CA công khai tin cậy.

### Firewall và kiểm tra từ Internet

- Ở security group/firewall nhà cung cấp: cho inbound TCP 443 tới server; cổng quản trị chỉ từ IP quản trị cần thiết. Không allow 80, 18080, 8443, 3000, 27017 hoặc 11434. Áp dụng tương tự cho IPv6 nếu có AAAA.
- Ở host: giữ quyền truy cập quản trị trước khi thay firewall; áp dụng chính sách tương ứng cho traffic Docker forward bằng cơ chế phù hợp backend firewall của Docker (ví dụ `DOCKER-USER` với iptables). Không chỉ dựa vào UFW: port Docker publish có thể đi qua đường forward và bỏ qua luật UFW thông thường. Không tự chạy lệnh firewall/router trong lần làm việc này.
- Từ máy bên ngoài, xác minh `https://domain` và health hoạt động với certificate tin cậy; kiểm tra 80 và các cổng nội bộ bị chặn; kiểm tra cả IPv4/IPv6 thực tế. HTTP không có redirect công khai vì cổng 80 đóng, người dùng phải dùng HTTPS.
- MongoDB hiện không bật authentication. Cấu hình đáp ứng yêu cầu không publish DB; trước vận hành dữ liệu thực cần đánh giá quyền mạng, xác thực MongoDB, backup/restore và giám sát. Không tự bật auth trên DB cũ vì cần kế hoạch chuyển đổi credentials và replica keyfile.

### Gia hạn TLS

Cấu hình DNS plugin/ACME renew theo hướng dẫn nhà cung cấp, không mở 80 cho HTTP-01. Deploy hook cập nhật cặp PEM vào `TLS_CERT_DIR`, giữ quyền truy cập key rồi chạy:

```bash
docker compose -f compose.yaml -f compose.production.yaml exec -T web nginx -t && \
docker compose -f compose.yaml -f compose.production.yaml exec -T web nginx -s reload
```

Chỉ reload khi kiểm tra thành công. Theo dõi lỗi renew và hạn certificate; việc gia hạn tự động chưa được cấu hình/kiểm thử tại local.

## 5. Kết quả kiểm thử thực tế

| Kiểm tra | Kết quả ngày 18/11/2026 |
| --- | --- |
| Docker | Engine client 29.1.3; Compose 2.40.3; truy cập engine cần quyền ngoài sandbox |
| Compose local / production / production + AI | `config --quiet` thành công; production dùng hostname và đường dẫn giả chỉ để parse, không publish |
| Build Docker web | Thành công; build cả backend và React trong build stage; image thực tế Nginx 1.30.6 |
| Nginx local | `nginx -t` thành công |
| Nginx template production | `nginx -t` thành công trong container tạm không publish, dùng volume certificate local **chỉ để test cú pháp**; không chứng minh certificate production |
| Trạng thái | mongo, backend, web healthy; db-init exit 0 |
| HTTPS local | TLS chain và hostname xác minh với PEM local; SAN localhost/loopback, hạn 18/11/2026–18/11/2027 |
| Browser frontend | Chromium render nút đăng nhập, tải JS/CSS 200, không pageerror |
| React Router refresh | `/login` truy cập trực tiếp và reload đều HTTP 200, form hiển thị |
| API qua Nginx | health 200, `database: connected`, server nginx; protected projects 401, API không tồn tại 404 |
| HTTP local | `http://localhost:18080/login` trả 308 sang `https://localhost:8443/login` |
| Cổng thực tế | web chỉ bind 127.0.0.1:8443 và 127.0.0.1:18080; backend/mongo PortBindings rỗng |
| Dữ liệu cũ | Cùng volume mongo-data; dbHash toàn DB trước/sau `5318bf9b841aacec88060fe0dd156609`, hash từng collection và số bản ghi giống nhau |
| Số bản ghi | 12 collections; users/projects/workspaces/authSessions/idempotencyRecords mỗi collection 1; các collection còn lại 0, trước/sau như nhau |
| Chất lượng thay đổi | ESLint script kiểm tra và `git diff --check` thành công |

Healthcheck ban đầu dùng localhost bị phân giải sang IPv6 trong container; đã sửa sang `https://127.0.0.1/api/v1/health` và kiểm lại healthy. Không xóa hoặc tải lên CSV, không đăng ký/đăng nhập tài khoản, không chạy mutation API. Hash MongoDB chứng minh nội dung DB trong phạm vi kiểm tra; không phải thử nghiệm đầy đủ chức năng upload hay xác thực người dùng. Volume originals được giữ nguyên, không xóa/ghi file trong đó.

## 6. Yêu cầu đáp ứng và giới hạn

Đã có Nginx thật trong Docker, HTTPS local 8443, React SPA fallback, API proxy và DB healthy; chuẩn bị production chỉ publish 443, không publish backend/DB/80, domain/certificate cấu hình ngoài mã nguồn, tài liệu firewall và TLS renew. Không cần cài Nginx trên Windows; Docker Desktop hiện đã có. Chỉ cần Node/Playwright hoặc browser channel nếu muốn tự chạy kiểm tra browser.

Chưa xác minh: deploy Internet, DNS thật, certificate CA công khai, firewall/router bên ngoài, gia hạn tự động, AI inference, đăng nhập/upload dữ liệu qua Nginx trong lần kiểm tra chỉ đọc này. Chưa tuyên bố môi trường production đã hoạt động hoặc đã hoàn tất hardening. Không có domain/VPS/certificate được cung cấp nên dừng ở cấu hình và hướng dẫn.

## 7. File thay đổi

- `Dockerfile`, `compose.yaml`: thay service web bằng Nginx, TLS local, healthcheck IPv4.
- `docker/nginx/default.conf.template`, `docker/nginx/15-local-tls.sh`: static SPA, API proxy, HTTPS và khởi tạo TLS chỉ local.
- `compose.production.yaml`: origin/domain, certificate mount và duy nhất port 443.
- `.gitignore`, `.dockerignore`: tránh đưa TLS local/public key material vào Git/build context.
- `scripts/check-nginx.mjs`: kiểm thử local chỉ đọc.
- `README.md`, `docs/docker.md`, tài liệu này: hướng dẫn và bằng chứng nghiệm thu.

`scripts/init-docker.ps1` giữ nguyên. Caddyfile cũ giữ làm tham chiếu, Dockerfile không còn nạp. Thư mục `docs/slide/` đã có từ trước, không thuộc thay đổi này.

## Tài liệu chính thức tham chiếu

- [Nginx proxy_pass và proxy headers](https://nginx.org/en/docs/http/ngx_http_proxy_module.html).
- [Nginx TLS certificate/protocols](https://nginx.org/en/docs/http/ngx_http_ssl_module.html).
- [Docker Compose merge và !override, yêu cầu phiên bản](https://docs.docker.com/reference/compose-file/merge/).
- [Docker và firewall, giới hạn UFW](https://docs.docker.com/engine/network/packet-filtering-firewalls/).
- [Let's Encrypt challenge types: DNS-01 và HTTP-01](https://letsencrypt.org/docs/challenge-types/).
