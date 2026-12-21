# Supabase 数据库信任证书

`supabase-prod-ca-2021.crt` 是 Supabase 数据库设置页面提供的公开根证书，不包含密码或私钥。

- 官方来源：<https://supabase-downloads.s3-ap-southeast-1.amazonaws.com/prod/ssl/prod-ca-2021.crt>
- SHA-256 指纹：`80:70:25:AD:50:D4:ED:21:9D:2C:9C:7D:29:9C:00:4F:82:4E:B0:0C:F7:F6:5A:FE:F6:07:D0:7B:72:E6:CA:FA`
- 有效期至：2031-04-26。

Render 设置 `NODE_EXTRA_CA_CERTS=./certs/supabase-prod-ca-2021.crt`，应用连接串设置 `sslmode=verify-full`，同时验证证书链与主机名。更换供应商证书时需重新从官方设置页取得并核对，不能关闭 TLS 验证。

Prisma CLI 迁移使用它支持的连接参数 `sslmode=require&sslaccept=strict&sslcert=证书绝对路径`；不要把本机证书路径用于 Render 的运行时连接串。
