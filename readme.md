根目录
---

* package.json  
  描述：项目的 Node 依赖与脚本。包含运行时依赖（express、mysql2、cors、dayjs）和开发依赖（jest、testing-library、supertest）。用于说明项目依赖与测试脚本。

* package-lock.json  
  描述：npm 生成的锁文件，记录了确切安装的依赖版本与树，保证可重复安装。

* server.js  
  描述：后端主服务（Express）实现。包含数据库连接（mysql2 / promise / pool）、一系列 REST 接口（提交申请、报名、查询/支付/取消订单、修改申请人、负责人变更等），统一响应与错误处理中间件，启动监听端口（3000）。是服务逻辑的主要实现文件。

* 日志.txt  
  描述：项目/运行或开发时的自由格式日志或记录文件（内容视具体情况）。用于保存手工笔记或调试记录。

* test.html  
  描述：前端某页面（测试或示例），从 sales.html 的跳转目标可见用于“申请/测试”功能入口。可能用于本地手动测试或界面示例。

* modify.html  
  描述：项目根目录下的修改页面（前端），用于“修改”操作的 UI（可能与 edit.html 或 payment.html 互相关联）。

* info_subm.html  
  描述：前端页面，可能用于“信息提交/参与”相关表单或展示（根目录下的版本是一个前端页面拷贝/入口）。

根目录 / 杂余 js
-----------

* app.js  
  描述：未分类的 JS 文件，可能包含通用或测试脚本；需要查看内容以判定具体用途（已发现存在，内容需查看以明确作用）。

* info_subm.js  
  描述：与 info_subm.html 配套的脚本，负责前端表单提交、校验或 AJAX 请求（实现信息提交的前端逻辑）。

coverage（测试覆盖率）
---------------

* coverage-final.json  
  描述：Jest 等测试运行后生成的覆盖率 JSON 原始数据文件。

* clover.xml  
  描述：覆盖率报告的 XML（CI或覆盖率工具使用）。

* lcov.info  
  描述：LCOV 格式的覆盖率摘要，常用于生成 HTML 覆盖率报告。

* index.html  
  描述：LCOV 生成的覆盖率 HTML 报告入口页，可在浏览器查看覆盖详情。

* base.css, prettify.css 等静态资源（prettify.js, sorter.js, block-navigation.js, app.js.html, favicon.png, sort-arrow-sprite.png）  
  描述：覆盖率报告用的静态样式和脚本资源，用于美化和交互（不属于应用运行时逻辑，仅为覆盖率报告展示）。

建模
--

* 用例-类图.eapx  
  描述：Enterprise Architect (.eapx) 项目文件，包含用例与类图等 UML 模型（设计文档）。

* 类图.bmp、用例图.bmp  
  描述：UML 图的位图导出（方便查看设计图）。

tourism-management（旅游管理模块）
--------------------------

* index.html  
  描述：旅游管理模块主页。提供入口卡片（例如进入业务员界面 sales.html 或规划师 planner.html），并引用 style.css。这是模块级前端入口。

* sales.html  
  描述：旅游业务员界面（当前你在编辑的文件）。提供业务员可用的操作卡片（申请 / 参与 / 修改等页面跳转）。是面向业务员的前端页面。

* planner.html  
  描述：旅游规划师页面入口，可能展示线路管理、规划功能的界面。

* participate.html  
  描述：参与者或查看参与信息的前端页面（用于报名/参与展示）。

* apply.html  
  描述：申请表单页面（提交旅行申请者信息），对应后端 `/submit` 或类似接口。

* edit.html  
  描述：用于编辑申请人信息的前端页面，可能调用 `/api/travel_application/applicant/:name` 与更新接口。

* planner.html（重复列出）  
  描述：同上（规划师入口）。

* style.css  
  描述：该模块的样式表，为首页、卡片按钮、横幅等提供样式。

* banner.jpg、salesbanner.jpg  
  描述：页面横幅与业务员界面用的图片素材，用于视觉展示。

* routes.json  
  描述：包含线路/路线数据的 JSON（示例数据或本地数据源，planner/common 脚本可能读取该文件显示线路）。

* common.js  
  描述：模块级公共前端脚本（控件、数据渲染、共用函数）。注：我读取到该文件存在但为空（或含少量占位），可能未实现或逻辑被移至其它文件。

* planner.js  
  描述：规划师页面的交互脚本（渲染线路、处理表单、可能发送 AJAX 到后端以查询/新增 tours）。在文件中可见有基础的 route 列表与渲染逻辑（示例/前端模拟数据）。

* 旅行确认书.pdf  
  描述：旅行确认书的 PDF 模板或示例文档，供导出或打印用。

* travel_orders.xlsx、基本费用报表1.xlsx  
  描述：导出的 Excel 报表（订单、费用报表）或示例数据，用于业务报表导出/演示。

info_submit（信息提交子模块）
--------------------

* index.html  
  描述：信息提交模块的前端页面（和根目录的 info_subm.html 类似，可能是模块化版本）。

* app.js  
  描述：信息提交页面的前端脚本；负责将表单数据发送到后端 `/submit`，并处理返回（已读取到两个不同版本的 app.js：一个使用 callback mysql2，一个使用 promise pool —— 视具体运行环境使用）。

* record.js  
  描述：用于记录或展示已提交申请信息的前端逻辑（例如展示表格或请求后端接口获取申请人数据）。

* record.test.js  
  描述：针对 `record` 或提交逻辑的单元测试（Jest 测试文件）。

* eslint.config.js、.jshintrc  
  描述：代码风格/静态检查配置，用于前端脚本的 lint 检查。

payment_query（支付查询子模块）
----------------------

* index.html  
  描述：支付查询的前端页面（查询/查看订单与支付状态）。

* modify.html  
  描述：修改支付/订单信息的前端页面（可用于修改联系人、付款信息等）。

* app.js  
  描述：该子模块的后端/前端脚本（存在两份实现：一份为后端 Express app module，用于提供 `/submit`、`/payment`、`/payment/:paymentCode` 等接口并可能导出 app，另一份为直接运行的服务器版本）。需要注意：有些 app.js 是用于后端，某些可能是示例或不同阶段的实现。

* hd.js  
  描述：与支付/查询页面相关的前端脚本（例如 handle 数据渲染、表单校验或支付流程处理）。内容显示为标准的 Express + MySQL 示例（在该目录下可能为后端脚本/演示实现）。

* payment.test.js  
  描述：针对支付接口的单元测试（Jest + supertest），用于验证支付相关后端接口行为。

根目录特定文件（其他）
-----------

* info_subm.html（根目录版本）  
  描述：与 index.html 类似的提交页，可能是早期或简单版的表单页面（前端）。

* payment.html（根目录）  
  描述：支付/订单操作的前端页面（根级），提供支付或订单查询入口（sales.html 中跳转到此页）。

其它重复/副本（可能为历史或备份）
-----------------

在搜索结果中，有若干文件出现了多次（重复拷贝或不同文件夹中相同名字的文件），例如 server.js 在根目录与 payment_query 下存在不同实现或不同版本（一个使用 mysql2 promise pool，另一个使用普通 callback 连接）。这些副本通常代表：

* 不同阶段的服务实现（演示 vs 生产）
* 模块化划分（根级 server.js 作整体服务，app.js 作模块化或练习实现）  
  建议在最终部署前统一并清理重复版本，只保留一个明确的后端入口。

* * *

已知关键行为与注意点（工程角度）
----------------

* 后端使用 MySQL（数据库名 `旅行团信息`），连接信息在代码中明文（host: localhost, user: root, password: 123456）。部署时请把凭据改为配置文件或环境变量，避免明文提交。
* server.js 与 若干 app.js 实现了相似的 REST 接口（提交申请、报名、支付、取消、修改申请人、更换负责人等），但实现细节在不同文件中有差异（回调 vs promise，直接 listen vs module.exports）。应合并并保持单一入口。
* 前端主要为静态 HTML/CSS/JS，模块位于 tourism-management、info_submit、payment_query 等目录。tourism-management 含主要 UI 与资源（图片、样式、数据 JSON）。
* coverage 目录是测试覆盖率输出（用于本地或 CI 的测试度量，不参与运行时）。
