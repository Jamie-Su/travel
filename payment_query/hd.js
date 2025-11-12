const express = require('express');
const mysql = require('mysql2/promise');
const bodyParser = require('body-parser');
const cors = require('cors');

// 创建 Express 应用
const app = express();
app.use(express.json());
app.use(cors());
const port = 3000; // 硬编码端口号

// 配置静态文件目录
app.use(express.static('.'));

// 配置Body Parser
app.use(bodyParser.json());

// 创建MySQL数据库连接池（硬编码配置）
const pool = mysql.createPool({
    host: 'localhost',      // MySQL服务器地址
    user: 'root',           // MySQL用户名
    password: '123456',     // MySQL密码
    database: '旅行团信息',  // 数据库名称
    waitForConnections: true,
    connectionLimit: 10,
    queueLimit: 0
});

//检查驱动配置
const connection = mysql.createConnection({
    host: 'localhost',
    user: 'root',
    password: '123456',
    database: '旅行团信息',
    typeCast: function (field, next) {
        if (field.type === 'TINY' && field.length === 1) {
            return field.string() === '1'?1:0; // 转换为数字
        }
        return next();
    }
});

// 日志中间件
app.use((req, res, next) => {
    console.log(`[${new Date().toISOString()}] ${req.method} ${req.url}`);
    next();
});

// 统一响应格式
const sendResponse = (res, status, success, data) => {
    res.status(status).json({ success, data });
};

// 异步错误处理中间件
const asyncHandler = (fn) => (req, res, next) => {
    Promise.resolve(fn(req, res, next)).catch(next);
};

app.post('/api/payment/:payment_code/pay', asyncHandler(async (req, res) => {
    const paymentCode = req.params.payment_code;
    const [rows] = await pool.execute(
        'SELECT tour_code, applicant_name, is_paid FROM payment WHERE payment_code = ?',
        [paymentCode]
    );
    if (rows.length === 0) {
        return sendResponse(res, 404, false, '订单不存在');
    }
    if (rows[0].is_paid === 1) {
        return sendResponse(res, 400, false, '订单已支付');
    }
    await pool.execute(
        'UPDATE payment SET is_paid = 1 WHERE payment_code = ?',
        [paymentCode]
    );
    sendResponse(res, 200, true, {
        tour_code: rows[0].tour_code,
        applicant_name: rows[0].applicant_name,
        is_paid: 1
    });
}));

// 查询订单接口，返回所有报名人id
app.get('/api/payment/:payment_code', asyncHandler(async (req, res) => {
    const paymentCode = req.params.payment_code;

    // 查订单基本信息
    const [paymentRows] = await pool.execute(
        'SELECT applicant_name, tour_code, is_paid FROM payment WHERE payment_code = ?', [paymentCode]
    );
    if (paymentRows.length === 0) {
        return sendResponse(res, 404, false, '订单不存在');
    }
    const { applicant_name, tour_code, is_paid } = paymentRows[0];

    // 查 registrations 表，获取人数
    const [regRows] = await pool.execute(
        'SELECT people_count FROM registrations WHERE name = ?', [applicant_name]
    );
    if (regRows.length === 0) {
        return sendResponse(res, 404, false, '负责人姓名未在registrations表找到');
    }
    const people_count = regRows[0].people_count;

    // 查参与人id：假设travel_application表有payment_code字段
    // 如果没有payment_code字段，你需要用tour_code+applicant_name或其他唯一条件查找
    // 假设已查出 applicant_name, people_count
const [taRows] = await pool.execute(
  'SELECT id FROM travel_application WHERE applicant_name = ? ORDER BY id DESC LIMIT 1', [applicant_name]
);
if (taRows.length === 0) {
    return sendResponse(res, 404, false, 'travel_application表未找到对应负责人');
}
const leaderId = taRows[0].id;

// 构造id数组
const ids = [];
for (let i = people_count - 1; i >= 0; i--) {
    ids.push(leaderId - i);
}

    sendResponse(res, 200, true, {
        tour_code,
        applicant_name,
        is_paid,
        ids, // 这就是要删除的人
        people_count
    });
}));

const dayjs = require('dayjs'); // 建议引入 dayjs 处理日期

//更新订单
app.post('/api/payment/:payment_code/cancel', asyncHandler(async (req, res) => {
    const paymentCode = req.params.payment_code;
    const { ids } = req.body;

    if (!ids || !Array.isArray(ids) || ids.length === 0) {
        return sendResponse(res, 400, false, '缺少需要删除的id列表');
    }

    const conn = await pool.getConnection();
    try {
        await conn.beginTransaction();

        // 1. 查 payment、registrations、tours 表所需信息
        const [paymentRows] = await conn.execute(
            'SELECT applicant_name, tour_code FROM payment WHERE payment_code = ?', [paymentCode]
        );
        if (paymentRows.length === 0) {
            await conn.rollback();
            conn.release();
            return sendResponse(res, 404, false, '订单不存在');
        }
        const applicantName = paymentRows[0].applicant_name;
        const tourCode = paymentRows[0].tour_code;

        const [regRows] = await conn.execute(
            'SELECT people_count FROM registrations WHERE name = ?', [applicantName]
        );
        if (regRows.length === 0) {
            await conn.rollback();
            conn.release();
            return sendResponse(res, 404, false, '负责人姓名未在registrations表找到');
        }
        const peopleCount = regRows[0].people_count;

        const [tourRows] = await conn.execute(
            'SELECT price, date FROM tours WHERE id = ?', [tourCode]
        );
        if (tourRows.length === 0) {
            await conn.rollback();
            conn.release();
            return sendResponse(res, 404, false, 'tours未找到');
        }
        const { price, date } = tourRows[0];

        // 2. 计算退款金额
        const now = dayjs();
        const dep = dayjs(date);
        const daysDiff = dep.diff(now, 'day');
        let a = 0;
        if (daysDiff > 30) {
            a = 0;
        } else if (daysDiff > 10) {
            a = 0.2;
        } else if (daysDiff >= 1) {
            a = 0.5;
        } else {
            a = 1;
        }
        console.log('now:', now.format('YYYY-MM-DD'));
console.log('dep:', dep.format('YYYY-MM-DD'));
console.log('原始departure_date:', date);
console.log('daysDiff:', daysDiff);
        console.log(`距离出发还有 ${daysDiff} 天，退款比例为 ${a * 100}%`);
        console.log(price, peopleCount);
        const refund = ((1 - a) * (price * peopleCount)).toFixed(2); // 保留两位小数

        // ...后续事务操作（如更新人数、删除报名...）...

        // 更新 tours 表人数
        await conn.execute(
            'UPDATE tours SET max_people = max_people + ? WHERE id = ?', [peopleCount, tourCode]
        );

        await conn.execute(
            `DELETE FROM travel_application WHERE id IN (${ids.map(() => '?').join(',')})`, ids
        );
        await conn.execute('DELETE FROM payment WHERE payment_code = ?', [paymentCode]);
        await conn.execute('DELETE FROM registrations WHERE name = ?', [applicantName]);

        await conn.commit();
        conn.release();
        sendResponse(res, 200, true, {
            message: `已取消订单，退款${refund}元，相关记录已删除`,
            refund: refund
        });
    } catch (err) {
        console.error('取消订单接口出错:', err);
        await conn.rollback();
        conn.release();
        sendResponse(res, 500, false, '服务器内部错误');
    }
}));

// 错误处理中间件
app.use((err, req, res, next) => {
    console.error('错误详情:', err);
    sendResponse(res, 500, false, '服务器内部错误');
});

// 取消订单（删除相关 travel_application 行、恢复tours人数、删除payment/registrations记录）
// app.post(
//     '/api/payment/:payment_code/cancel',
//     asyncHandler(async (req, res) => {
//         const paymentCode = req.params.payment_code;

//         // 开启事务
//         const conn = await pool.getConnection();
//         try {
//             await conn.beginTransaction();

//             // 查询订单负责人姓名和tour_code
//             const [paymentRows] = await conn.execute(
//                 'SELECT applicant_name, tour_code FROM payment WHERE payment_code = ?', [paymentCode]
//             );
//             if (paymentRows.length === 0) {
//                 await conn.rollback();
//                 conn.release();
//                 return sendResponse(res, 404, false, '订单不存在');
//             }
//             const applicantName = paymentRows[0].applicant_name;
//             const tourCode = paymentRows[0].tour_code;

//             // 查询 registrations 表，获取对应的 people_count
//             const [regRows] = await conn.execute(
//                 'SELECT people_count FROM registrations WHERE name = ?', [applicantName]
//             );
//             if (regRows.length === 0) {
//                 await conn.rollback();
//                 conn.release();
//                 return sendResponse(res, 404, false, '负责人姓名未在registrations表找到');
//             }
//             const peopleCount = regRows[0].people_count;

//             // 更新 tours 表的 max_people
//             const [tourRows] = await conn.execute(
//                 'SELECT max_people FROM tours WHERE id = ?', [tourCode]
//             );
//             if (tourRows.length === 0) {
//                 await conn.rollback();
//                 conn.release();
//                 return sendResponse(res, 404, false, '对应的tour_code未找到');
//             }
//             await conn.execute(
//                 'UPDATE tours SET max_people = max_people + ? WHERE id = ?', [peopleCount, tourCode]
//             );

//             // 查询 travel_application 表，找到 applicant_name 对应的 row_number
//             const [taRows] = await conn.execute(
//                 `SELECT id FROM (
//                     SELECT id, applicant_name, ROW_NUMBER() OVER (ORDER BY id) AS rownum FROM travel_application
//                 ) AS ta WHERE applicant_name = ? ORDER BY rownum DESC LIMIT 1`,
//                 [applicantName]
//             );
//             if (taRows.length === 0) {
//                 await conn.rollback();
//                 conn.release();
//                 return sendResponse(res, 404, false, 'travel_application表未找到对应负责人');
//             }
//             const lastRowId = taRows[0].id;

//             // 获取需要删除的 id 范围
//             const [rangeRows] = await conn.execute(
//                 `SELECT id FROM (
//                     SELECT id, ROW_NUMBER() OVER (ORDER BY id) AS rownum 
//                     FROM travel_application
//                 ) AS t WHERE rownum BETWEEN 
//                     (SELECT rownum FROM (
//                         SELECT id, ROW_NUMBER() OVER (ORDER BY id) AS rownum FROM travel_application
//                     ) AS ta WHERE id = ?) + 1 - ? 
//                     AND (SELECT rownum FROM (
//                         SELECT id, ROW_NUMBER() OVER (ORDER BY id) AS rownum FROM travel_application
//                     ) AS ta WHERE id = ?)`,
//                 [lastRowId, peopleCount, lastRowId]
//             );
//             const idsToDelete = rangeRows.map(r => r.id);

//             if (idsToDelete.length === 0) {
//                 await conn.rollback();
//                 conn.release();
//                 return sendResponse(res, 404, false, '未找到需要删除的 travel_application 行');
//             }

//             // 删除 travel_application 中对应行
//             await conn.execute(
//                 `DELETE FROM travel_application WHERE id IN (${idsToDelete.map(() => '?').join(',')})`,
//                 idsToDelete
//             );

//             // 删除 payment 记录
//             await conn.execute('DELETE FROM payment WHERE payment_code = ?', [paymentCode]);
//             // 删除 registrations 记录
//             await conn.execute('DELETE FROM registrations WHERE name = ?', [applicantName]);

//             await conn.commit();
//             conn.release();
//             sendResponse(res, 200, true, `已取消订单，更新了tours人数，删除了相关记录`);
//         } catch (err) {
//             await conn.rollback();
//             conn.release();
//             console.error('事务中断:', err);
//             sendResponse(res, 500, false, '服务器内部错误');
//         }
//     })
// );


//这里开始是修改信息的js
// 查询当前负责人（registrations表的name即为负责人）
// 查找指定订单编号的负责人
app.get('/api/travel_application/leader/:payment_code', asyncHandler(async (req, res) => {
    const paymentCode = req.params.payment_code;
    // 从 payment 表查 applicant_name
    const [rows] = await pool.execute(
        'SELECT applicant_name AS leader_name FROM payment WHERE payment_code = ? LIMIT 1',
        [paymentCode]
    );
    if (rows.length === 0) {
        return sendResponse(res, 404, false, '未找到该订单的负责人');
    }
    sendResponse(res, 200, true, rows[0]);
}));

// 查询指定申请人信息
app.get('/api/travel_application/applicant/:name', asyncHandler(async (req, res) => {
    const name = req.params.name;
    const [rows] = await pool.execute('SELECT * FROM travel_application WHERE applicant_name = ?', [name]);
    if (rows.length === 0) {
        return sendResponse(res, 404, false, '系统无该用户信息');
    }
    sendResponse(res, 200, true, rows[0]);
}));

// 更新指定申请人信息
app.put('/api/travel_application/applicant/:name', asyncHandler(async (req, res) => {
    const name = req.params.name;
    const data = req.body;
    const fields = [
        'tour_code','departure_date','route_name','applicant_name','gender','birth_date','phone_number','email','address','postal_code',
        'emergency_contact_name','emergency_contact_relation','emergency_contact_phone','emergency_contact_address'
    ];
    const setClause = fields.map(f => `${f}=?`).join(', ');
    const values = fields.map(f => data[f]);
    values.push(name); // 用于 WHERE

    const [result] = await pool.execute(
        `UPDATE travel_application SET ${setClause} WHERE applicant_name = ?`,
        values
    );
    if (result.affectedRows === 0) {
        return sendResponse(res, 404, false, '未找到该申请人');
    }
    sendResponse(res, 200, true, '修改成功');
}));

// 更换负责人（registrations表的name和phone字段都要同步为新负责人信息）
app.post('/api/travel_application/change_leader', asyncHandler(async (req, res) => {
    const { old_leader, new_leader } = req.body;
    const conn = await pool.getConnection();
    try {
        await conn.beginTransaction();

        // 1. 查询新负责人的手机号
        const [phoneRows] = await conn.execute(
            'SELECT phone_number FROM travel_application WHERE applicant_name = ?',
            [new_leader]
        );
        if (phoneRows.length === 0) throw new Error('新负责人不存在，无法获取手机号');
        const newLeaderPhone = phoneRows[0].phone_number;

        // 2. 更新 registrations 表，将负责人name和phone都改为新负责人
        const [regUpdate] = await conn.execute(
            'UPDATE registrations SET name = ?, phone = ? WHERE name = ?',
            [new_leader, newLeaderPhone, old_leader]
        );
        if (regUpdate.affectedRows === 0) throw new Error('负责人更换失败或原负责人不存在');

        // 3. payment 表同步负责人
        await conn.execute(
            'UPDATE payment SET applicant_name = ? WHERE applicant_name = ?',
            [new_leader, old_leader]
        );
       // 4. 删除 travel_application 表中原负责人的信息
        await conn.execute(
            'DELETE FROM travel_application WHERE applicant_name = ?',
            [old_leader]
        );
        
        await conn.commit();
        //conn.release();
        sendResponse(res, 200, true, '负责人更换成功，相关表负责人信息（含手机号）已同步更新');
    } catch (e) {
        await conn.rollback();
        //conn.release();
        sendResponse(res, 500, false, '更换负责人时出错: ' + (e.message || '未知错误'));
    }finally{
        conn.release();
    }
}));

// 删除申请人，并更新团人数
app.delete('/api/travel_application/applicant/:name', asyncHandler(async (req, res) => {
    const name = req.params.name;
    const conn = await pool.getConnection();
    try {
        // 查 registrations 表获取 tour_code
        const [regRows] = await conn.execute('SELECT tour_id FROM registrations WHERE name=?', [name]);
        if (!regRows.length) return res.status(404).json({success:false, data:'未找到报名信息'});
        const tourCode = regRows[0].tour_id;

        // 查 tours 表获取 price, departure_date
        const [tourRows] = await conn.execute('SELECT price, date FROM tours WHERE id=?', [tourCode]);
        if (!tourRows.length) return res.status(404).json({success:false, data:'未找到团信息'});
        const {price, date} = tourRows[0];

        // 计算 a
        const now = require('dayjs')();
        const dep = require('dayjs')(date);
        const days = dep.diff(now, 'day');
        let a = 0;
        if (days > 30) a = 0;
        else if (days > 10) a = 0.2;
        else if (days >= 1) a = 0.5;
        else a = 1;
        const refund = ((1 - a) * price).toFixed(2);

        // 删除逻辑...
        await conn.execute('DELETE FROM registrations WHERE name=?', [name]);
        // 你自己的其他删除逻辑...

        res.json({success:true, data: {refund}});
    } catch (err) {
        console.error('取消订单接口出错:', err);
        res.status(500).json({success:false, data:'服务器出错'});
    } finally {
        conn.release();
    }
}));

// 启动服务器
app.listen(port, () => {
    console.log(`服务器运行在 http://localhost:${port}`);
});