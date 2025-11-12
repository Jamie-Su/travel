const express = require('express');
const mysql = require('mysql2/promise');
const bodyParser = require('body-parser');
const cors = require('cors');
const dayjs = require('dayjs');

const app = express();
app.use(express.json());
app.use(cors());
app.use(express.static('.'));
app.use(bodyParser.json());

const pool = mysql.createPool({
    host: 'localhost',
    user: 'root',
    password: '123456',
    database: '旅行团信息',
    waitForConnections: true,
    connectionLimit: 10,
    queueLimit: 0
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

// 支付接口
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
    const [paymentRows] = await pool.execute(
        'SELECT applicant_name, tour_code, is_paid FROM payment WHERE payment_code = ?', [paymentCode]
    );
    if (paymentRows.length === 0) {
        return sendResponse(res, 404, false, '订单不存在');
    }
    const { applicant_name, tour_code, is_paid } = paymentRows[0];
    const [regRows] = await pool.execute(
        'SELECT people_count FROM registrations WHERE name = ?', [applicant_name]
    );
    if (regRows.length === 0) {
        return sendResponse(res, 404, false, '负责人姓名未在registrations表找到');
    }
    const people_count = regRows[0].people_count;
    const [taRows] = await pool.execute(
      'SELECT id FROM travel_application WHERE applicant_name = ? ORDER BY id DESC LIMIT 1', [applicant_name]
    );
    if (taRows.length === 0) {
        return sendResponse(res, 404, false, 'travel_application表未找到对应负责人');
    }
    const leaderId = taRows[0].id;
    const ids = [];
    for (let i = people_count - 1; i >= 0; i--) {
        ids.push(leaderId - i);
    }
    sendResponse(res, 200, true, {
        tour_code,
        applicant_name,
        is_paid,
        ids,
        people_count
    });
}));

// 取消订单接口
app.post('/api/payment/:payment_code/cancel', asyncHandler(async (req, res) => {
    const paymentCode = req.params.payment_code;
    const { ids } = req.body;
    if (!ids || !Array.isArray(ids) || ids.length === 0) {
        return sendResponse(res, 400, false, '缺少需要删除的id列表');
    }
    const conn = await pool.getConnection();
    try {
        await conn.beginTransaction();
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
        const now = dayjs();
        const dep = dayjs(date);
        const daysDiff = dep.diff(now, 'day');
        let a = 0;
        if (daysDiff > 30) a = 0;
        else if (daysDiff > 10) a = 0.2;
        else if (daysDiff >= 1) a = 0.5;
        else a = 1;
        const refund = ((1 - a) * (price * peopleCount)).toFixed(2);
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

// 查询负责人
app.get('/api/travel_application/leader/:payment_code', asyncHandler(async (req, res) => {
    const paymentCode = req.params.payment_code;
    const [rows] = await pool.execute(
        'SELECT applicant_name AS leader_name FROM payment WHERE payment_code = ? LIMIT 1',
        [paymentCode]
    );
    if (rows.length === 0) {
        return sendResponse(res, 404, false, '未找到该订单的负责人');
    }
    sendResponse(res, 200, true, rows[0]);
}));

// 查询申请人信息
app.get('/api/travel_application/applicant/:name', asyncHandler(async (req, res) => {
    const name = req.params.name;
    const [rows] = await pool.execute('SELECT * FROM travel_application WHERE applicant_name = ?', [name]);
    if (rows.length === 0) {
        return sendResponse(res, 404, false, '系统无该用户信息');
    }
    sendResponse(res, 200, true, rows[0]);
}));

// 更新申请人信息
app.put('/api/travel_application/applicant/:name', asyncHandler(async (req, res) => {
    const name = req.params.name;
    const data = req.body;
    const fields = [
        'tour_code','departure_date','route_name','applicant_name','gender','birth_date','phone_number','email','address','postal_code',
        'emergency_contact_name','emergency_contact_relation','emergency_contact_phone','emergency_contact_address'
    ];
    const setClause = fields.map(f => `${f}=?`).join(', ');
    const values = fields.map(f => data[f]);
    values.push(name);
    const [result] = await pool.execute(
        `UPDATE travel_application SET ${setClause} WHERE applicant_name = ?`,
        values
    );
    if (result.affectedRows === 0) {
        return sendResponse(res, 404, false, '未找到该申请人');
    }
    sendResponse(res, 200, true, '修改成功');
}));

// 更换负责人
app.post('/api/travel_application/change_leader', asyncHandler(async (req, res) => {
    const { old_leader, new_leader } = req.body;
    const conn = await pool.getConnection();
    try {
        await conn.beginTransaction();
        const [phoneRows] = await conn.execute(
            'SELECT phone_number FROM travel_application WHERE applicant_name = ?',
            [new_leader]
        );
        if (phoneRows.length === 0) throw new Error('新负责人不存在，无法获取手机号');
        const newLeaderPhone = phoneRows[0].phone_number;
        const [regUpdate] = await conn.execute(
            'UPDATE registrations SET name = ?, phone = ? WHERE name = ?',
            [new_leader, newLeaderPhone, old_leader]
        );
        if (regUpdate.affectedRows === 0) throw new Error('负责人更换失败或原负责人不存在');
        await conn.execute(
            'UPDATE payment SET applicant_name = ? WHERE applicant_name = ?',
            [new_leader, old_leader]
        );
        await conn.execute(
            'DELETE FROM travel_application WHERE applicant_name = ?',
            [old_leader]
        );
        await conn.commit();
        sendResponse(res, 200, true, '负责人更换成功，相关表负责人信息（含手机号）已同步更新');
    } catch (e) {
        await conn.rollback();
        sendResponse(res, 500, false, '更换负责人时出错: ' + (e.message || '未知错误'));
    } finally {
        conn.release();
    }
}));

// 删除申请人
app.delete('/api/travel_application/applicant/:name', asyncHandler(async (req, res) => {
    const name = req.params.name;
    const conn = await pool.getConnection();
    try {
        const [regRows] = await conn.execute('SELECT tour_id FROM registrations WHERE name=?', [name]);
        if (!regRows.length) return res.status(404).json({success:false, data:'未找到报名信息'});
        const tourCode = regRows[0].tour_id;
        const [tourRows] = await conn.execute('SELECT price, date FROM tours WHERE id=?', [tourCode]);
        if (!tourRows.length) return res.status(404).json({success:false, data:'未找到团信息'});
        const {price, date} = tourRows[0];
        const now = dayjs();
        const dep = dayjs(date);
        const days = dep.diff(now, 'day');
        let a = 0;
        if (days > 30) a = 0;
        else if (days > 10) a = 0.2;
        else if (days >= 1) a = 0.5;
        else a = 1;
        const refund = ((1 - a) * price).toFixed(2);
        await conn.execute('DELETE FROM registrations WHERE name=?', [name]);
        res.json({success:true, data: {refund}});
    } catch (err) {
        console.error('取消订单接口出错:', err);
        res.status(500).json({success:false, data:'服务器出错'});
    } finally {
        conn.release();
    }
}));

// 错误处理中间件
app.use((err, req, res, next) => {
    console.error('错误详情:', err);
    sendResponse(res, 500, false, '服务器内部错误');
});

module.exports = app;