const http = require('http');
const { Client } = require('pg');
const url = require('url');

/* ================= DB CONFIG ================= */
const db = new Client({
  host: 'postgres-service.webapp.svc.cluster.local',
  user: 'admin',
  password: 'admin123',
  database: 'students',
  port: 5432
});

/* ================= INIT DB ================= */
async function initDB() {
  while (true) {
    try {
      await db.connect();
      console.log('DB connected');

      await db.query(`
        CREATE TABLE IF NOT EXISTS employee_assets (
          emp_id TEXT PRIMARY KEY,
          employee_name TEXT,
          team_manager TEXT,
          hostname TEXT,
          laptop_type TEXT,
          official_email TEXT,
          ad_user_name TEXT,
          ad_user_password TEXT,
          laptop_model TEXT,
          mouse TEXT,
          keyboard TEXT,
          ram INT,
          storage TEXT,
          employee_type TEXT,
          graphic_card TEXT,
          role TEXT
        )
      `);

      console.log('employee_assets table ready');
      break;
    } catch (err) {
      console.log('DB not ready, retrying in 5 seconds...');
      await new Promise(r => setTimeout(r, 5000));
    }
  }
}

/* ================= SERVER ================= */
async function startServer() {
  await initDB();

  http.createServer((req, res) => {
    const parsed = url.parse(req.url, true);

    /* ---------- SAVE EMPLOYEE ---------- */
    if (req.method === 'POST' && parsed.pathname === '/api/save') {
      let body = '';
      req.on('data', c => body += c);

      req.on('end', async () => {
        try {
          const e = JSON.parse(body);

          await db.query(
            `INSERT INTO employee_assets VALUES (
              $1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16
            )
            ON CONFLICT (emp_id)
            DO UPDATE SET
              employee_name=$2, team_manager=$3, hostname=$4,
              laptop_type=$5, official_email=$6, ad_user_name=$7,
              ad_user_password=$8, laptop_model=$9, mouse=$10,
              keyboard=$11, ram=$12, storage=$13,
              employee_type=$14, graphic_card=$15, role=$16`,
            [
              e.emp_id,
              e.employee_name,
              e.team_manager,
              e.hostname,
              e.laptop_type,
              e.official_email,
              e.ad_user_name,
              e.ad_user_password,
              e.laptop_model,
              e.mouse,
              e.keyboard,
              Number(e.ram),
              e.storage,
              e.employee_type,
              e.graphic_card,
              e.role
            ]
          );

          res.end('saved');
        } catch (err) {
          console.error(err.message);
          res.statusCode = 500;
          res.end('error');
        }
      });
      return;
    }

    /* ---------- SEARCH + FILTER ---------- */
    if (req.method === 'POST' && parsed.pathname === '/api/search') {
      let body = '';
      req.on('data', c => body += c);

      req.on('end', async () => {
        try {
          const f = JSON.parse(body);
          let conditions = [];
          let values = [];
          let i = 1;

          if (f.q) {
            conditions.push(`
              employee_name ILIKE $${i}
              OR team_manager ILIKE $${i}
              OR laptop_model ILIKE $${i}
              OR hostname ILIKE $${i}
              OR role ILIKE $${i}
            `);
            values.push(`%${f.q}%`);
            i++;
          }

          if (f.ram?.length) {
            conditions.push(`ram = ANY($${i})`);
            values.push(f.ram.map(Number));
            i++;
          }

          if (f.laptop_type?.length) {
            conditions.push(`laptop_type = ANY($${i})`);
            values.push(f.laptop_type);
            i++;
          }

          if (f.role?.length) {
            conditions.push(`role = ANY($${i})`);
            values.push(f.role);
            i++;
          }

          const where = conditions.length
            ? `WHERE ${conditions.join(' AND ')}`
            : '';

          const result = await db.query(
            `SELECT * FROM employee_assets ${where} ORDER BY employee_name`,
            values
          );

          res.setHeader('Content-Type', 'application/json');
          res.end(JSON.stringify(result.rows));
        } catch (err) {
          console.error(err.message);
          res.statusCode = 500;
          res.end('error');
        }
      });
      return;
    }

    res.end('backend running');
  }).listen(3000, () =>
    console.log('Backend running on port 3000')
  );
}

startServer();
