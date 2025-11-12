const express = require('express');
const mysql = require('mysql2');
const bodyParser = require('body-parser');
const cors = require('cors');

const app = express();

app.use(cors());
app.use(bodyParser.json());

const db = mysql.createConnection({
    host: 'localhost',
    user: 'root',
    password: '123456',
    database: '旅行团信息'
});

db.connect(err => {
    if (err) {
        console.error('无法连接到数据库:', err);
        throw err;
    }
    console.log('已连接到MySQL数据库');
});

// 将前端提交的数据存储并返回insertId作为paymentcode
app.post('/submit', (req, res) => {
    const data = req.body;
    const query = `
        INSERT INTO travel_application (
            tour_code, departure_date, route_name, applicant_name, gender, birth_date, 
            phone_number, email, address, postal_code, 
            emergency_contact_name, emergency_contact_relation, 
            emergency_contact_phone, emergency_contact_address
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `;
    const values = [
        data.tour_code, data.departure_date, data.route_name, data.applicant_name, data.gender, data.birth_date,
        data.phone_number, data.email, data.address, data.postal_code,
        data.emergency_contact_name, data.emergency_contact_relation,
        data.emergency_contact_phone, data.emergency_contact_address
    ];
    db.query(query, values, (err, result) => {
        if (err) {
            console.error('数据库写入失败:', err);
            res.status(500).json({ error: '数据库写入失败' });
        } else {
            // 返回insertId作为订单编号
            res.status(200).json({ message: '操作成功', id: result.insertId });
        }
    });
});

app.get('/calculate-fee', (req, res) => {
    const { name } = req.query;
    const query = `
        SELECT t.price, r.people_count, r.deposit
        FROM registrations r
        JOIN tours t ON r.tour_id = t.id
        WHERE r.name = ?
    `;
    db.query(query, [name], (err, results) => {
        if (err) {
            console.error('查询失败:', err);
            res.status(500).json({ error: '计算费用失败' });
        } else if (results.length === 0) {
            res.status(404).json({ error: '未找到相关记录' });
        } else {
            const { price, people_count, deposit } = results[0];
            const totalFee = price * people_count - deposit;
            res.status(200).json({ totalFee });
        }
    });
});

// 修改点：将phone_number也写入到Payment表
app.post('/payment', (req, res) => {
    const data = req.body;

    // 请确保 payment 表已增加 phone_number 字段
    const query = `
        INSERT INTO payment (payment_code, tour_code, departure_date, applicant_name, phone_number, is_paid)
        VALUES (?, ?, ?, ?, ?, ?)
    `;

    const values = [
        data.payment_code, data.tour_code, data.departure_date, data.applicant_name, data.phone_number, data.is_paid
    ];

    db.query(query, values, (err, result) => {
        if (err) {
            console.error('支付信息写入失败:', err);
            res.status(500).json({ error: '支付信息写入失败' });
        } else {
            res.status(200).json({ message: '支付信息写入成功', id: result.insertId });
        }
    });
});

// 更新 payment 表中的支付状态（改为回调风格，兼容普通 mysql2 连接）
app.put('/payment/:paymentCode', (req, res) => {
    const paymentCode = req.params.paymentCode;
    const { is_paid } = req.body;

    const query = `
        UPDATE payment
        SET is_paid = ?
        WHERE payment_code = ?
    `;

    db.query(query, [is_paid, paymentCode], (err, result) => {
        if (err) {
            console.error('更新支付状态失败:', err);
            res.status(500).json({ error: '更新支付状态失败' });
        } else if (result.affectedRows === 0) {
            res.status(404).json({ error: '未找到对应的支付单号' });
        } else {
            res.status(200).json({ message: '支付状态更新成功' });
        }
    });
});

// 注意：这里**不要**写 app.listen

module.exports = app;