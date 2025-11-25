export const MemberModel = {
  // -----------------------------------------------------
  // CREATE PACKAGE
  // -----------------------------------------------------
  createPackage: async (
    db,
    { package_name, package_duration_days, package_price }
  ) => {
    const res = await db.query(
      `INSERT INTO TBL_PACKAGE (package_name,package_duration_days,package_price,package_created)
            VALUES($1,$2,$3,NOW())`,
      [package_name, package_duration_days, package_price]
    );
  },
  // -----------------------------------------------------
  // CREATE MEMBER
  // -----------------------------------------------------
  createMember: async (db, data) => {
  const res = await db.query(
    `INSERT INTO tbl_member 
      (member_name, member_email, member_phone, member_area, member_active, member_created)
     VALUES ($1, $2, $3, $4, true, NOW())
     RETURNING member_id`,
    [
      data.member_name,
      data.member_email,
      data.member_phone,
      data.member_area
    ]
  );

  return res.rows[0].member_id;
},


  // -----------------------------------------------------
  // GET PACKAGE DURATION
  // -----------------------------------------------------
  getPackageById: async (db, package_id) => {
    const res = await db.query(
      `SELECT package_duration_days, package_price 
       FROM tbl_package WHERE package_id=$1`,
      [package_id]
    );
    return res.rows[0];
  },

  // -----------------------------------------------------
  // CREATE MEMBERSHIP
  // -----------------------------------------------------
  createMembership: async (db, data) => {
    const res = await db.query(
      `INSERT INTO tbl_member_membership
        (member_id, package_id, membership_joining_date, membership_expiry_date,
         membership_status, membership_created)
       VALUES ($1,$2,$3,$4,true,NOW())
       RETURNING membership_id`,
      [data.member_id, data.package_id, data.joining, data.expiry]
    );
    return res.rows[0].membership_id;
  },

  // -----------------------------------------------------
  // CREATE PAYMENT
  // -----------------------------------------------------
  createPayment: async (db, data) => {
  await db.query(
    `INSERT INTO tbl_payment 
      (member_id, package_id, membership_id, payment_mode, payment_status, 
       payment_amount, payment_balance, payment_paid, payment_received)
     VALUES ($1,$2,$3,$4,$5,$6,$7,$8,NOW())`,
    [
      data.member_id,
      data.package_id,
      data.membership_id,
      data.payment_mode,
      data.payment_status,
      data.payment_amount,
      data.payment_balance,   // FIXED
      data.payment_paid       // FIXED
    ]
  );
},


  // -----------------------------------------------------
  // MONTHLY REPORT
  // -----------------------------------------------------
 monthlyReport: async (db, month) => {
  const res = await db.query(
    `SELECT 
        p.payment_id, 
        m.member_name, 
        p.payment_amount, 
        p.payment_paid,
        p.payment_balance,
        p.payment_mode,
        p.payment_status, 
        p.payment_received
     FROM tbl_payment p
     JOIN tbl_member m 
       ON p.member_id = m.member_id
     WHERE TO_CHAR(p.payment_received, 'YYYY-MM') = $1
     ORDER BY p.payment_received DESC`,
    [month]
  );
  return res.rows;
},

};
