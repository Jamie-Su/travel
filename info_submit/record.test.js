const request = require('supertest');
const app = require('./app');

jest.mock('mysql2', () => {
  // 只 mock createConnection，返回自定义 query 函数
  const mQuery = jest.fn();
  return {
    createConnection: jest.fn(() => ({
      connect: jest.fn(cb => cb && cb(null)),
      query: mQuery,
    })),
  };
});

const mysql = require('mysql2');
let mQuery;

beforeEach(() => {
  mQuery = mysql.createConnection().query;
  mQuery.mockReset();
});

describe('POST /submit', () => {
  it('插入数据成功', async () => {
    mQuery.mockImplementation((sql, values, cb) => cb(null, { insertId: 123 }));
    const res = await request(app)
      .post('/submit')
      .send({
        tour_code: 'A1', departure_date: '2025-06-10', /* ...其它字段... */
        applicant_name: '张三', gender: 'male', birth_date: '2000-01-01',
        phone_number: '123456789', email: 'a@b.com', address: 'xxx', postal_code: '123456',
        emergency_contact_name: '李四', emergency_contact_relation: '朋友',
        emergency_contact_phone: '987654321', emergency_contact_address: 'yyy'
      });
    expect(res.status).toBe(200);
    expect(res.body).toHaveProperty('id', 123);
  });

  it('数据库错误', async () => {
    mQuery.mockImplementation((sql, values, cb) => cb(new Error('db error')));
    const res = await request(app)
      .post('/submit')
      .send({ tour_code: 'A1', applicant_name: '张三' });
    expect(res.status).toBe(500);
    expect(res.body.error).toBe('数据库写入失败');
  });
});

describe('GET /calculate-fee', () => {
  it('查询并返回费用', async () => {
    mQuery.mockImplementation((sql, values, cb) => cb(null, [{ price: 500, people_count: 2, deposit: 100 }]));
    const res = await request(app).get('/calculate-fee?name=张三');
    expect(res.status).toBe(200);
    expect(res.body.totalFee).toBe(900);
  });

  it('无记录', async () => {
    mQuery.mockImplementation((sql, values, cb) => cb(null, []));
    const res = await request(app).get('/calculate-fee?name=张三');
    expect(res.status).toBe(404);
    expect(res.body.error).toBe('未找到相关记录');
  });

  it('数据库错误', async () => {
    mQuery.mockImplementation((sql, values, cb) => cb(new Error('db error')));
    const res = await request(app).get('/calculate-fee?name=张三');
    expect(res.status).toBe(500);
    expect(res.body.error).toBe('计算费用失败');
  });
});
// 其它 POST /payment、PUT /payment/:code 的测试同理，略
