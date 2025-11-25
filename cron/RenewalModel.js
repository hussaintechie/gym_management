import { getTenantDB } from "../config/tenantDB.js";
import { ConfigModel } from "../models/ConfigModel.js";

export const RenewalModel = {
  autoRenew: async (gym_id) => {
    const conf = await ConfigModel.getConfig(gym_id);
    const db = getTenantDB(conf);

    const expiring = await db.query(`
      SELECT membership_id, member_id, package_id
      FROM tbl_member_membership
      WHERE membership_expiry_date = CURRENT_DATE
        AND membership_status = 'active'
    `);

    for (const row of expiring.rows) {
      const pkg = await db.query(
        "SELECT package_duration_days FROM tbl_package WHERE package_id=$1",
        [row.package_id]
      );

      const duration = pkg.rows[0].package_duration_days;

      const new_join = new Date();
      const new_expiry = new Date();
      new_expiry.setDate(new_expiry.getDate() + duration);

      await db.query(
        `INSERT INTO tbl_member_membership 
        (member_id, package_id, membership_joining_date, membership_expiry_date,
         membership_status, membership_created)
        VALUES ($1,$2,$3,$4,'active',NOW())`,
        [row.member_id, row.package_id, new_join, new_expiry]
      );

      await db.query(
        `UPDATE tbl_member_membership 
         SET membership_status='expired' 
         WHERE membership_id=$1`,
        [row.membership_id]
      );
    }
  },
};
