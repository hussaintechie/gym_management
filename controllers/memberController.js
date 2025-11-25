import { ConfigModel } from "../models/ConfigModel.js";
import { MemberModel } from "../models/MemberModel.js";
import { getTenantDB } from "../config/tenantDB.js";

// ======================================================
// ADD PACKAGE
// ======================================================

export const addPackage = async (req, res) => {
  const { gym_id, package_name, package_duration_days, package_price } =
    req.body;

  try {
    const conf = await ConfigModel.getConfig(gym_id);
    const db = getTenantDB(conf);

    await MemberModel.createPackage(db, {
      package_name,
      package_duration_days,
      package_price,
    });
    res.status(200).json({
      status: 1,
      message: "package added successfully",
    });
  } catch (err) {
    console.log("err");
    res.status(500).json({
      status: -1,
      message: "Server Error",
    });
  }
};

// ======================================================
// ADD MEMBER + MEMBERSHIP + PAYMENT
// ======================================================

export const addMemberFull = async (req, res) => {
  const {
    gym_id,
    member_name,
    member_email,
    member_phone,
    member_area,
    package_id,
    payment_mode,
    payment_amount,
    payment_paid,
    member_active,
  } = req.body;

  // ================================
  // 0️⃣ Validate input
  // ================================
  if (!gym_id) {
    return res.status(400).json({
      status: -1,
      message: "gym_id is required",
    });
  }

  if (!member_name || !member_phone || !package_id) {
    return res.status(400).json({
      status: -1,
      message: "Missing required fields (name, phone, or package_id)",
    });
  }

  let db;
  let conf;

  // ================================
  // 1️⃣ Load config
  // ================================
  try {
    conf = await ConfigModel.getConfig(gym_id);
    if (!conf) {
      return res.status(400).json({
        status: -1,
        message: `No config found for gym_id = ${gym_id}`,
      });
    }
  } catch (err) {
    return res.status(500).json({
      status: -1,
      message: "Failed to load gym configuration",
      error: err.message,
    });
  }

  // ================================
  // 2️⃣ Connect tenant DB
  // ================================
  try {
    db = getTenantDB(conf);
  } catch (err) {
    return res.status(500).json({
      status: -1,
      message: "Failed to connect tenant DB",
      error: err.message,
    });
  }

  // ================================
  // 3️⃣ Begin transaction
  // ================================
  try {
    await db.query("BEGIN");
  } catch (err) {
    return res.status(500).json({
      status: -1,
      message: "Failed to start transaction",
      error: err.message,
    });
  }

  let member_id, membership_id, pkg;

  // ================================
  // 4️⃣ Insert member
  // ================================
  try {
    member_id = await MemberModel.createMember(db, {
      member_name,
      member_email,
      member_phone,
      member_area,
      member_active
    });
  } catch (err) {
    await db.query("ROLLBACK");
    return res.status(500).json({
      status: -1,
      message: "Failed to insert member",
      error: err.message,
    });
  }

  // ================================
  // 5️⃣ Get package details
  // ================================
  try {
    pkg = await MemberModel.getPackageById(db, package_id);
    if (!pkg) {
      await db.query("ROLLBACK");
      return res.status(400).json({
        status: -1,
        message: `Package ID ${package_id} not found`,
      });
    }
  } catch (err) {
    await db.query("ROLLBACK");
    return res.status(500).json({
      status: -1,
      message: "Failed to load package details",
      error: err.message,
    });
  }

  const joining = new Date();
  const expiry = new Date();
  expiry.setDate(expiry.getDate() + pkg.package_duration_days);

  // ================================
  // 6️⃣ Insert membership
  // ================================
  try {
    membership_id = await MemberModel.createMembership(db, {
      member_id,
      package_id,
      joining,
      expiry,
    });
  } catch (err) {
    await db.query("ROLLBACK");
    return res.status(500).json({
      status: -1,
      message: "Failed to insert membership",
      error: err.message,
    });
  }

  // ================================
  // 7️⃣ Payment Logic
  // ================================
  const totalAmount = Number(payment_amount);
  const paidAmount = Number(payment_paid);
  const balance = totalAmount - paidAmount;

  if (balance < 0) {
    await db.query("ROLLBACK");
    return res.status(400).json({
      status: -1,
      message: "Paid amount cannot be more than total amount",
    });
  }

  const paymentstatus = balance === 0 ? "PAID" : "PENDING";

  // ================================
  // 8️⃣ Insert payment
  // ================================
  try {
    await MemberModel.createPayment(db, {
      member_id,
      package_id,
      membership_id,
      payment_mode,
      payment_status: paymentstatus,
      payment_amount: totalAmount,
      payment_balance: balance,
      payment_paid: paidAmount,
    });
  } catch (err) {
    await db.query("ROLLBACK");
    return res.status(500).json({
      status: -1,
      message: "Failed to insert payment",
      error: err.message,
    });
  }

  // ================================
  // 9️⃣ Commit transaction
  // ================================
  try {
    await db.query("COMMIT");
  } catch (err) {
    return res.status(500).json({
      status: -1,
      message: "Transaction commit failed",
      error: err.message,
    });
  }

  // ================================
  // 🔟 Final success response
  // ================================
  return res.status(200).json({
    status: 1,
    message: "Member added successfully",
    member_id,
    membership_id,
  });
};

// ======================================================
// MONTHLY REPORT
// ======================================================

export const monthlyReport = async (req, res) => {
  const { gym_id, month } = req.body;

  try {
    const conf = await ConfigModel.getConfig(gym_id);
    const db = getTenantDB(conf);

    // Format month → YYYY-MM
    let monthStr = month.toString().padStart(2, "0");
    let yearMonth = `2025-${monthStr}`;

    const data = await MemberModel.monthlyReport(db, yearMonth);

    // ----------------------------------------
    // 🔥 Calculate totals
    // ----------------------------------------
    let totalPaid = 0;
    let totalPending = 0;

    data.forEach((p) => {
      totalPaid += Number(p.payment_paid || 0); 
      totalPending += Number(p.payment_balance || 0);
    });

    // ----------------------------------------
    // Final response
    // ----------------------------------------
    res.json({
      month: yearMonth,
      totalRecords: data.length,
      totalPaid,
      totalPending,
      data,
    });

  } catch (err) {
    console.log(err);
    res.status(500).json({ message: "Server Error", error: err.message });
  }
};
