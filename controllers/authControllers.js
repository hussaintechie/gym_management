import { LoginModel } from "../models/LoginModel.js";
import { getTenantDB } from "../config/tenantDB.js";
import { masterDB } from "../config/masterDB.js";

export const login = async (req, res) => {
    const { email, password } = req.body;

    try {
        // 1. Check email in master DB
        const user = await LoginModel.findByEmail(email);
        if (!user) {
            return res.status(400).json({ message: "Email not found" });
        }

        // 2. Compare password (no hash now)
        if (password !== user.login_password) {
            return res.status(400).json({ message: "Incorrect password" });
        }

        // 3. Get tenant DB config for this gym
        const conf = await LoginModel.getConfig(user.gym_id);
        if (!conf) {
            return res.status(500).json({ message: "Database config missing" });
        }

        // 4. Connect to tenant DB
        let gymDB;
        try {
            gymDB = getTenantDB(conf);
            await gymDB.query("SELECT 1");   // Test connection
        } catch (err) {
            console.log("Tenant DB Connect Error:", err);
            return res.status(500).json({ message: "Tenant DB connection failed" });
        }

        // 5. Validate required tables exist
        const checkTable = await gymDB.query(`
            SELECT to_regclass('public.tbl_member') AS exists;
        `);

        if (!checkTable.rows[0].exists) {
            return res.status(500).json({
                message: "Client database tables missing"
            });
        }

        // 6. Query example: total members
        const members = await gymDB.query("SELECT COUNT(*) AS total FROM tbl_member");

        return res.json({
            message: "Login Successful",
            gym_id: user.gym_id,
            email: user.login_email,
            total_members: members.rows[0].total
        });

    } catch (err) {
        console.log("Login Error:", err);
        res.status(500).json({ message: "Server Error", error: err.message });
    }
};

export const signup = async (req, res) => {
    const { gym_name, owner_name, email, phone, address, district, password } = req.body;

    try {
        // Step 1: Check if email already exists
        const exists = await masterDB.query(
            "SELECT * FROM tbl_login WHERE login_email = $1",
            [email]
        );
        if (exists.rows.length > 0) {
            return res.status(400).json({ message: "Email already registered" });
        }

        // Step 2: Insert gym into master DB
        const gymRes = await masterDB.query(
            `INSERT INTO tbl_gym_master 
            (gym_name, gym_owner_name, gym_email, gym_phone, gym_address, gym_district) 
            VALUES ($1, $2, $3, $4, $5, $6) RETURNING gym_id`,
            [gym_name, owner_name, email, phone, address, district]
        );

        const gym_id = gymRes.rows[0].gym_id;

        // Step 3: Store login (NO hashing for now)
        await masterDB.query(
            `INSERT INTO tbl_login (gym_id, login_email, login_password, login_role)
             VALUES ($1, $2, $3, 'owner')`,
            [gym_id, email, password]
        );

        // Step 4: Create database name
        let cleanName = gym_name.toLowerCase().replace(/[^a-z0-9]/g, "_");
        const clientDBName = `${cleanName}db`;

        // Step 5: Create the new database
        await masterDB.query(`CREATE DATABASE ${clientDBName}`);

        // Step 6: Insert config BEFORE connecting
        await masterDB.query(
            `INSERT INTO tbl_config
             (gym_id, host, port, user_name, user_password, gym_database_name)
             VALUES ($1, 'localhost', 5432, 'postgres', 'root', $2)`,
            [gym_id, clientDBName]
        );

        // Step 7: Fetch config and connect via tenantDB.js
        const conf = {
            host: "localhost",
            port: 5432,
            user_name: "postgres",
            user_password: "root",
            gym_database_name: clientDBName
        };

        const clientDB = getTenantDB(conf);

        // Step 8: Create tables in tenant DB
        await clientDB.query(`
            CREATE TABLE tbl_member (
                member_id SERIAL PRIMARY KEY,
                member_name VARCHAR(150),
                member_email VARCHAR(150),
                member_phone VARCHAR(20),
                member_area VARCHAR(80),
                member_active BOOLEAN DEFAULT TRUE,
                member_created TIMESTAMP DEFAULT NOW()
            );
        `);

        await clientDB.query(`
            CREATE TABLE tbl_package (
                package_id SERIAL PRIMARY KEY,
                package_name VARCHAR(150),
                package_duration_days INT,
                package_price NUMERIC(10,2),
                package_created TIMESTAMP DEFAULT NOW()
            );
        `);

        await clientDB.query(`
            CREATE TABLE tbl_member_membership (
                membership_id SERIAL PRIMARY KEY,
                member_id INT,
                package_id INT,
                membership_joining_date DATE,
                membership_expiry_date DATE,
                membership_status BOOLEAN DEFAULT TRUE,
                membership_created TIMESTAMP DEFAULT NOW()
            );
        `);

        await clientDB.query(`
            CREATE TABLE tbl_payment (
                payment_id SERIAL PRIMARY KEY,
                member_id INT,
                package_id INT,
                membership_id INT,
                payment_mode VARCHAR(50),
                payment_status VARCHAR(50),
                payment_amount NUMERIC(10,2),
                payment_received TIMESTAMP DEFAULT NOW()
            );
        `);

        res.json({
            message: "Signup successful",
            gym_id,
            client_database: clientDBName
        });

    } catch (err) {
        console.log(err);
        res.status(500).json({ message: "Signup Error", error: err.message });
    }
};