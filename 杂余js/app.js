const express = require('express');
const mysql = require('mysql2/promise'); // 使用 promise 版本
const cors = require('cors');

const app = express();
app.use(express.json());
app.use(cors());

// 创建 MySQL 连接池
const db = mysql.createPool({
    host: 'localhost',
    user: 'root',
    password: '123456',
    database: '旅行团信息'
});

// 提交申请
app.post('/submit', async (req, res) => {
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
    try {
        const [result] = await db.execute(query, values);
        res.status(200).json({ message: '操作成功', id: result.insertId });
    } catch (err) {
        console.error('数据库写入失败:', err);
        res.status(500).json({ error: '数据库写入失败' });
    }
});

// 计算负责人总费用
app.get('/calculate-fee', async (req, res) => {
    const { name } = req.query;
    const query = `
        SELECT t.price, r.people_count, r.deposit
        FROM registrations r
        JOIN tours t ON r.tour_id = t.id
        WHERE r.name = ?
    `;
    try {
        const [results] = await db.execute(query, [name]);
        if (results.length === 0) {
            res.status(404).json({ error: '未找到相关记录' });
        } else {
            const { price, people_count, deposit } = results[0];
            const totalFee = price * people_count - deposit;
            res.status(200).json({ totalFee });
        }
    } catch (err) {
        console.error('查询失败:', err);
        res.status(500).json({ error: '计算费用失败' });
    }
});

// 写入支付信息
app.post('/payment', async (req, res) => {
    const data = req.body;
    const query = `
        INSERT INTO payment (payment_code, tour_code, departure_date, applicant_name, is_paid)
        VALUES (?, ?, ?, ?, ?)
    `;
    const values = [
        data.payment_code, data.tour_code, data.departure_date, data.applicant_name, data.is_paid
    ];
    try {
        const [result] = await db.execute(query, values);
        res.status(200).json({ message: '支付信息写入成功', id: result.insertId });
    } catch (err) {
        console.error('支付信息写入失败:', err);
        res.status(500).json({ error: '支付信息写入失败' });
    }
});

// 更新 payment 表中的支付状态
app.put('/payment/:paymentCode', async (req, res) => {
    const paymentCode = req.params.paymentCode;
    const { is_paid } = req.body;
    const query = `
        UPDATE payment
        SET is_paid = ?
        WHERE payment_code = ?
    `;
    try {
        const [result] = await db.execute(query, [is_paid, paymentCode]);
        if (result.affectedRows === 0) {
            res.status(404).json({ error: '未找到对应的支付单号' });
        } else {
            res.status(200).json({ message: '支付状态更新成功' });
        }
    } catch (err) {
        console.error('更新支付状态失败:', err);
        res.status(500).json({ error: '更新支付状态失败' });
    }
});

// 条件查询接口
app.post('/api/query', async (req, res) => {
    const { route, date, people } = req.body;
    if (!route || !date || !people) {
        return res.status(400).send({ error: 'Invalid input' });
    }
    try {
        const query = `
            SELECT id, route, date, max_people, price
            FROM tours
            WHERE route = ? AND date = ? AND max_people >= ?
        `;
        const [rows] = await db.execute(query, [route, date, people]);
        if (rows.length === 0) {
            // 提供替代选项
            const alternativeQuery = `
                SELECT id, route, date, max_people, price
                FROM tours
                WHERE max_people >= ?
                ORDER BY date ASC
                LIMIT 5
            `;
            const [alternativeRows] = await db.execute(alternativeQuery, [people]);
            return res.status(404).send({
                message: '没有匹配的旅行团',
                alternatives: alternativeRows,
            });
        }
        res.send(rows);
    } catch (err) {
        console.error(err);
        res.status(500).send({ error: 'Database error' });
    }
});

// 报名接口，含事务和订金计算
app.post('/api/register', async (req, res) => {
    const { tourId, name, phone, signupPeople } = req.body;
    if (!tourId || !name || !phone || !signupPeople) {
        return res.status(400).send({ error: 'Invalid input' });
    }
    let connection;
    try {
        connection = await db.getConnection();
        await connection.beginTransaction();

        // 检查当前 max_people 和获取出发日期
        const [tourRows] = await connection.execute(
            `SELECT max_people, date, price FROM tours WHERE id = ?`,
            [tourId]
        );
        if (tourRows.length === 0) {
            await connection.rollback();
            return res.status(404).send({ error: '旅行团不存在' });
        }
        const currentMaxPeople = tourRows[0].max_people;
        const departureDate = tourRows[0].date;
        const pricePerPerson = tourRows[0].price;
        if (currentMaxPeople < signupPeople) {
            await connection.rollback();
            return res.status(400).send({ error: '报名人数超过剩余名额' });
        }

        // 更新 max_people
        const newMaxPeople = currentMaxPeople - signupPeople;
        await connection.execute(
            `UPDATE tours SET max_people = ? WHERE id = ?`,
            [newMaxPeople, tourId]
        );

        // 计算订金金额
        const deposit = calculateDeposit(departureDate, pricePerPerson, signupPeople);

        // 插入报名记录，包括订金信息
        const insertQuery = `
            INSERT INTO registrations (tour_id, name, phone, people_count, deposit)
            VALUES (?, ?, ?, ?, ?)
        `;
        await connection.execute(insertQuery, [tourId, name, phone, signupPeople, deposit]);

        await connection.commit();
        connection.release();
        res.send({ 
            message: '报名成功！',
            remainingSlots: newMaxPeople,
            departureDate: departureDate,
            pricePerPerson: pricePerPerson,
            deposit: deposit
        });
    } catch (err) {
        if (connection) {
            await connection.rollback();
            connection.release();
        }
        console.error(err);
        res.status(500).send({ error: 'Database error' });
    }
});

// 计算订金金额函数
function calculateDeposit(departureDate, pricePerPerson, signupPeople) {
    const currentDate = new Date();
    const departure = new Date(departureDate);
    const diffTime = departure - currentDate;
    const diffDays = diffTime / (1000 * 60 * 60 * 24);

    let depositRate = 0;
    if (diffDays > 60) {
        depositRate = 0.1;
    } else if (diffDays > 30 && diffDays <= 60) {
        depositRate = 0.2;
    } else if (diffDays <= 30) {
        depositRate = 1;
    }
    return pricePerPerson * signupPeople * depositRate;
}

// 启动服务器
app.listen(3000, () => {
    console.log('Server is running on http://localhost:3000');
});