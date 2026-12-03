# Hướng Dẫn Triển Khai FinGuard AI Lên AWS Production

> **Kiến trúc triển khai (Phương án A — Tối ưu chi phí ~\$30–\$50/tháng):**
> **AWS EC2** (`t3.small`/`t3.medium`, Ubuntu 24.04 + Docker Compose + **Caddy** tự cấp SSL HTTPS) + **AWS RDS PostgreSQL 17** (`db.t4g.micro`, Private Subnet, Backup tự động hàng ngày) + **Amazon ECR** + **GitHub Actions CI/CD**.

---

## 1. Khởi Tạo Hạ Tầng Trên AWS Console (`ap-southeast-1` — Singapore)

### Bước 1: Tạo AWS RDS PostgreSQL 17
1. Vào **Amazon RDS → Create database → Standard create → PostgreSQL 17**.
2. Template: **Free tier** hoặc **Dev/Test** (`db.t4g.micro`, 20GB GP3, bật **Automated backups = 7 ngày**).
3. Đặt DB identifier: `finguard-prod`, Database name: `finguard_db`, Username: `finguard_prod_admin`, Password mạnh.
4. Connectivity: **Public access = No**; tạo Security Group `finguard-rds-sg` **chỉ mở cổng `5432` từ Security Group của EC2** (`finguard-ec2-sg`).
5. Lưu lại **RDS Endpoint** (vd: `finguard-prod.xxxx.ap-southeast-1.rds.amazonaws.com`).

### Bước 2: Tạo Máy Chủ AWS EC2
1. Vào **EC2 → Launch instance**: Ubuntu Server 24.04 LTS, loại **`t3.small`** (2 vCPU, 2GB RAM) hoặc **`t3.medium`** (khuyên dùng nếu chạy build Docker trực tiếp trên EC2), ổ đĩa **30GB gp3**.
2. Gắn **Elastic IP** cố định cho EC2 và trỏ bản ghi DNS **A record** của domain (vd: `finguard.yourdomain.com`) về Elastic IP này.
3. Security Group `finguard-ec2-sg` chỉ mở đúng 3 cổng:
   - `22` (SSH — giới hạn IP quản trị hoặc dùng AWS SSM Session Manager)
   - `80` (HTTP — Caddy tự chuyển hướng sang HTTPS & xác thực Let's Encrypt)
   - `443` (HTTPS — truy cập người dùng)
   - **Tuyệt đối KHÔNG mở cổng `3000`, `4000`, `8000`, `5432` ra `0.0.0.0/0`.**

### Bước 3: Tạo 3 Repository Amazon ECR (nếu dùng CI/CD tự động)
Tạo 3 private repo trên **Amazon ECR** (region `ap-southeast-1`):
- `finguard-backend`
- `finguard-ai-engine`
- `finguard-frontend`

---

## 2. Cài Đặt Lần Đầu Trên Máy Chủ EC2

SSH vào EC2 và chạy:

```bash
# 1. Cài Docker Engine + Docker Compose plugin + AWS CLI
sudo apt-get update && sudo apt-get install -y ca-certificates curl git unzip
curl -fsSL https://get.docker.com | sudo sh
sudo usermod -aG docker $USER
newgrp docker

# 2. Clone mã nguồn vào /opt/finguard
sudo mkdir -p /opt/finguard && sudo chown $USER:$USER /opt/finguard
git clone https://github.com/QCuong-SW/finguard_ai_momohackathon2026.git /opt/finguard
cd /opt/finguard

# 3. Tạo file .env.production từ template và sinh secret ngẫu nhiên
cp .env.production.example .env.production
openssl rand -hex 32   # dùng cho JWT_SECRET
openssl rand -hex 32   # dùng cho INTERNAL_API_KEY
nano .env.production   # điền APP_DOMAIN, CORS_ORIGINS, GEMINI_API_KEY, POSTGRES_*
chmod 600 .env.production

# 4. Build & chạy toàn bộ stack (Backend sẽ tự chạy TypeORM Migrations lên AWS RDS!)
docker compose -f docker-compose.prod.yml --env-file .env.production up -d --build
```

---

## 3. Kiểm Tra Nghiệm Thu Sau Khi Deploy

```bash
# Xem trạng thái healthy của 4 container (caddy, frontend, backend, ai_engine)
docker compose -f docker-compose.prod.yml ps

# Kiểm tra Health Check thật (DB + AI Engine) qua HTTPS
curl -fsS https://finguard.yourdomain.com/api/v1/health
# Kết quả chuẩn: {"status":"ok","db":"up","ai_engine":"up","storage_mode":"postgres",...}

# Kiểm tra Swagger đã tắt trên Production (phải trả 404)
curl -I https://finguard.yourdomain.com/api/docs

# Kiểm tra JWT Guard chặn request chưa đăng nhập (phải trả 401)
curl -I https://finguard.yourdomain.com/api/v1/scam/history
```

---

## 4. Bật Tự Động Deploy Qua GitHub Actions

Trong **GitHub Repo → Settings → Secrets and variables → Actions**:
- **Variables:**
  - `AWS_DEPLOY_ENABLED` = `true`
  - `AWS_REGION` = `ap-southeast-1`
- **Secrets:**
  - `AWS_ACCESS_KEY_ID`, `AWS_SECRET_ACCESS_KEY` (IAM user có quyền push ECR)
  - `EC2_HOST` (Elastic IP hoặc domain)
  - `EC2_USER` (`ubuntu`)
  - `EC2_SSH_KEY` (private key SSH `.pem`)

Từ đó trở đi, mỗi lần merge/push lên nhánh `main`, workflow [deploy-aws.yml](../.github/workflows/deploy-aws.yml) sẽ tự động chạy đủ bộ Unit + E2E test → build & push image lên ECR → deploy lên EC2 không mất dữ liệu.

---

## 5. Rollback Nhanh Khi Có Sự Cố

```bash
cd /opt/finguard
# Quay về commit/tag image ổn định trước đó trên ECR:
IMAGE_TAG=<previous_git_sha> docker compose -f docker-compose.prod.yml --env-file .env.production up -d
# Hoặc revert 1 bước migration nếu cần:
docker compose -f docker-compose.prod.yml exec backend npm run migration:revert
```
