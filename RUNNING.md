快速运行说明

简要说明如何在本机（Windows PowerShell）运行本项目：

1. 进入项目目录并安装依赖：

```powershell
cd 'd:\1whut_courses\软件基础实验\旅游'
npm install
```

2. 配置并初始化数据库：
- 使用 MySQL 客户端执行 `db/init.sql`。
- 或手动创建数据库和表，保持与 `server.js` 中使用的字段一致。

3. 启动服务：

```powershell
# 可选地先设置环境变量（示例）
$env:DB_HOST='localhost'; $env:DB_USER='root'; $env:DB_PASSWORD='123456'; $env:DB_NAME='旅行团信息'; $env:PORT='3000'

# 启动
npm start
```

4. 在浏览器打开：
- http://localhost:3000/tourism-management/index.html
