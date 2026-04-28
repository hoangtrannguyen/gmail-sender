# SendEmail Tool — Gửi Gmail Hàng Loạt

Công cụ gửi email Gmail hàng loạt với quản lý danh bạ, mẫu email, chiến dịch và lập lịch. Không cần server — chạy local trên máy tính của bạn.

---

## Mục lục

1. [Yêu cầu](#1-yêu-cầu)
2. [Cài đặt](#2-cài-đặt)
3. [Cấu hình Gmail](#3-cấu-hình-gmail)
4. [Cấu hình bảo mật](#4-cấu-hình-bảo-mật)
5. [Chạy tool](#5-chạy-tool)
6. [Hướng dẫn sử dụng](#6-hướng-dẫn-sử-dụng)
7. [Giới hạn Gmail SMTP](#7-giới-hạn-gmail-smtp)
8. [Cấu trúc project](#8-cấu-trúc-project)
9. [Các lệnh hữu ích](#9-các-lệnh-hữu-í-ch)
10. [Backup & Khôi phục](#10-backup--khôi-phục)

---

## 1. Yêu cầu

- **Node.js** phiên bản 18 trở lên — [Tải tại đây](https://nodejs.org/)
- **Tài khoản Gmail** có bật Xác minh 2 bước
- **Windows / macOS / Linux** — đều chạy được

Kiểm tra Node.js đã cài đặt chưa:

```bash
node --version
```

---

## 2. Cài đặt

Mở terminal (cmd, PowerShell hoặc Git Bash) và chạy:

```bash
# Di chuyển vào thư mục dự án
cd d:/SendEmail

# Cài đặt thư viện
npm install
```

Sau khi cài xong, copy file cấu hình:

```bash
copy .env.example .env
```

---

## 3. Cấu hình Gmail

### Bước 1: Bật Xác minh 2 bước

1. Truy cập: https://myaccount.google.com/security
2. Cuộn xuống mục **"Xác minh 2 bước"**
3. Bật lên — Gmail sẽ yêu cầu bạn xác minh bằng điện thoại

> **Lưu ý:** Không bật 2FA thì không tạo được App Password.

### Bước 2: Tạo App Password

1. Truy cập: https://myaccount.google.com/apppasswords
2. Chọn app: **"Khác (Tên tùy chọn)"**
3. Đặt tên: `SendEmail Tool`
4. Click **Tạo** — Google sẽ hiển thị 16 ký tự

```
Ví dụ: aaaa bbbb cccc dddd
```

5. Copy 16 ký tự đó (không có dấu cách)

### Bước 3: Cập nhật file `.env`

Mở file `.env` trong thư mục `d:/SendEmail`, chỉnh sửa:

```
GMAIL_EMAIL=email-cua-ban@gmail.com
GMAIL_APP_PASSWORD=aaaa-bbbb-cccc-dddd
```

---

## 4. Cấu hình bảo mật

Mở terminal và chạy từng lệnh bên dưới:

### 4.1 Tạo ENCRYPTION_KEY

```bash
node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"
```

Output sẽ là chuỗi 64 ký tự hex. Copy vào `.env`:

```
ENCRYPTION_KEY=chuỗi-64-ký-tự-ở-đây
```

### 4.2 Tạo APP_PASSWORD_HASH (mật khẩu đăng nhập)

```bash
node -e "console.log(require('bcryptjs').hashSync('mat-khau-cua-ban', 10))"
```

> Thay `mat-khau-cua-ban` bằng mật khẩu bạn muốn dùng để đăng nhập web.

Copy kết quả (bắt đầu bằng `$2a$...`) vào `.env`:

```
APP_PASSWORD_HASH=$2a$10$...
```

### 4.3 Tạo SESSION_SECRET

```bash
node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"
```

Copy vào `.env`:

```
SESSION_SECRET=chuỗi-64-ký-tự-ở-đây
```

### File `.env` hoàn chỉnh sẽ có dạng:

```
GMAIL_EMAIL=email-cua-ban@gmail.com
GMAIL_APP_PASSWORD=aaaa-bbbb-cccc-dddd
ENCRYPTION_KEY=abcd1234...64 ký tự
APP_PASSWORD_HASH=$2a$10$...
SESSION_SECRET=efgh5678...64 ký tự
PORT=3000
NODE_ENV=development
```

---

## 5. Chạy tool

```bash
cd d:/SendEmail
npm start
```

Mở trình duyệt và truy cập: **http://localhost:3000**

Nhập mật khẩu đã tạo ở bước 4.2 để đăng nhập.

---

## 6. Hướng dẫn sử dụng

### Bước 1: Cài đặt Gmail

Sau khi đăng nhập lần đầu, vào **Cài đặt** (biểu tượng ⚙️ trong sidebar).

- Nhập địa chỉ Gmail
- Nhập App Password (16 ký tự)
- Click **"Kiểm tra kết nối"** để xác nhận

### Bước 2: Thêm liên hệ

Có 2 cách:

**Cách 1: Thêm thủ công**
- Vào **Danh bạ** → **"+" Thêm liên hệ**
- Điền email, tên, điện thoại, công ty, nhóm

**Cách 2: Import từ CSV**
- Vào **Danh bạ** → **"Import CSV"**
- Kéo thả file CSV vào ô vuông
- File CSV cần có cột `email`, có thể có: `name`, `phone`, `company`, `group`, `notes`
- File phải là **UTF-8** (nếu xuất từ Excel, save as CSV UTF-8)

### Bước 3: Tạo mẫu email

Vào **Mẫu email** → **"+ Tạo mẫu email"**

- Đặt tên mẫu
- Viết tiêu đề (subject), sử dụng biến như `{{ho_ten}}`
- Viết nội dung HTML (dùng thanh công cụ hoặc viết trực tiếp)
- Click **"Lưu"**

Các biến có sẵn:

| Biến | Mô tả |
|---|---|
| `{{ho_ten}}` | Họ và tên người nhận |
| `{{email}}` | Email người nhận |
| `{{dien_thoai}}` | Số điện thoại |
| `{{cong_ty}}` | Công ty |
| `{{nhom}}` | Nhóm liên hệ |
| `{{ngay_gio}}` | Ngày giờ hiện tại |
| `{{campaign_name}}` | Tên chiến dịch |
| `{{sender_name}}` | Tên người gửi |
| `{{#if cong_ty}}...{{/if}}` | Hiển thị nếu có công ty |

### Bước 4: Tạo chiến dịch

Vào **Chiến dịch** → **"+ Tạo chiến dịch"**

- Đặt tên chiến dịch
- Chọn mẫu email (hoặc viết trực tiếp)
- Thiết lập CC / BCC nếu cần
- Điều chỉnh:
  - **Số email/gửi/lần**: 20-50 (mặc định: 50)
  - **Giới hạn/ngày**: 100-200 (mặc định: 200)
  - **Khoảng cách giữa 2 email**: 3000-10000ms (mặc định: 5000ms = 5 giây)

Click **"Lưu"** để tạo chiến dịch, sau đó click **"Gửi"** để bắt đầu.

### Bước 5: Theo dõi tiến độ

- Click **"Log"** trên chiến dịch để xem chi tiết từng email
- **Đang gửi**: refresh trang để cập nhật
- **Tạm dừng** / **Tiếp tục**: dùng khi cần kiểm soát
- **Hủy**: dừng hẳn chiến dịch

### Gửi email đơn

Vào **Gửi đơn** — dùng để gửi 1 email cho 1 người, có thể chọn từ danh bạ hoặc nhập trực tiếp.

---

## 7. Giới hạn Gmail SMTP

| Loại giới hạn | Giá trị | Ghi chú |
|---|---|---|
| Email/ngày | 100-500 | Tài khoản mới: 10-50. Tài khoản cũ, uy tín: lên đến 2000 |
| Email/giây | ~2-3 | Vượt quá → SMTP error 421 |
| Attachment | 25MB/file | Gmail hard limit |

### Khuyến nghị

- **Warm-up**: Bắt đầu với 10-20 email/ngày tuần đầu. Tăng 10-20% mỗi tuần.
- **Khoảng cách**: Để 5-10 giây giữa mỗi email để giảm nguy cơ bị chặn.
- **Nội dung**: Tránh spam trigger words ("FREE", "WIN", "ACT NOW", "Click here").
- **Personalize**: Email có tên người nhận có tỷ lệ inbox cao hơn nhiều.

### Nếu bị lỗi 421

```
"Service not available - try again later"
```

→ Dừng gửi ngay. Chờ 5-10 phút. Giảm batch size và tăng interval. Kiểm tra tài khoản Gmail xem có bị flag không.

---

## 8. Cấu trúc project

```
d:/SendEmail/
├── src/
│   ├── app.js                    # Express server entry point
│   ├── config/
│   │   ├── db.js                 # SQLite database + migration
│   │   └── gmail.js              # Nodemailer + AES-256-GCM mã hóa
│   ├── services/
│   │   ├── emailService.js       # Gửi email: batch, retry, pause/resume
│   │   ├── contactService.js     # CRUD danh bạ + import/export CSV
│   │   ├── templateService.js    # Quản lý mẫu + thay thế biến
│   │   ├── campaignService.js    # Điều phối chiến dịch
│   │   └── schedulerService.js   # Xử lý lịch nền
│   ├── routes/                   # API endpoints
│   ├── middleware/               # Auth, upload, validation
│   └── utils/                    # CSV parser, variable engine, logger
├── public/
│   ├── index.html                # Giao diện SPA
│   ├── css/style.css
│   └── js/app.js
├── temp/attachments/             # File đính kèm tạm thời
├── data.db                       # SQLite database (tự tạo sau khi chạy)
├── .env                          # Cấu hình (không commit)
└── package.json
```

---

## 9. Các lệnh hữu ích

```bash
# Chạy server
npm start

# Chạy với auto-restart khi sửa code (development)
npm run dev

# Backup database
copy data.db data.db.backup.%date:~0,4%%date:~5,2%%date:~8,2%.bak

# Xem logs
type logs\app.log

# Tạo mật khẩu đăng nhập mới
node -e "console.log(require('bcryptjs').hashSync('nhap-mat-khau-moi', 10))"

# Tạo App Password hash mới
node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"
```

---

## 10. Backup & Khôi phục

### Backup database

```bash
copy d:/SendEmail/data.db d:/SendEmail/backup/data.db.%date:~0,4%%date:~5,2%%date:~8,2%.bak
```

### Khôi phục

```bash
copy d:/SendEmail/backup/data.db.<ngày>.bak d:/SendEmail/data.db
npm start
```

---

## Lưu ý quan trọng

- **Không bao giờ commit `.env`** vào git
- **App Password là chìa khóa** gửi email từ tài khoản của bạn — không chia sẻ
- **Nếu App Password bị lộ**: Revoke ngay tại https://myaccount.google.com/apppasswords → Tạo cái mới → Cập nhật `.env` → Khởi động lại tool
- **Gmail không có SPF/DKIM** → Email dễ vào spam hơn. Giải pháp: dùng Google Workspace (~$6/tháng) hoặc chuyển sang SendGrid/Mailgun.

## Giới hạn

| Tính năng | Trạng thái |
|---|---|
| Delivery tracking (inbox vs spam) | Không có — Gmail không cung cấp |
| Open tracking (pixel) | Không có — Gmail strip pixel |
| Unsubscribe tự động | Không có — thêm footer thủ công vào mẫu |
| SPF/DKIM/DMARC | Không có — dùng Gmail thường |
| Rate limit thực tế | 100-500 email/ngày (tùy tài khoản) |

Nếu cần tracking đầy đủ, rate limit cao (>1000 email/ngày), hoặc unsubscribe tự động → cân nhắc **SendGrid**, **Mailgun**, hoặc **Amazon SES**.
