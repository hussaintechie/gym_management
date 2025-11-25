import { LoginModel } from "../models/LoginModel.js";
import { ConfigModel } from "../models/ConfigModel.js";
import { masterDB } from "../config/masterDB.js";
import { getTenantDB } from "../config/tenantDB.js";
import { sendmail } from "../utils/mailer.js";

// ======================================================================
// LOGIN
// ======================================================================

export const login = async (req, res) => {
  const { email, password } = req.body;

  try {
    const user = await LoginModel.findByEmail(email);
    if (!user) return res.status(400).json({ message: "Email not found" });

    if (password !== user.login_password) {
      return res.status(400).json({ message: "Incorrect password" });
    }

    const conf = await ConfigModel.getConfig(user.gym_id);
    if (!conf) return res.status(500).json({ message: "Config missing" });

    const tenantDB = getTenantDB(conf);
    await tenantDB.query("SELECT 1");

    const result = await tenantDB.query("SELECT COUNT(*) AS total FROM tbl_member");

    res.json({
      message: "Login successful",
      total_members: result.rows[0].total,
    });

  } catch (err) {
    console.log(err);
    res.status(500).json({ message: "Server error" });
  }
};

// ======================================================================
// SIGNUP
// ======================================================================

export const signup = async (req, res) => {
  const { gym_name, owner_name, email, phone, address, district, password } = req.body;

  try {
    // Already exists?
    const exists = await LoginModel.findByEmail(email);
    if (exists) return res.status(400).json({ message: "Email already exists" });

    // Create gym in master
    const gymRes = await masterDB.query(
      `INSERT INTO tbl_gym_master 
        (gym_name, gym_owner_name, gym_email, gym_phone, gym_address, gym_district) 
       VALUES ($1,$2,$3,$4,$5,$6) RETURNING gym_id`,
      [gym_name, owner_name, email, phone, address, district]
    );

    const gym_id = gymRes.rows[0].gym_id;

    // Create login
    await LoginModel.createLogin(gym_id, email, password);

    // Create DB name
    const dbName = gym_name.toLowerCase().replace(/[^a-z0-9]/g, "_") + "db";

    await masterDB.query(`CREATE DATABASE ${dbName}`);

    await ConfigModel.insertConfig({ gym_id, dbName });

    // Connect & create tables
    const conf = await ConfigModel.getConfig(gym_id);
    const tenantDB = getTenantDB(conf);

    await tenantDB.query(`
        CREATE TABLE tbl_member (
            member_id SERIAL PRIMARY KEY,
            member_name VARCHAR(150),
            member_email VARCHAR(150),
            member_phone VARCHAR(20),
            member_area VARCHAR(80),
            member_active BOOLEAN DEFAULT TRUE,
            member_created TIMESTAMP DEFAULT NOW()
        )`
    );
    await tenantDB.query(
       `CREATE TABLE tbl_package (
        package_id SERIAL PRIMARY KEY, 
        package_name VARCHAR(150),
        package_duration_days INT, 
        package_price NUMERIC(10,2), 
        package_created TIMESTAMP DEFAULT NOW() )` );
    await tenantDB.query( `
      CREATE TABLE tbl_member_membership (
       membership_id SERIAL PRIMARY KEY, 
       member_id INT, 
       package_id INT, 
       membership_joining_date DATE, 
       membership_expiry_date DATE, 
       membership_status BOOLEAN DEFAULT TRUE, 
       membership_created TIMESTAMP DEFAULT NOW() )` );
    await tenantDB.query( `
      CREATE TABLE tbl_payment ( 
      payment_id SERIAL PRIMARY KEY, 
      member_id INT, package_id INT, 
      membership_id INT, 
      payment_mode VARCHAR(50), 
      payment_status VARCHAR(50), 
      payment_amount  NUMERIC(10,2),
      payment_balance numeric(10,2),
      payment_paid    numeric(10,2),
      
      payment_received TIMESTAMP DEFAULT NOW() )` );

    res.json({ message: "Signup successful", gym_id, dbName });

  } catch (err) {
    console.log(err);
    res.status(500).json({ message: "Signup error" });
  }
};

// ======================================================================
// FORGOT PASSWORD
// ======================================================================

const generateOtp = () =>
  Math.floor(100000 + Math.random() * 900000).toString();

export const forgetPassword = async (req, res) => {
  const { email } = req.body;

  try {
    const user = await LoginModel.findByEmail(email);
    if (!user) return res.status(400).json({ message: "Email not found" });

    const otp = generateOtp();

    const existing = await masterDB.query(
      "SELECT * FROM tbl_reset_token WHERE email=$1",
      [email]
    );

    if (existing.rows.length > 0) {
      await masterDB.query(
        `UPDATE tbl_reset_token 
         SET otp=$1, expires_at = NOW() + INTERVAL '5 minutes'
         WHERE email=$2`,
        [otp, email]
      );
    } else {
      await masterDB.query(
        `INSERT INTO tbl_reset_token (email, otp, expires_at)
         VALUES ($1,$2,NOW() + INTERVAL '5 minutes')`,
        [email, otp]
      );
    }

    await sendmail(email, "Reset OTP", `<b>Your OTP: ${otp}</b>`);

    res.json({ message: "OTP sent" });

  } catch (err) {
    res.status(500).json({ message: "Server error" });
  }
};

// ======================================================================
// RESET PASSWORD
// ======================================================================

export const resetPassword = async (req, res) => {
  const { email, otp, new_password } = req.body;

  try {
    const result = await masterDB.query(
      `SELECT * FROM tbl_reset_token 
       WHERE email=$1 AND otp=$2 AND expires_at > NOW()`,
      [email, otp]
    );

    if (result.rows.length === 0) {
      return res.status(400).json({ message: "Invalid/expired OTP" });
    }

    await LoginModel.updatePassword(email, new_password);

    await masterDB.query(
      "UPDATE tbl_reset_token SET otp=NULL WHERE email=$1",
      [email]
    );

    res.json({ message: "Password reset successful" });

  } catch (err) {
    res.status(500).json({ message: "Server error" });
  }
};
